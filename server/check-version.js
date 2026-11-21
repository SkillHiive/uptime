// SkillHiive: the update check is removed. Upstream asked uptime.kuma.pet for the latest
// version every 48 hours; this fork makes no outbound request except the monitors and the
// owner's notifications. New versions arrive through upstream merges the owner approves.
// The exports stay so upstream callers keep working.

exports.version = require("../package.json").version;
exports.latestVersion = null;

exports.startInterval = () => {};

/**
 * Kept for upstream callers. Does nothing: there is no update check to enable.
 * @returns {Promise<void>}
 */
exports.enableCheckUpdate = async () => {};

exports.socket = null;
