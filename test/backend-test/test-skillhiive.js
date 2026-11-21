// SkillHiive: tests for what the fork promises. Nothing leaves the visitor's browser,
// the server makes no update check, and the range switch shows real figures.
const { describe, test, mock, afterEach } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const dayjs = require("dayjs");
dayjs.extend(require("dayjs/plugin/utc"));
dayjs.extend(require("../../server/modules/dayjs/plugin/timezone"));

const StatusPage = require("../../server/model/status_page");
const { UptimeCalculator } = require("../../server/uptime-calculator");
const { PUBLIC_CSP, isPublicRequest, publicPageHeaders } = require("../../server/skillhiive/headers");
const { bucketState, buckets } = require("../../server/skillhiive/range-router");
const { UP, DOWN } = require("../../src/util");

const INDEX_HTML = `<!DOCTYPE html><html><head><title>x</title><meta name="description" content="" />
<link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.json"></head><body></body></html>`;

describe("SkillHiive: no analytics", () => {
    afterEach(() => mock.restoreAll());

    test("the analytics modules are gone", () => {
        assert.strictEqual(fs.existsSync(path.join(__dirname, "../../server/analytics")), false);
    });

    test("renderHTML adds no script from another host, even with analytics values in the database", async () => {
        mock.method(StatusPage, "getStatusPageData", async () => ({ config: { slug: "s" } }));
        const html = await StatusPage.renderHTML(INDEX_HTML, {
            slug: "s",
            title: "SkillHiive status",
            description: "Live uptime",
            analytics_type: "google",
            analytics_id: "G-TEST",
            analytics_script_url: "https://tracker.example/script.js",
            analyticsType: "google",
            analyticsId: "G-TEST",
            analyticsScriptUrl: "https://tracker.example/script.js",
        });
        assert.doesNotMatch(html, /googletagmanager|tracker\.example|G-TEST/);
        assert.doesNotMatch(html, /<script[^>]+src=/);
    });

    test("renderHTML preloads data as JSON, not as code", async () => {
        mock.method(StatusPage, "getStatusPageData", async () => ({ config: { slug: "s", title: "</script><b>" } }));
        const html = await StatusPage.renderHTML(INDEX_HTML, { slug: "s", title: "t" });
        const match = /<script id="preload-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
        assert.ok(match, "preload block present");
        assert.doesNotMatch(html, /window\.preloadData/);
        assert.deepStrictEqual(JSON.parse(match[1]), { config: { slug: "s", title: "</script><b>" } });
    });

    test("toPublicJSON never returns analytics settings", async () => {
        const page = Object.assign(Object.create(StatusPage.prototype), {
            slug: "s",
            analytics_id: "G-TEST",
            analytics_script_url: "https://tracker.example/script.js",
            analytics_type: "google",
            getIcon: () => "/icon.svg",
        });
        const json = await page.toPublicJSON();
        assert.strictEqual(json.analyticsId, null);
        assert.strictEqual(json.analyticsScriptUrl, null);
        assert.strictEqual(json.analyticsType, null);
    });
});

describe("SkillHiive: no update check", () => {
    test("check-version makes no request", () => {
        const source = fs.readFileSync(path.join(__dirname, "../../server/check-version.js"), "utf8");
        assert.doesNotMatch(source, /require\(["']axios["']\)|https?:\/\//);
        const checkVersion = require("../../server/check-version");
        assert.strictEqual(checkVersion.startInterval(), undefined);
        assert.strictEqual(checkVersion.latestVersion, null);
    });

    test("the server does not start the update check", () => {
        const source = fs.readFileSync(path.join(__dirname, "../../server/server.js"), "utf8");
        assert.doesNotMatch(source, /checkVersion\.startInterval\(\)/);
    });
});

describe("SkillHiive: public page headers", () => {
    test("public routes are recognised", () => {
        for (const p of ["/", "/status", "/status/skillhiive", "/status/skillhiive/rss", "/api/status-page/x/range/7d"]) {
            assert.strictEqual(isPublicRequest(p), true, p);
        }
        for (const p of ["/dashboard", "/settings/general", "/metrics", "/api/push/abc"]) {
            assert.strictEqual(isPublicRequest(p), false, p);
        }
    });

    test("the policy allows only this host", () => {
        assert.match(PUBLIC_CSP, /default-src 'self'/);
        assert.match(PUBLIC_CSP, /script-src 'self'(;|$)/);
        assert.match(PUBLIC_CSP, /connect-src 'self'(;|$)/);
        assert.match(PUBLIC_CSP, /frame-ancestors 'none'/);
        assert.doesNotMatch(PUBLIC_CSP, /https?:|\*|unsafe-eval/);
    });

    test("the middleware sets headers on public pages only", () => {
        const run = (p) => {
            const headers = {};
            publicPageHeaders({ path: p }, { setHeader: (k, v) => (headers[k] = v) }, () => {});
            return headers;
        };
        const page = run("/status/skillhiive");
        assert.strictEqual(page["Content-Security-Policy"], PUBLIC_CSP);
        assert.strictEqual(page["Referrer-Policy"], "no-referrer");
        assert.deepStrictEqual(run("/dashboard"), {});
    });
});

describe("SkillHiive: range buckets", () => {
    afterEach(() => {
        UptimeCalculator.currentDate = null;
    });

    test("bucketState", () => {
        assert.strictEqual(bucketState(0, 0), "none");
        assert.strictEqual(bucketState(5, 0), "up");
        assert.strictEqual(bucketState(0, 5), "down");
        assert.strictEqual(bucketState(5, 1), "degraded");
    });

    test("daily buckets: fixed length, oldest first, gaps marked as no data", async () => {
        const c = new UptimeCalculator();
        UptimeCalculator.currentDate = dayjs.utc("2026-11-01 12:00:00");
        await c.update(UP);
        UptimeCalculator.currentDate = dayjs.utc("2026-11-03 12:00:00");
        await c.update(DOWN);
        UptimeCalculator.currentDate = dayjs.utc("2026-11-04 12:00:00");
        await c.update(UP);

        const out = buckets(c, { unit: "day", count: 30, per: 1 });
        assert.strictEqual(out.length, 30);
        assert.ok(out.every((b, i) => i === 0 || b.t > out[i - 1].t), "oldest first");
        assert.deepStrictEqual(
            out.slice(-4).map((b) => b.state),
            ["up", "none", "down", "up"]
        );
    });

    test("3 hour buckets for 7d: 56 buckets that merge hours", async () => {
        const c = new UptimeCalculator();
        UptimeCalculator.currentDate = dayjs.utc("2026-11-04 10:10:00");
        await c.update(UP);
        UptimeCalculator.currentDate = dayjs.utc("2026-11-04 11:10:00");
        await c.update(DOWN);

        const out = buckets(c, { unit: "hour", count: 168, per: 3 });
        assert.strictEqual(out.length, 56);
        const last = out.at(-1);
        assert.strictEqual(last.state, "degraded");
        assert.strictEqual(last.up, 1);
        assert.strictEqual(last.down, 1);
    });
});
