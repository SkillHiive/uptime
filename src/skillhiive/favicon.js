// SkillHiive: the status page favicon shows state, not a count.
// Upstream drew the number of down monitors on the favicon. A number meant to pull attention
// does not belong on a SkillHiive page; the state does. Down: the icon with a red dot. Otherwise: the icon.

let original = null;
let shown = null;

/**
 * Show or clear the red state dot on the page's favicon.
 * @param {boolean} down Is anything on the page down?
 * @returns {void}
 */
export function showStateOnFavicon(down) {
    const link = document.querySelector("link[rel~='icon']");
    if (!link) {
        return;
    }
    if (original === null) {
        original = link.href;
    }
    if (shown === down) {
        return;
    }
    shown = down;

    if (!down) {
        link.href = original;
        return;
    }

    const image = new Image();
    image.onload = () => {
        const size = 64;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, size, size);
        context.beginPath();
        context.arc(size - 13, 13, 12, 0, Math.PI * 2);
        context.fillStyle = "#dc2626"; // --color-tint-danger
        context.fill();
        if (shown) {
            link.href = canvas.toDataURL("image/png");
        }
    };
    image.src = original;
}
