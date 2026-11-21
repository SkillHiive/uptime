#!/usr/bin/env node
// SkillHiive: add the services in services.json to a running status instance, and put them on the
// status page, in one go. Safe to run again: monitors that already exist (same name) are kept as
// they are, and only missing ones are added.
//
// Inside the container on the server:
//   docker compose exec -it uptime node extra/skillhiive/add-services.mjs
// From a checkout, through an SSH tunnel to the server's port 3001:
//   node extra/skillhiive/add-services.mjs --url http://localhost:3001
//
// Options:
//   --url <url>      the instance (default http://localhost:3001)
//   --file <path>    the services list (default extra/skillhiive/services.json)
//   --dry-run        show what would change, change nothing
//
// It asks for the admin username and password (and a 2FA code if one is set). They are only sent
// to the instance and never stored. KUMA_USERNAME and KUMA_PASSWORD work too, for scripts.

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { io } from "socket.io-client";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
    const index = args.indexOf(name);
    return index === -1 ? fallback : args[index + 1];
};
const url = option("--url", "http://localhost:3001");
const file = option("--file", path.join(here, "services.json"));
const dryRun = args.includes("--dry-run");

const services = JSON.parse(fs.readFileSync(file, "utf8"));

/**
 * Ask a question on the terminal. Hidden input for secrets.
 * @param {string} question Prompt
 * @param {boolean} hidden Hide what is typed
 * @returns {Promise<string>} Answer
 */
function ask(question, hidden = false) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        if (hidden) {
            rl._writeToOutput = (text) => {
                if (text.includes(question)) {
                    rl.output.write(question);
                }
            };
        }
        rl.question(question, (answer) => {
            rl.close();
            if (hidden) {
                process.stdout.write("\n");
            }
            resolve(answer.trim());
        });
    });
}

/**
 * The monitor object the server's "add" handler expects, from one services.json entry.
 * @param {object} entry Monitor entry from services.json
 * @returns {object} Monitor
 */
function toMonitor(entry) {
    const d = services.defaults || {};
    return {
        type: entry.keyword ? "keyword" : "http",
        name: entry.name,
        url: entry.url,
        method: "GET",
        keyword: entry.keyword || null,
        invertKeyword: false,
        interval: entry.interval ?? d.interval ?? 60,
        retryInterval: entry.retryInterval ?? d.retryInterval ?? 30,
        resendInterval: 0,
        maxretries: entry.maxretries ?? d.maxretries ?? 2,
        timeout: entry.timeout ?? d.timeout ?? 30,
        maxredirects: 10,
        active: true,
        accepted_statuscodes: entry.acceptedStatusCodes ?? ["200-299"],
        notificationIDList: {},
        ignoreTls: false,
        upsideDown: false,
        expiryNotification: true,
        description: entry.note ?? null,
        kafkaProducerBrokers: [],
        kafkaProducerSaslOptions: { mechanism: "None" },
        conditions: [],
        rabbitmqNodes: [],
    };
}

const socket = io(url, { transports: ["websocket"], reconnection: false });
const call = (event, ...params) =>
    new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`No answer to ${event}`)), 30000);
        socket.emit(event, ...params, (res) => {
            clearTimeout(timer);
            resolve(res);
        });
    });
const monitorList = new Promise((resolve) => socket.once("monitorList", resolve));

/**
 * Log in, asking for a 2FA code if the account has one.
 * @returns {Promise<void>}
 */
async function login() {
    const username = process.env.KUMA_USERNAME || (await ask("Admin username: "));
    const password = process.env.KUMA_PASSWORD || (await ask("Admin password: ", true));
    let res = await call("login", { username, password, token: "" });
    if (res.tokenRequired) {
        const token = await ask("2FA code: ");
        res = await call("login", { username, password, token });
    }
    if (!res.ok) {
        throw new Error("Login failed: " + (res.msg || "unknown"));
    }
}

/**
 * Fetch the status page's current groups, if the page exists.
 * @param {string} slug Status page slug
 * @returns {Promise<object[]|null>} Groups, or null when the page does not exist
 */
async function currentGroups(slug) {
    const res = await fetch(`${url}/api/status-page/${slug}`);
    if (res.status === 404) {
        return null;
    }
    if (!res.ok) {
        throw new Error(`Reading the status page failed: HTTP ${res.status}`);
    }
    return (await res.json()).publicGroupList;
}

(async () => {
    await new Promise((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", (e) => reject(new Error(`Cannot reach ${url}: ${e.message}`)));
    });
    await login();

    const existing = Object.values(await monitorList);
    const idByName = new Map(existing.map((m) => [m.name, m.id]));

    // Monitors
    for (const group of services.groups) {
        for (const entry of group.monitors) {
            if (idByName.has(entry.name)) {
                console.log(`keep    ${entry.name}`);
                continue;
            }
            if (dryRun) {
                console.log(`add     ${entry.name}  ${entry.url}`);
                continue;
            }
            const res = await call("add", toMonitor(entry));
            if (!res.ok) {
                throw new Error(`Adding ${entry.name} failed: ${res.msg}`);
            }
            idByName.set(entry.name, res.monitorID);
            console.log(`added   ${entry.name}  ${entry.url}`);
        }
    }

    // Status page
    const { slug, title } = services.statusPage;
    let groups = await currentGroups(slug);
    if (groups === null) {
        console.log(`create  status page /status/${slug}`);
        if (!dryRun) {
            const res = await call("addStatusPage", title, slug);
            if (!res.ok) {
                throw new Error(`Creating the status page failed: ${res.msg}`);
            }
        }
        groups = [];
    }

    // Merge: keep the page's groups and order, add missing groups and monitors by name.
    for (const group of services.groups) {
        let target = groups.find((g) => g.name === group.name);
        if (!target) {
            target = { name: group.name, monitorList: [] };
            groups.push(target);
            console.log(`group   ${group.name}`);
        }
        for (const entry of group.monitors) {
            const id = idByName.get(entry.name);
            if (id && !target.monitorList.some((m) => m.id === id)) {
                target.monitorList.push({ id });
                console.log(`place   ${entry.name} in ${group.name}`);
            }
        }
    }

    if (dryRun) {
        console.log("dry run: nothing changed");
        socket.close();
        return;
    }

    const page = await call("getStatusPage", slug);
    if (!page.ok) {
        throw new Error(`Reading the status page settings failed: ${page.msg}`);
    }
    const config = { ...page.config, title: page.config.title || title };
    const save = await call("saveStatusPage", slug, config, config.icon || "/icon.svg", groups);
    if (!save.ok) {
        throw new Error(`Saving the status page failed: ${save.msg}`);
    }
    console.log(`saved   /status/${slug}`);
    socket.close();
})().catch((error) => {
    console.error(error.message);
    socket.close();
    process.exit(1);
});
