<template>
    <!--
        SkillHiive: the heartbeat bar. Thin rounded bars, one per beat or bucket, newest on the right.
        Up beats use the accent at half strength and the newest at full; down and degraded at full;
        no data is a neutral tint. Hovering a bar shows its time, state and response time.
    -->
    <div ref="bar" class="sh-beats" :class="{ dense: all && beats.length > 60 }" role="img" :aria-label="summary" @mouseleave="hide">
        <span
            v-for="(beat, index) in shown"
            :key="beat.key"
            class="sh-beat"
            :class="'is-' + beat.state"
            :style="{ opacity: beat.state === 'up' && index < shown.length - 1 ? 0.5 : 1 }"
            @mouseenter="beat.label ? show($event, beat) : hide()"
        ></span>
        <Teleport to="body">
            <div v-if="tip" class="sh-tip sh-mono" :style="tip.style" role="tooltip">{{ tip.text }}</div>
        </Teleport>
    </div>
</template>

<script>
const MIN_WIDTH = 3;
const GAP = 2;

export default {
    props: {
        /** Beats, oldest first: [{ key, state, label }] */
        beats: {
            type: Array,
            required: true,
        },
        /** Screen reader summary of the bar */
        summary: {
            type: String,
            default: "",
        },
        /** Show every beat (range buckets), instead of the newest that fit */
        all: {
            type: Boolean,
            default: false,
        },
        /** Tooltip for padding bars */
        emptyLabel: {
            type: String,
            default: "",
        },
    },
    data() {
        return {
            fit: 100,
            tip: null,
            observer: null,
        };
    },
    computed: {
        shown() {
            if (this.all) {
                return this.beats;
            }
            const beats = this.beats.slice(-this.fit);
            // Keep bars thin: pad the left with no-data bars when there are fewer beats than fit.
            const pad = [];
            for (let i = beats.length; i < this.fit; i++) {
                pad.push({ key: "pad" + i, state: "none", label: this.emptyLabel });
            }
            return pad.concat(beats);
        },
    },
    mounted() {
        this.measure();
        if (typeof ResizeObserver !== "undefined") {
            this.observer = new ResizeObserver(() => this.measure());
            this.observer.observe(this.$refs.bar);
        }
    },
    beforeUnmount() {
        this.observer?.disconnect();
    },
    methods: {
        /**
         * How many bars fit the width without going under MIN_WIDTH each
         * @returns {void}
         */
        measure() {
            const width = this.$refs.bar?.clientWidth || 0;
            this.fit = Math.max(10, Math.floor((width + GAP) / (MIN_WIDTH + GAP)));
        },
        /**
         * Show the tooltip above a bar
         * @param {MouseEvent} event Pointer event on the bar
         * @param {object} beat The beat under the pointer
         * @returns {void}
         */
        show(event, beat) {
            const rect = event.target.getBoundingClientRect();
            this.tip = {
                text: beat.label,
                style: { left: rect.left + rect.width / 2 + "px", top: rect.top - 8 + "px" },
            };
        },
        /**
         * Hide the tooltip
         * @returns {void}
         */
        hide() {
            this.tip = null;
        },
    },
};
</script>

<style lang="scss" scoped>
.sh-beats {
    display: flex;
    gap: 2px;
    height: 28px;
    min-width: 0;

    &.dense {
        gap: 1px;
    }
}

.sh-beat {
    flex: 1;
    min-width: 0;
    border-radius: 2px;
    transition:
        filter var(--dur-hover) var(--ease-ui),
        background-color var(--dur-hover) var(--ease-ui);

    &:hover {
        filter: brightness(1.3);
    }

    &.is-up {
        background: var(--sh-up);
    }

    &.is-down {
        background: var(--sh-down);
    }

    &.is-pending,
    &.is-degraded {
        background: var(--sh-warn);
    }

    &.is-maintenance {
        background: var(--sh-maint);
    }

    &.is-none {
        background: var(--sh-none);
    }
}
</style>

<!-- eslint-disable-next-line vue-scoped-css/enforce-style-type -->
<style lang="scss">
/* Unscoped: the tooltip is teleported to <body>. */
.sh-tip {
    position: fixed;
    z-index: 700;
    transform: translate(-50%, -100%);
    pointer-events: none;
    white-space: nowrap;
    padding: 8px 10px;
    border-radius: 12px;
    border: 1px solid var(--color-border-subtle);
    background: var(--color-surface-raised);
    box-shadow: var(--shadow-md);
    color: var(--color-text-primary);
    font-size: 11px;
    line-height: 14px;
    animation: ui-page-in var(--dur-hover) var(--ease-ui) backwards;
}
</style>
