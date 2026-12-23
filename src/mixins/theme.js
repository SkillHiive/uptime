import { onPublicPage } from "../skillhiive/public-path.js"; // SkillHiive

/**
 * SkillHiive: write a display preference only on admin pages.
 * The public page stores nothing in the visitor's browser.
 * @param {string} key localStorage key
 * @param {string} value Value to store
 * @returns {void}
 */
function remember(key, value) {
    if (!onPublicPage()) {
        localStorage[key] = value;
    }
}

export default {
    data() {
        return {
            system: window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
            userTheme: localStorage.theme,
            userHeartbeatBar: localStorage.heartbeatBarTheme,
            styleElapsedTime: localStorage.styleElapsedTime,
            statusPageTheme: "light",
            forceStatusPageTheme: false,
            path: "",
        };
    },

    mounted() {
        // Default Light
        if (!this.userTheme) {
            this.userTheme = "auto";
        }

        // Default Heartbeat Bar
        if (!this.userHeartbeatBar) {
            this.userHeartbeatBar = "normal";
        }

        // Default Elapsed Time Style
        if (!this.styleElapsedTime) {
            this.styleElapsedTime = "no-line";
        }

        document.body.classList.add(this.theme);
        this.updateThemeColorMeta();
    },

    computed: {
        theme() {
            // StarWalk: the brand has one theme, black. The stored choices are ignored.
            return "dark";
        },

        isDark() {
            return this.theme === "dark";
        },
    },

    watch: {
        "$route.fullPath"(path) {
            this.path = path;
        },

        userTheme(to, from) {
            remember("theme", to); // SkillHiive
        },

        styleElapsedTime(to, from) {
            remember("styleElapsedTime", to); // SkillHiive
        },

        theme(to, from) {
            document.body.classList.remove(from);
            document.body.classList.add(this.theme);
            this.updateThemeColorMeta();
        },

        userHeartbeatBar(to, from) {
            remember("heartbeatBarTheme", to); // SkillHiive
        },

        heartbeatBarTheme(to, from) {
            document.body.classList.remove(from);
            document.body.classList.add(this.heartbeatBarTheme);
        },
    },

    methods: {
        /**
         * Update the theme color meta tag
         * @returns {void}
         */
        updateThemeColorMeta() {
            // StarWalk: the page canvas
            document.querySelector("#theme-color").setAttribute("content", "#000000");
        },
    },
};
