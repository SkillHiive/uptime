// SkillHiive: headers for the pages visitors see.
//
// The content security policy makes "nothing leaves" a property of the browser, not only a
// promise: a public page cannot load a script, font, image or request from another host.
// The preloaded status page data is a JSON block (server/model/status_page.js), so no inline
// script is needed. Inline styles stay allowed: Vue binds style attributes, and the owner's
// custom CSS field renders as a <style> block.

const PUBLIC_CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
].join("; ");

/**
 * Is this a request for a page or API route visitors can see without signing in?
 * @param {string} path Request path
 * @returns {boolean} True for the entry page, status pages and their public API
 */
function isPublicRequest(path) {
    return path === "/" || path === "/status" || path.startsWith("/status/") || path.startsWith("/api/status-page/");
}

/**
 * Express middleware: strict headers on public pages.
 * @param {import("express").Request} req Request
 * @param {import("express").Response} res Response
 * @param {import("express").NextFunction} next Next handler
 * @returns {void}
 */
function publicPageHeaders(req, res, next) {
    if (isPublicRequest(req.path)) {
        res.setHeader("Content-Security-Policy", PUBLIC_CSP);
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()");
    }
    next();
}

module.exports = {
    PUBLIC_CSP,
    isPublicRequest,
    publicPageHeaders,
};
