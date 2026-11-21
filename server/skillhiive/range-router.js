// SkillHiive: uptime and heartbeat buckets for the range switch on the public page.
//
//   GET /api/status-page/:slug/range/:range     range is 7d, 30d or 90d
//
// 24h stays on upstream's /api/status-page/heartbeat/:slug (the last 100 beats).
// Longer ranges come from the stats the uptime calculator already keeps:
//   7d   56 buckets of 3 hours (from hourly stats)
//   30d  30 daily buckets
//   90d  90 daily buckets
// A monitor whose history is shorter than the range is marked `complete: false`, and the page
// only offers a range when its figures are real for every monitor on it.

const express = require("express");
const { R } = require("redbean-node");
const apicache = require("../utils/response-cache");
const StatusPage = require("../model/status_page");
const { UptimeCalculator } = require("../uptime-calculator");
const { allowDevAllOrigin, sendHttpError } = require("../util-server");

const RANGES = {
    "7d": { days: 7, unit: "hour", count: 168, per: 3 },
    "30d": { days: 30, unit: "day", count: 30, per: 1 },
    "90d": { days: 90, unit: "day", count: 90, per: 1 },
};

const HOUR = 3600;
const DAY = 86400;

/**
 * The state of one bucket, from its up and down counts.
 * @param {number} up Up beats in the bucket
 * @param {number} down Down beats in the bucket
 * @returns {"up"|"down"|"degraded"|"none"} Bucket state
 */
function bucketState(up, down) {
    if (up === 0 && down === 0) {
        return "none";
    }
    if (down === 0) {
        return "up";
    }
    if (up === 0) {
        return "down";
    }
    return "degraded";
}

/**
 * Buckets for one monitor, oldest first, with empty buckets filled as "none".
 * @param {UptimeCalculator} calculator The monitor's uptime calculator
 * @param {{unit: "hour"|"day", count: number, per: number}} spec Range spec
 * @returns {Array<{t: number, state: string, up: number, down: number, ping: number|null}>} Buckets
 */
function buckets(calculator, spec) {
    const step = spec.unit === "hour" ? HOUR : DAY;
    const byKey = new Map();
    for (const row of calculator.getDataArray(spec.count, spec.unit)) {
        byKey.set(row.timestamp, row);
    }

    const newest = calculator.getKey(calculator.getCurrentDate(), spec.unit);
    const out = [];
    for (let i = spec.count - spec.per; i >= 0; i -= spec.per) {
        let up = 0;
        let down = 0;
        let pingSum = 0;
        const start = newest - (i + spec.per - 1) * step;
        for (let j = 0; j < spec.per; j++) {
            const row = byKey.get(start + j * step);
            if (row) {
                up += row.up;
                down += row.down;
                pingSum += (row.avgPing || 0) * row.up;
            }
        }
        out.push({
            t: start,
            state: bucketState(up, down),
            up,
            down,
            ping: up > 0 ? Math.round(pingSum / up) : null,
        });
    }
    return out;
}

/**
 * Uptime for the whole range, as a fraction from 0 to 1.
 * @param {UptimeCalculator} calculator The monitor's uptime calculator
 * @param {string} range 7d, 30d or 90d
 * @returns {number} Uptime fraction
 */
function rangeUptime(calculator, range) {
    if (range === "7d") {
        return calculator.get7Day().uptime;
    }
    if (range === "30d") {
        return calculator.get30Day().uptime;
    }
    return calculator.getData(90, "day").uptime;
}

const router = express.Router();

router.get("/api/status-page/:slug/range/:range", apicache.middleware("5 minutes"), async (request, response) => {
    allowDevAllOrigin(response);

    try {
        const range = request.params.range;
        const spec = RANGES[range];
        if (!spec) {
            response.status(400).json({ ok: false, msg: "Unknown range" });
            return;
        }

        const statusPageID = await StatusPage.slugToID(request.params.slug.toLowerCase());
        if (!statusPageID) {
            response.status(404).json({ ok: false, msg: "Not found" });
            return;
        }

        const monitorIDList = await R.getCol(
            `
            SELECT monitor_group.monitor_id FROM monitor_group, \`group\`
            WHERE monitor_group.group_id = \`group\`.id
            AND public = 1
            AND \`group\`.status_page_id = ?
        `,
            [statusPageID]
        );

        const rangeStart = Math.floor(Date.now() / 1000) - spec.days * DAY;
        const monitors = {};

        for (const monitorID of monitorIDList) {
            const calculator = await UptimeCalculator.getUptimeCalculator(monitorID);
            const oldest = await R.getCell("SELECT MIN(timestamp) FROM stat_daily WHERE monitor_id = ?", [monitorID]);

            monitors[monitorID] = {
                uptime: rangeUptime(calculator, range),
                complete: oldest != null && oldest <= rangeStart + DAY,
                buckets: buckets(calculator, spec),
            };
        }

        response.json({ ok: true, range, unit: spec.unit, per: spec.per, monitors });
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

module.exports = router;
module.exports.bucketState = bucketState;
module.exports.buckets = buckets;
