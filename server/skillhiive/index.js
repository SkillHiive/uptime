// SkillHiive: everything the fork adds to the server, mounted from server/server.js.
const { publicPageHeaders } = require("./headers");
const rangeRouter = require("./range-router");

/**
 * Global middleware. Mounted before the static files so the headers reach every public page.
 * @param {import("express").Express} app Express app
 * @returns {void}
 */
function useSkillHiiveMiddleware(app) {
    app.use(publicPageHeaders);
}

/**
 * Routes. Mounted before upstream's status page router.
 * @param {import("express").Express} app Express app
 * @returns {void}
 */
function useSkillHiiveRoutes(app) {
    app.use(rangeRouter);
}

module.exports = {
    useSkillHiiveMiddleware,
    useSkillHiiveRoutes,
};
