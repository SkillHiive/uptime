<template>
    <!--
        SkillHiive: the public status page, as visitors see it.
        Edit mode stays upstream's (src/pages/StatusPage.vue). Design: docs/uptime-ui-plan.md.
        A row is a dot, a name, a bar and a figure. State is shown, not explained.
    -->
    <div class="sh-status ui-page">
        <header class="sh-nav">
            <a class="sh-mark" :href="'/status/' + slug">
                <img :src="logoUrl" alt="" class="sh-logo" />
                <span class="sh-bold">{{ titleName }}</span>
                <span class="sh-mono sh-tag">{{ $t("skillhiive.status") }}</span>
            </a>
            <div class="sh-nav-end">
                <template v-if="hasToken">
                    <button type="button" class="sh-link ui-press" data-testid="edit-button" @click="$emit('edit')">
                        {{ $t("Edit Status Page") }}
                    </button>
                    <a href="/manage-status-page" class="sh-link ui-press">{{ $t("Go to Dashboard") }}</a>
                </template>
                <a v-else class="sh-link sh-mono ui-press" href="https://skillhiive.com">skillhiive.com</a>
            </div>
        </header>

        <!-- Overall state -->
        <section v-if="loadedData" class="sh-card sh-state ui-rise" aria-live="polite">
            <!-- eslint-disable vue/no-v-html -->
            <svg
                class="sh-state-icon"
                :class="'is-' + overall.kind"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                v-html="icons[overall.kind]"
            ></svg>
            <!-- eslint-enable vue/no-v-html -->
            <div>
                <h1 class="sh-bold sh-state-line" data-testid="overall-state">{{ overall.text }}</h1>
                <div class="sh-mono sh-when">{{ $t("skillhiive.updated", [updatedAt]) }}</div>
            </div>
        </section>
        <section v-else class="sh-card sh-state delayed-fade" aria-hidden="true">
            <span class="ui-skeleton" style="width: 40px; height: 40px; border-radius: 50%"></span>
            <div style="flex: 1">
                <span class="ui-skeleton d-block" style="width: 40%; height: 22px"></span>
                <span class="ui-skeleton d-block mt-2" style="width: 24%; height: 12px"></span>
            </div>
        </section>

        <!-- Active incidents -->
        <section
            v-for="incident in activeIncidents"
            :key="'i' + incident.id"
            class="sh-card sh-notice ui-rise"
            :class="'is-' + noticeKind(incident.style)"
            data-testid="incident"
        >
            <div class="sh-bold sh-notice-title" data-testid="incident-title">{{ incident.title }}</div>
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div class="sh-notice-body" data-testid="incident-content" v-html="markdown(incident.content)"></div>
            <div class="sh-mono sh-notice-meta">
                {{ $t("skillhiive.started", [time(incident.createdDate)]) }}
                <template v-if="incident.lastUpdatedDate">
                    · {{ $t("skillhiive.updated", [time(incident.lastUpdatedDate)]) }}
                </template>
            </div>
        </section>

        <!-- Maintenance -->
        <section
            v-for="maintenance in maintenanceList"
            :key="'m' + maintenance.id"
            class="sh-card sh-notice is-maintenance ui-rise"
        >
            <div class="sh-bold sh-notice-title">{{ maintenance.title }}</div>
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div class="sh-notice-body" v-html="markdown(maintenance.description)"></div>
            <div class="sh-mono sh-notice-meta"><MaintenanceTime :maintenance="maintenance" /></div>
        </section>

        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-if="descriptionHtml" class="sh-description" data-testid="description" v-html="descriptionHtml"></div>

        <!-- Range switch: only ranges whose figures are real for every monitor -->
        <div v-if="rangeOptions.length > 1" class="sh-range">
            <Segmented v-model="range" :options="rangeOptions" :label="$t('skillhiive.range')" size="sm" />
        </div>

        <!-- Groups -->
        <template v-if="loadedData">
            <div v-if="groups.length === 0" class="sh-empty">{{ $t("skillhiive.noServices") }}</div>
            <section
                v-for="(group, groupIndex) in groups"
                :key="group.key"
                class="ui-rise"
                :style="{ animationDelay: Math.min(groupIndex, 5) * 30 + 'ms' }"
            >
                <h2 class="sh-mono sh-label" data-testid="group-name">{{ group.name }}</h2>
                <div class="sh-card sh-group">
                    <div v-for="item in group.rows" :key="item.id" class="sh-row" data-testid="monitor-row">
                        <span class="sh-dot" :class="'is-' + item.state" role="img" :aria-label="item.stateText"></span>
                        <span class="sh-name" data-testid="monitor-name">{{ item.name }}</span>
                        <BeatBar
                            class="sh-bar"
                            :beats="item.beats"
                            :all="range !== '24h'"
                            :summary="item.name + ': ' + item.stateText"
                            :empty-label="$t('skillhiive.state.none')"
                        />
                        <span class="sh-mono sh-figure">{{ item.figure }}</span>
                    </div>
                </div>
            </section>
        </template>
        <template v-else>
            <div class="delayed-fade" aria-hidden="true">
                <div v-for="n in 2" :key="n">
                    <span class="ui-skeleton d-block sh-label" style="width: 48px; height: 12px"></span>
                    <div class="sh-card sh-group">
                        <div v-for="m in 2" :key="m" class="sh-row">
                            <span class="ui-skeleton" style="width: 8px; height: 8px; border-radius: 50%"></span>
                            <span class="ui-skeleton" style="height: 14px; width: 80%"></span>
                            <span class="ui-skeleton sh-bar" style="height: 28px"></span>
                            <span class="ui-skeleton" style="height: 14px"></span>
                        </div>
                    </div>
                </div>
            </div>
        </template>

        <!-- History -->
        <template v-if="pastIncidents.length > 0">
            <h2 class="sh-mono sh-label">{{ $t("skillhiive.history") }}</h2>
            <div class="sh-card sh-history">
                <div v-for="incident in pastIncidents" :key="'h' + incident.id" class="sh-history-item">
                    <span class="sh-mono sh-history-date">{{ day(incident.createdDate) }}</span>
                    <span>
                        <span class="sh-bold">{{ incident.title }}</span>
                        <span class="sh-history-text">{{ firstLine(incident.content) }}</span>
                    </span>
                </div>
            </div>
            <div v-if="hasMore" class="sh-more">
                <button
                    type="button"
                    class="sh-link ui-press"
                    :disabled="historyLoading"
                    @click="$emit('load-more')"
                >
                    {{ $t("skillhiive.showMore") }}
                </button>
            </div>
        </template>

        <footer class="sh-footer">
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div v-if="footerHtml" class="sh-footer-text" data-testid="footer-text" v-html="footerHtml"></div>
            <nav class="sh-footer-links">
                <a class="ui-press" href="https://github.com/louislam/uptime-kuma" data-testid="powered-by">
                    {{ $t("skillhiive.builtOn") }}
                </a>
                <span aria-hidden="true" class="sh-mono">·</span>
                <a class="ui-press" href="https://github.com/SkillHiive/uptime">{{ $t("skillhiive.source") }}</a>
                <span aria-hidden="true" class="sh-mono">·</span>
                <a class="ui-press" :href="'/status/' + slug + '/rss'">{{ $t("skillhiive.rss") }}</a>
            </nav>
        </footer>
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

const ICONS = {
    up: '<circle cx="12" cy="12" r="9.5"/><path d="M8 12.3l2.7 2.7L16.2 9.5"/>',
    down: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    pending: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5V12l3 2"/>',
    maintenance:
        '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1l-5 5a1.4 1.4 0 0 0 2 2l5-5a4 4 0 0 0 5.1-5.4l-2.3 2.3-2-.4-.4-2z"/>',
    none: '<circle cx="12" cy="12" r="9.5"/><path d="M8 12h8"/>',
};

const STATE_OF = {
    [DOWN]: "down",
    [UP]: "up",
    [PENDING]: "pending",
    [MAINTENANCE]: "maintenance",
};

const RANGES = ["24h", "7d", "30d", "90d"];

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
            icons: ICONS,
            range: "24h",
            ranges: {},
        };
    },
    computed: {
        titleName() {
            const title = (this.config.title || "").trim();
            return title.replace(/\s+status$/i, "") || title;
        },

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
            return this.$root.publicGroupList.map((group, index) => ({
                key: group.id ?? "g" + index,
                name: group.name,
                rows: group.monitorList.map((monitor) => this.row(monitor)),
            }));
        },

        overall() {
            const rows = this.groups.flatMap((g) => g.rows);
            if (rows.length === 0) {
                return { kind: "none", text: this.$t("skillhiive.noServices") };
            }
            const names = (state) => rows.filter((r) => r.state === state).map((r) => r.name);
            const down = names("down");
            if (down.length > 0) {
                return { kind: "down", text: this.$t("skillhiive.down", [down.join(", ")]) };
            }
            const maintenance = names("maintenance");
            if (maintenance.length > 0) {
                return { kind: "maintenance", text: this.$t("skillhiive.maintenance", [maintenance.join(", ")]) };
            }
            const pending = names("pending");
            if (pending.length > 0) {
                return { kind: "pending", text: pending.join(", ") + " " + this.$t("skillhiive.state.pending") };
            }
            return { kind: "up", text: this.$t("skillhiive.allUp") };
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
/* The app's nav-block in dark mode. Unscoped: the theme class sits on <body>. */
body.dark .sh-nav {
    background: rgba(12, 15, 20, 0.13);
    border-color: var(--color-border-default);
}

/* Markdown from the editor renders through v-html, outside the scoped styles. */
.sh-notice-body p,
.sh-description p,
.sh-footer-text p {
    margin: 0;
}
</style>

<style lang="scss" scoped>
.sh-status {
    max-width: 640px;
    margin: 0 auto;
    padding: 20px 0 48px;
    color: var(--color-text-primary);
    font-size: 15px;
    line-height: 22px;
}

.sh-mono {
    font-family: var(--sh-mono);
    font-variant-numeric: tabular-nums;
}

.sh-bold {
    font-family: popreg-bold, popreg, system-ui, sans-serif;
}

.sh-card {
    background: var(--color-surface-primary);
    border: 1px solid var(--color-border-subtle);
    border-radius: 22px;
}

/* The app's nav-block glass */
.sh-nav {
    position: sticky;
    top: 2vh;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 10px 8px 8px;
    border-radius: 22px;
    border: 0.5px solid rgba(15, 15, 18, 0.12);
    background: rgba(255, 255, 255, 0.62);
    backdrop-filter: blur(8px);
    /* stylelint-disable-next-line property-no-vendor-prefix -- Safari 17 needs the prefix for the glass */
    -webkit-backdrop-filter: blur(8px);
}

.sh-mark {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    color: inherit;
    text-decoration: none;
}

.sh-logo {
    width: 30px;
    height: 30px;
    border-radius: 9px;
    object-fit: cover;
}

.sh-tag {
    font-size: 12px;
    color: var(--color-text-tertiary);
}

.sh-nav-end {
    display: flex;
    gap: 4px;
}

.sh-link {
    border: 0;
    background: none;
    padding: 6px 10px;
    border-radius: 999px;
    font-size: 12px;
    color: var(--color-text-secondary);
    text-decoration: none;

    &:hover {
        color: var(--color-text-primary);
        background: var(--color-overlay-press);
    }
}

.sh-state {
    margin-top: 24px;
    padding: 22px 20px;
    display: flex;
    align-items: center;
    gap: 16px;
}

.sh-state-icon {
    width: 40px;
    height: 40px;
    flex: none;
    transition: color var(--dur-hover) var(--ease-ui);

    &.is-up {
        color: var(--sh-up);
    }

    &.is-down {
        color: var(--sh-down);
    }

    &.is-pending {
        color: var(--sh-warn);
    }

    &.is-maintenance,
    &.is-none {
        color: var(--color-text-secondary);
    }
}

.sh-state-line {
    margin: 0;
    font-size: 22px;
    line-height: 28px;
    letter-spacing: -0.4px;
    font-weight: normal;
}

.sh-when {
    margin-top: 2px;
    font-size: 12px;
    line-height: 16px;
    color: var(--color-text-tertiary);
}

.sh-notice {
    position: relative;
    overflow: hidden;
    margin-top: 12px;
    padding: 16px 20px 16px 22px;

    &::before {
        content: "";
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: 3px;
        background: var(--sh-maint);
    }

    &.is-down::before {
        background: var(--sh-down);
    }

    &.is-warning::before {
        background: var(--sh-warn);
    }
}

.sh-notice-title {
    font-size: 17px;
    line-height: 22px;
    letter-spacing: -0.1px;
}

.sh-notice-body {
    margin-top: 4px;
    font-size: 13px;
    line-height: 18px;
    color: var(--color-text-secondary);
}

.sh-notice-meta {
    margin-top: 8px;
    font-size: 11px;
    line-height: 14px;
    color: var(--color-text-tertiary);
}

.sh-description {
    margin-top: 16px;
    padding: 0 4px;
    font-size: 13px;
    line-height: 18px;
    color: var(--color-text-secondary);
}

.sh-range {
    display: flex;
    justify-content: flex-end;
    margin: 28px 0 4px;
}

.sh-label {
    margin: 24px 0 8px 4px;
    font-size: 11px;
    line-height: 14px;
    letter-spacing: 0.3px;
    font-weight: normal;
    text-transform: lowercase;
    color: var(--color-text-tertiary);
}

.sh-group {
    overflow: hidden;
}

.sh-row {
    display: grid;
    grid-template-columns: 10px 128px minmax(0, 1fr) 64px;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;

    & + & {
        border-top: 1px solid var(--color-border-subtle);
    }
}

.sh-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--sh-none);
    transition: background-color var(--dur-hover) var(--ease-ui);

    &.is-up {
        background: var(--sh-up);
    }

    &.is-down {
        background: var(--sh-down);
    }

    &.is-pending {
        background: var(--sh-warn);
    }

    &.is-maintenance {
        background: var(--sh-maint);
    }
}

.sh-name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.sh-figure {
    font-size: 13px;
    line-height: 18px;
    text-align: right;
    color: var(--color-text-secondary);
}

.sh-empty {
    margin-top: 32px;
    text-align: center;
    color: var(--color-text-secondary);
}

.sh-history-item {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 12px;
    padding: 14px 16px;
    font-size: 13px;
    line-height: 18px;

    & + & {
        border-top: 1px solid var(--color-border-subtle);
    }
}

.sh-history-date {
    font-size: 12px;
    color: var(--color-text-tertiary);
}

.sh-history-text {
    margin-left: 6px;
    color: var(--color-text-secondary);
}

.sh-more {
    display: flex;
    justify-content: center;
    margin-top: 8px;
}

.sh-footer {
    margin-top: 32px;
    text-align: center;
    font-size: 13px;
    color: var(--color-text-tertiary);
}

.sh-footer-text {
    margin-bottom: 8px;
}

.sh-footer-links {
    display: flex;
    justify-content: center;
    gap: 6px;

    a {
        padding: 4px 8px;
        border-radius: 999px;
        color: inherit;
        text-decoration: none;

        &:hover {
            color: var(--color-text-primary);
        }
    }
}

@media (max-width: 560px) {
    .sh-row {
        grid-template-columns: 10px minmax(0, 1fr) auto;
        row-gap: 10px;
    }

    .sh-bar {
        grid-column: 1 / -1;
        order: 4;
    }
}
</style>
