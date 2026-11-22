<template>
    <!--
        SkillHiive: the public status page, as visitors see it.
        Edit mode stays upstream's (src/pages/StatusPage.vue). Design: docs/uptime-ui-plan.md.
        The landing page's look (skillhiive.com) on the page's own content: a row is a dot, a name, a bar and a figure.
    -->
    <div class="sh-status" :class="'is-state-' + overall.kind">
        <div class="sh-backdrop" aria-hidden="true"></div>
        <div class="sh-noise" aria-hidden="true"></div>

        <nav class="sh-nav" :aria-label="config.title">
            <a class="sh-nav-item is-on ui-press" :href="'/status/' + slug" aria-current="page">
                <svg viewBox="0 0 24 24" stroke-width="2.2" aria-hidden="true">
                    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
                {{ $t("skillhiive.nav.status") }}
            </a>
            <a v-if="pastIncidents.length > 0" class="sh-nav-item ui-press" href="#history">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M12 7v5l3 2" />
                </svg>
                <span class="sh-hide-sm">{{ $t("skillhiive.nav.history") }}</span>
            </a>
            <a class="sh-nav-item ui-press" :href="'/status/' + slug + '/rss'">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 11a9 9 0 0 1 9 9" />
                    <path d="M4 4a16 16 0 0 1 16 16" />
                    <circle cx="5" cy="19" r="1" />
                </svg>
                <span class="sh-hide-sm">{{ $t("skillhiive.rss") }}</span>
            </a>
            <template v-if="hasToken">
                <button type="button" class="sh-nav-item ui-press" data-testid="edit-button" @click="$emit('edit')">
                    {{ $t("Edit Status Page") }}
                </button>
                <a href="/manage-status-page" class="sh-nav-item ui-press">{{ $t("Go to Dashboard") }}</a>
            </template>
        </nav>

        <main class="sh-main">
            <!-- Overall state -->
            <header v-if="loadedData" class="ui-rise">
                <div class="sh-eyebrow">
                    <span class="sh-pulse"></span>
                    {{ config.title }}
                </div>
                <i18n-t
                    :keypath="'skillhiive.headline.' + overall.kind"
                    tag="h1"
                    class="sh-headline"
                    data-testid="overall-state"
                    aria-live="polite"
                    scope="global"
                >
                    <template #names>{{ overall.names }}</template>
                    <template #state>
                        <em>{{ overall.word }}</em>
                    </template>
                </i18n-t>
            </header>
            <header v-else class="delayed-fade" aria-hidden="true">
                <span class="ui-skeleton d-block" style="width: 160px; height: 12px"></span>
                <span class="ui-skeleton d-block mt-3" style="width: 55%; height: 64px"></span>
            </header>

            <div class="sh-toolbar ui-rise">
                <i18n-t v-if="updatedAt" keypath="skillhiive.updated" tag="span" class="sh-when" scope="global">
                    <b :key="updatedAt" class="sh-tick">{{ updatedAt }}</b>
                </i18n-t>
                <span v-else></span>
                <Segmented
                    v-if="rangeOptions.length > 1"
                    v-model="range"
                    :options="rangeOptions"
                    :label="$t('skillhiive.range')"
                    size="sm"
                />
            </div>

            <!-- Active incidents -->
            <article
                v-for="incident in activeIncidents"
                :key="'i' + incident.id"
                class="sh-notice ui-rise"
                :class="'is-' + noticeKind(incident.style)"
                data-testid="incident"
            >
                <div class="sh-notice-top">
                    <span class="sh-pulse"></span>
                    <h2 class="sh-notice-title" data-testid="incident-title">{{ incident.title }}</h2>
                </div>
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div class="sh-notice-body" data-testid="incident-content" v-html="markdown(incident.content)"></div>
                <div class="sh-notice-meta">
                    {{ $t("skillhiive.started", [time(incident.createdDate)]) }}
                    <template v-if="incident.lastUpdatedDate">
                        · {{ $t("skillhiive.updated", [time(incident.lastUpdatedDate)]) }}
                    </template>
                </div>
            </article>

            <!-- Maintenance -->
            <article
                v-for="maintenance in maintenanceList"
                :key="'m' + maintenance.id"
                class="sh-notice is-maintenance ui-rise"
            >
                <div class="sh-notice-top">
                    <span class="sh-pulse"></span>
                    <h2 class="sh-notice-title">{{ maintenance.title }}</h2>
                </div>
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div class="sh-notice-body" v-html="markdown(maintenance.description)"></div>
                <div class="sh-notice-meta"><MaintenanceTime :maintenance="maintenance" /></div>
            </article>

            <!-- eslint-disable-next-line vue/no-v-html -->
            <div v-if="descriptionHtml" class="sh-description" data-testid="description" v-html="descriptionHtml"></div>

            <!-- Groups -->
            <div class="sh-groups">
                <template v-if="loadedData">
                    <div v-if="groups.length === 0" class="sh-empty">{{ $t("skillhiive.noServices") }}</div>
                    <section
                        v-for="(group, groupIndex) in groups"
                        :key="group.key"
                        class="ui-rise"
                        :style="{ animationDelay: Math.min(groupIndex, 5) * 40 + 'ms' }"
                    >
                        <h2 class="sh-label" :class="'is-' + group.state" data-testid="group-name">
                            <i></i>
                            {{ group.name }}
                        </h2>
                        <div class="sh-card">
                            <div
                                v-for="item in group.rows"
                                :key="item.id"
                                class="sh-row"
                                :class="'is-' + item.state"
                                data-testid="monitor-row"
                            >
                                <span class="sh-dot" role="img" :aria-label="item.stateText"></span>
                                <span class="sh-name" data-testid="monitor-name">{{ item.name }}</span>
                                <BeatBar
                                    class="sh-bar"
                                    :beats="item.beats"
                                    :all="range !== '24h'"
                                    :summary="item.name + ': ' + item.stateText"
                                    :empty-label="$t('skillhiive.state.none')"
                                />
                                <span class="sh-figure">{{ item.figure }}</span>
                            </div>
                        </div>
                    </section>
                </template>
                <div v-else class="delayed-fade" aria-hidden="true">
                    <section v-for="n in 2" :key="n">
                        <span class="ui-skeleton d-block sh-label" style="width: 56px; height: 12px"></span>
                        <div class="sh-card">
                            <div v-for="m in 2" :key="m" class="sh-row">
                                <span class="ui-skeleton" style="width: 8px; height: 8px; border-radius: 50%"></span>
                                <span class="ui-skeleton" style="height: 14px; width: 80%"></span>
                                <span class="ui-skeleton sh-bar" style="height: 28px"></span>
                                <span class="ui-skeleton" style="height: 14px"></span>
                            </div>
                        </div>
                    </section>
                </div>
            </div>

            <!-- History -->
            <section v-if="pastIncidents.length > 0" id="history" class="sh-history ui-rise">
                <h2 class="sh-label is-none">
                    <i></i>
                    {{ $t("skillhiive.history") }}
                </h2>
                <div class="sh-card">
                    <div v-for="incident in pastIncidents" :key="'h' + incident.id" class="sh-history-item">
                        <span class="sh-history-date">{{ day(incident.createdDate) }}</span>
                        <span>
                            <span class="sh-history-title">{{ incident.title }}</span>
                            <span class="sh-history-text">{{ firstLine(incident.content) }}</span>
                        </span>
                    </div>
                </div>
                <div v-if="hasMore" class="sh-more">
                    <button
                        type="button"
                        class="sh-btn ui-press"
                        :disabled="historyLoading"
                        @click="$emit('load-more')"
                    >
                        {{ $t("skillhiive.showMore") }}
                    </button>
                </div>
            </section>

            <footer class="sh-footer">
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div v-if="footerHtml" class="sh-footer-text" data-testid="footer-text" v-html="footerHtml"></div>
                <nav class="sh-footer-links">
                    <a href="https://github.com/louislam/uptime-kuma" data-testid="powered-by">
                        {{ $t("skillhiive.builtOn") }}
                    </a>
                    <span aria-hidden="true">·</span>
                    <a href="https://github.com/SkillHiive/uptime">{{ $t("skillhiive.source") }}</a>
                    <span aria-hidden="true">·</span>
                    <a :href="'/status/' + slug + '/rss'">{{ $t("skillhiive.rss") }}</a>
                </nav>
            </footer>
        </main>
    </div>
</template>

<script>
import axios from "axios";
import dayjs from "dayjs";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { DOWN, MAINTENANCE, PENDING, UP } from "../../util.ts";
import MaintenanceTime from "../MaintenanceTime.vue";
import BeatBar from "./BeatBar.vue";
import Segmented from "./Segmented.vue";

const STATE_OF = {
    [DOWN]: "down",
    [UP]: "up",
    [PENDING]: "pending",
    [MAINTENANCE]: "maintenance",
};

const RANGES = ["24h", "7d", "30d", "90d"];

const RANK = { none: 0, up: 1, pending: 2, maintenance: 3, down: 4 };

/**
 * The most serious state in a list
 * @param {string[]} states Row states
 * @returns {string} State
 */
function worstState(states) {
    return states.reduce((worst, s) => ((RANK[s] ?? 0) > (RANK[worst] ?? 0) ? s : worst), "none");
}

export default {
    components: { BeatBar, MaintenanceTime, Segmented },
    props: {
        slug: { type: String, required: true },
        config: { type: Object, required: true },
        logoUrl: { type: String, required: true },
        hasToken: { type: Boolean, default: false },
        loadedData: { type: Boolean, default: false },
        activeIncidents: { type: Array, default: () => [] },
        maintenanceList: { type: Array, default: () => [] },
        pastIncidents: { type: Array, default: () => [] },
        hasMore: { type: Boolean, default: false },
        historyLoading: { type: Boolean, default: false },
        lastUpdateTime: { type: Object, default: null },
    },
    emits: ["edit", "load-more"],
    data() {
        return {
            range: "24h",
            ranges: {},
        };
    },
    computed: {
        updatedAt() {
            return this.lastUpdateTime ? this.lastUpdateTime.format("HH:mm") : "";
        },

        descriptionHtml() {
            return this.markdown(this.config.description);
        },

        footerHtml() {
            return this.markdown(this.config.footerText);
        },

        rangeOptions() {
            return RANGES.filter((r) => r === "24h" || this.ranges[r]?.complete).map((r) => ({ value: r, label: r }));
        },

        groups() {
            return this.$root.publicGroupList.map((group, index) => {
                const rows = group.monitorList.map((monitor) => this.row(monitor));
                return {
                    key: group.id ?? "g" + index,
                    name: group.name,
                    rows,
                    state: worstState(rows.map((r) => r.state)),
                };
            });
        },

        overall() {
            const rows = this.groups.flatMap((g) => g.rows);
            if (rows.length === 0) {
                return { kind: "none", names: "", word: this.$t("skillhiive.noServices") };
            }
            const names = (state) =>
                rows
                    .filter((r) => r.state === state)
                    .map((r) => r.name)
                    .join(", ");
            for (const kind of ["down", "maintenance", "pending"]) {
                const list = names(kind);
                if (list) {
                    const word =
                        kind === "maintenance"
                            ? this.$t("maintenanceStatus-under-maintenance")
                            : this.$t("skillhiive.state." + kind);
                    return { kind, names: list, word };
                }
            }
            return { kind: "up", names: "", word: this.$t("skillhiive.state.up") };
        },
    },
    watch: {
        lastUpdateTime() {
            this.loadRanges();
        },
    },
    mounted() {
        this.loadRanges();
    },
    methods: {
        /**
         * Fetch the longer ranges, so the switch offers only the ones with real figures
         * @returns {Promise<void>}
         */
        async loadRanges() {
            const results = await Promise.all(
                RANGES.slice(1).map((r) =>
                    axios
                        .get(`/api/status-page/${this.slug}/range/${r}`)
                        .then((res) => [r, res.data])
                        .catch(() => [r, null])
                )
            );
            const ranges = {};
            for (const [r, data] of results) {
                if (data?.ok) {
                    const monitors = Object.values(data.monitors);
                    ranges[r] = { ...data, complete: monitors.length > 0 && monitors.every((m) => m.complete) };
                }
            }
            this.ranges = ranges;
            if (!this.rangeOptions.some((o) => o.value === this.range)) {
                this.range = "24h";
            }
        },

        /**
         * One row: state, beats and the figure for the chosen range
         * @param {object} monitor Public monitor
         * @returns {object} Row view model
         */
        row(monitor) {
            const list = this.$root.heartbeatList[monitor.id] || [];
            const last = list.at(-1);
            const state = last ? (STATE_OF[last.status] ?? "none") : "none";
            const stateText = this.$t("skillhiive.state." + state);
            let beats;
            let uptime;

            const ranged = this.range !== "24h" && this.ranges[this.range]?.monitors[monitor.id];
            if (ranged) {
                uptime = ranged.uptime;
                beats = ranged.buckets.map((b) => ({
                    key: b.t,
                    state: b.state,
                    label: this.bucketLabel(b, this.ranges[this.range]),
                }));
            } else {
                uptime = this.$root.uptimeList[`${monitor.id}_24`];
                beats = list.map((beat) => {
                    const s = STATE_OF[beat.status] ?? "none";
                    const ping = beat.ping != null && s !== "down" ? ` · ${beat.ping} ms` : "";
                    return {
                        key: beat.time,
                        state: s,
                        label: `${this.$root.datetimeFormat(beat.time, "HH:mm")} · ${this.$t("skillhiive.state." + s)}${ping}`,
                    };
                });
            }

            return {
                id: monitor.id,
                name: monitor.name,
                state,
                stateText,
                beats,
                figure: typeof uptime === "number" ? (Math.floor(uptime * 10000) / 100).toFixed(2) + "%" : "",
            };
        },

        /**
         * Tooltip text for a bucket
         * @param {object} bucket Bucket from the range route
         * @param {object} range Range response
         * @returns {string} Label
         */
        bucketLabel(bucket, range) {
            const start = dayjs.unix(bucket.t);
            const when = range.unit === "hour" ? start.format("MMM D HH:mm") : start.format("MMM D");
            const state = this.$t("skillhiive.state." + bucket.state);
            if (bucket.state === "none") {
                return `${when} · ${state}`;
            }
            const pct = (Math.floor((bucket.up / (bucket.up + bucket.down)) * 10000) / 100).toFixed(2);
            const ping = bucket.ping != null ? ` · ${bucket.ping} ms` : "";
            return `${when} · ${pct}%${ping}`;
        },

        /**
         * Map upstream's incident styles to a notice rule colour
         * @param {string} style Upstream incident style
         * @returns {string} down, warning or info
         */
        noticeKind(style) {
            if (style === "danger") {
                return "down";
            }
            if (style === "warning") {
                return "warning";
            }
            return "info";
        },

        /**
         * Sanitized markdown
         * @param {string|null} text Markdown
         * @returns {string} HTML
         */
        markdown(text) {
            return text ? DOMPurify.sanitize(marked(text)) : "";
        },

        /**
         * First line of an incident, as plain text
         * @param {string|null} text Markdown
         * @returns {string} Plain text
         */
        firstLine(text) {
            const plain = DOMPurify.sanitize(marked(text || ""), { ALLOWED_TAGS: [] }).trim();
            return plain.split("\n")[0];
        },

        /**
         * Time of day in the page's timezone
         * @param {string} value Server datetime
         * @returns {string} HH:mm
         */
        time(value) {
            return this.$root.datetimeFormat(value, "HH:mm");
        },

        /**
         * Short date in the page's timezone
         * @param {string} value Server datetime
         * @returns {string} e.g. Nov 14
         */
        day(value) {
            return this.$root.datetimeFormat(value, "MMM D");
        },
    },
};
</script>

<!-- eslint-disable-next-line vue-scoped-css/enforce-style-type -->
<style lang="scss">
/* Unscoped: the page canvas is <body>, and Markdown from the editor renders through v-html. */
body:has(.sh-status) {
    background-color: var(--color-bg-primary);
    overflow-x: hidden;
}

.sh-notice-body p,
.sh-description p,
.sh-footer-text p {
    margin: 0;
}

.sh-notice-body a,
.sh-description a,
.sh-footer-text a {
    color: inherit;
}
</style>

<style lang="scss" scoped>
/* State colours: --c for marks, --ct for text. */
.is-up {
    --c: var(--sh-up);
    --ct: var(--sh-up-text);
}

.is-down {
    --c: var(--sh-down);
    --ct: var(--sh-down-text);
}

.is-pending,
.is-warning {
    --c: var(--sh-warn);
    --ct: var(--sh-warn-text);
}

.is-maintenance {
    --c: var(--sh-maint);
    --ct: var(--sh-maint-text);
}

.is-none,
.is-info {
    --c: var(--sh-none);
    --ct: var(--color-text-tertiary);
}

.is-info {
    --c: var(--color-text-tertiary);
}

.sh-status {
    --state: var(--sh-up);
    --state-text: var(--sh-up-text);

    position: relative;
    color: var(--color-text-primary);
    font-family: var(--sh-mono);
    font-size: 13px;
    line-height: 1.65;

    &.is-state-down {
        --state: var(--sh-down);
        --state-text: var(--sh-down-text);
    }

    &.is-state-pending {
        --state: var(--sh-warn);
        --state-text: var(--sh-warn-text);
    }

    &.is-state-maintenance {
        --state: var(--sh-maint);
        --state-text: var(--sh-maint-text);
    }

    &.is-state-none {
        --state: var(--color-text-tertiary);
        --state-text: var(--color-text-secondary);
    }
}

/* The landing page's effects: dot grid, a glow in the state colour, noise. No content. */
.sh-backdrop {
    position: fixed;
    inset: 0 0 auto;
    height: 560px;
    pointer-events: none;
    background-image: radial-gradient(var(--sh-dot) 0.5px, transparent 0);
    background-size: 20px 20px;
    background-position: -19px -19px;
    mask-image: linear-gradient(to bottom, #000 30%, transparent);

    &::before {
        content: "";
        position: absolute;
        inset: 0;
        background: radial-gradient(
            ellipse 55% 70% at 22% 40%,
            color-mix(in srgb, var(--state) 14%, transparent),
            transparent 70%
        );
        transition: background 600ms var(--ease-ui);
    }
}

.sh-noise {
    position: fixed;
    inset: -50%;
    z-index: 60;
    pointer-events: none;
    opacity: var(--sh-noise);
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
    animation: sh-noise 0.15s steps(1) infinite;
}

@keyframes sh-noise {
    0% {
        transform: translate(0, 0);
    }

    25% {
        transform: translate(-2%, -1%);
    }

    50% {
        transform: translate(1%, 2%);
    }

    75% {
        transform: translate(2%, -2%);
    }

    100% {
        transform: translate(-1%, 1%);
    }
}

/* Nav: the app's glass block, the yellow pill */
.sh-nav {
    position: fixed;
    top: 16px;
    left: 50%;
    z-index: 50;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border-radius: 22px;
    border: 0.5px solid var(--sh-glass-border);
    background: var(--sh-glass);
    backdrop-filter: blur(8px);
    /* stylelint-disable-next-line property-no-vendor-prefix -- Safari 17 needs the prefix for the glass */
    -webkit-backdrop-filter: blur(8px);
}

.sh-nav-item {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 12px;
    border: 0;
    border-radius: 18px;
    background: none;
    font-family: var(--sh-mono);
    font-size: 12.5px;
    font-weight: 600;
    line-height: 18px;
    color: var(--color-text-primary);
    text-decoration: none;
    white-space: nowrap;

    svg {
        width: 15px;
        height: 15px;
        fill: none;
        stroke: currentcolor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    &:not(.is-on):hover {
        color: var(--color-text-primary);
        background: var(--color-overlay-press);
    }

    &.is-on {
        background: var(--sh-pill);
        color: var(--sh-on-pill);
    }
}

.sh-main {
    position: relative;
    z-index: 1;
    max-width: 816px;
    margin: 0 auto;
    padding-top: 116px;
}

/* Overall state */
.sh-eyebrow {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 11px;
    line-height: 16px;
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: var(--color-text-secondary);
}

.sh-pulse {
    position: relative;
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--c, var(--state));
    transition: background-color 400ms var(--ease-ui);

    &::after {
        content: "";
        position: absolute;
        inset: -5px;
        border-radius: 50%;
        border: 1px solid var(--c, var(--state));
        opacity: 0;
        animation: sh-ring 2.6s var(--sh-ease-out) infinite;
    }
}

@keyframes sh-ring {
    0% {
        transform: scale(0.4);
        opacity: 0.7;
    }

    80%,
    100% {
        transform: scale(1.6);
        opacity: 0;
    }
}

.sh-headline {
    margin: 18px 0 0;
    font-family: var(--sh-display);
    font-weight: 900;
    font-size: clamp(2.6rem, 7.4vw, 4.8rem);
    line-height: 0.92;
    letter-spacing: -0.03em;
    color: var(--sh-ink);

    em {
        font-style: italic;
        padding-right: 0.05em;
        color: var(--state-text);
        transition: color 400ms var(--ease-ui);
    }
}

.sh-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    margin-top: 30px;
}

.sh-when {
    font-size: 12px;
    color: var(--color-text-tertiary);
    font-variant-numeric: tabular-nums;

    b {
        font-weight: 500;
        color: var(--color-text-secondary);
    }
}

.sh-tick {
    animation: sh-tick 700ms ease;
}

@keyframes sh-tick {
    35% {
        color: var(--state-text);
    }
}

/* Incident and maintenance notices */
.sh-notice {
    margin-top: 24px;
    padding: 16px 22px;
    border-radius: 20px;
    border: 1px solid color-mix(in srgb, var(--c) 40%, var(--color-border-subtle));
    background: color-mix(in srgb, var(--c) 6%, var(--color-surface-secondary));
}

.sh-notice-top {
    display: flex;
    align-items: center;
    gap: 10px;
}

.sh-notice-title {
    margin: 0;
    font-family: var(--sh-display);
    font-weight: 800;
    font-size: 19px;
    line-height: 1.25;
    letter-spacing: -0.015em;
    color: var(--sh-ink);
}

.sh-notice-body {
    margin-top: 6px;
    padding-left: 16px;
    font-size: 12.5px;
    color: var(--color-text-secondary);
}

.sh-notice-meta {
    margin-top: 10px;
    padding-left: 16px;
    font-size: 11px;
    color: var(--color-text-tertiary);
    font-variant-numeric: tabular-nums;
}

.sh-description {
    margin-top: 24px;
    font-size: 12.5px;
    color: var(--color-text-secondary);
}

/* Groups */
.sh-groups {
    display: flex;
    flex-direction: column;
    gap: 28px;
    margin-top: 44px;

    > div {
        display: flex;
        flex-direction: column;
        gap: 28px;
    }
}

.sh-label {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 10px 4px;
    font-family: var(--sh-mono);
    font-size: 11px;
    font-weight: 700;
    line-height: 16px;
    letter-spacing: 1.4px;
    text-transform: uppercase;
    color: var(--color-text-tertiary);

    i {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--c);
        transition: background-color 400ms var(--ease-ui);
    }
}

.sh-card {
    overflow: hidden;
    border: 1px solid var(--color-border-subtle);
    border-radius: 20px;
    background: var(--color-surface-secondary);
}

.sh-row {
    display: grid;
    grid-template-columns: 8px minmax(110px, 190px) minmax(0, 1fr) 64px;
    align-items: center;
    gap: 16px;
    padding: 18px 22px;
    transition: background-color var(--dur-hover) var(--ease-ui);

    & + & {
        border-top: 1px solid var(--color-border-subtle);
    }

    &:hover {
        background: color-mix(in srgb, var(--color-text-primary) 3%, transparent);
    }
}

.sh-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--c, var(--sh-none));
    transition: background-color 400ms var(--ease-ui);
}

.sh-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--sh-display);
    font-weight: 700;
    font-size: 15px;
    letter-spacing: -0.01em;
    color: var(--sh-ink);
}

.sh-figure {
    text-align: right;
    font-size: 12.5px;
    color: var(--color-text-primary);
    font-variant-numeric: tabular-nums;
}

.sh-empty {
    text-align: center;
    color: var(--color-text-secondary);
}

/* History */
.sh-history {
    margin-top: 56px;
}

.sh-history-item {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 16px;
    padding: 16px 22px;

    & + & {
        border-top: 1px solid var(--color-border-subtle);
    }
}

.sh-history-date {
    padding-top: 2px;
    font-size: 11.5px;
    color: var(--color-text-tertiary);
    font-variant-numeric: tabular-nums;
}

.sh-history-title {
    display: block;
    font-family: var(--sh-display);
    font-weight: 700;
    font-size: 15px;
    letter-spacing: -0.01em;
    color: var(--sh-ink);
}

.sh-history-text {
    display: block;
    margin-top: 2px;
    font-size: 12px;
    color: var(--color-text-secondary);
}

.sh-more {
    display: flex;
    justify-content: center;
    margin-top: 16px;
}

.sh-btn {
    padding: 7px 16px;
    border-radius: 999px;
    border: 1px solid var(--color-border-strong);
    background: none;
    font-family: var(--sh-mono);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-text-secondary);

    &:not(:disabled):hover {
        color: var(--color-text-primary);
        border-color: var(--color-text-primary);
    }
}

/* Footer */
.sh-footer {
    margin-top: 80px;
    padding: 26px 0 44px;
    border-top: 1px solid var(--color-border-subtle);
    text-align: center;
    font-size: 11.5px;
    color: var(--color-text-tertiary);
}

.sh-footer-text {
    margin-bottom: 10px;
}

.sh-footer-links {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 8px 14px;

    a {
        color: inherit;
        text-decoration: none;
        transition: color var(--dur-hover) var(--ease-ui);

        &:hover {
            color: var(--color-text-primary);
        }
    }
}

@media (max-width: 640px) {
    .sh-status {
        padding: 0 4px;
    }

    .sh-nav-item {
        padding: 6px 10px;
        font-size: 12px;
    }

    .sh-hide-sm {
        display: none;
    }

    .sh-main {
        padding-top: 88px;
    }

    .sh-headline {
        font-size: 13vw;
    }

    .sh-toolbar {
        margin-top: 24px;
    }

    .sh-notice {
        padding: 14px 16px;
    }

    .sh-row {
        grid-template-columns: 8px minmax(0, 1fr) auto;
        grid-template-areas:
            "dot name figure"
            "bar bar bar";
        gap: 12px;
        padding: 16px 16px 18px;
    }

    .sh-dot {
        grid-area: dot;
    }

    .sh-name {
        grid-area: name;
    }

    .sh-figure {
        grid-area: figure;
    }

    .sh-bar {
        grid-area: bar;
    }

    .sh-history-item {
        grid-template-columns: minmax(0, 1fr);
        gap: 2px;
        padding: 14px 16px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .sh-noise,
    .sh-pulse::after,
    .sh-tick {
        animation: none;
    }
}
</style>
