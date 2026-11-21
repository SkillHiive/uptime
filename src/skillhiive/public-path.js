// SkillHiive: which routes a visitor can see without signing in.
// The public page writes nothing to the visitor's browser and registers no service worker.

/**
 * Is this a route visitors see: the entry page or a status page?
 * @param {string} path Route path, e.g. location.pathname
 * @returns {boolean} True for "/" and anything under /status
 */
export function isPublicPath(path) {
    return path === "/" || path === "" || path.startsWith("/status");
}

/**
 * Is the current page a public one?
 * @returns {boolean} True when the browser is on a public route
 */
export function onPublicPage() {
    return isPublicPath(window.location.pathname);
}
