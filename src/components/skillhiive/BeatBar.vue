<template>
    <!--
        StarWalk: the heartbeat bar as a dot matrix. One column of dots per beat or bucket, newest on the right.
        Up is lit white dots, brighter for the newest; no data is unlit dots. Down is a solid column, so it
        reads without its colour too. Hovering a column shows its time, state and response time.
        Columns light up from left to right when they first render; the newest live beat glows.
    -->
    <div
        ref="bar"
        class="sh-beats"
        :class="{ dense: all && beats.length > 60 }"
        role="img"
        :aria-label="summary"
        @mouseleave="hide"
    >
        <span
            v-for="(beat, index) in shown"
            :key="beat.key"
            class="sh-beat"
            :class="['is-' + beat.state, { old: index < shown.length - 1, newest: !all && index === shown.length - 1 }]"
            :style="{ '--d': Math.round((index * 480) / shown.length) + 'ms' }"
            @mouseenter="beat.label ? show($event, beat) : hide()"
        ></span>
        <Teleport to="body">
            <div v-if="tip" class="sh-tip sh-mono" :style="tip.style" role="tooltip">{{ tip.text }}</div>
        </Teleport>
    </div>
</template>

<script>
const MIN_WIDTH = 4;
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
    height: 30px;
    min-width: 0;

    &.dense {
        gap: 1px;
    }
}

/* Five dots to a column, six pixels apart, as in the headline's matrix */
.sh-beat {
    --lit: var(--sh-none);

    flex: 1;
    min-width: 0;
    background: radial-gradient(circle at center, var(--lit) 1.5px, transparent 2.1px) center / 100% 6px;
    animation: sh-beat-in 620ms var(--sh-ease-out) backwards;
    animation-delay: var(--d, 0ms);
    transition: opacity var(--dur-hover) var(--ease-ui);

    &.is-up {
        --lit: var(--sh-up);

        &.old {
            opacity: 0.62;
        }
    }

    &.is-pending,
    &.is-degraded {
        --lit: var(--sh-warn);
    }

    &.is-maintenance {
        --lit: var(--sh-maint);
    }

    &.is-down {
        --lit: var(--sh-down);

        border-radius: 2px;
        background: linear-gradient(var(--lit), var(--lit)) center / min(4px, 100%) 100% no-repeat;
        filter: drop-shadow(0 0 5px color-mix(in srgb, var(--lit) 55%, transparent));
    }

    &.newest {
        animation:
            sh-beat-in 620ms var(--sh-ease-out) var(--d, 0ms) backwards,
            sh-beat-glow 2.4s ease-in-out 1.2s infinite;
    }
}

@media (hover: hover) {
    .sh-beats:hover .sh-beat:not(:hover) {
        opacity: 0.3;
    }

    .sh-beats .sh-beat.old:hover,
    .sh-beats .sh-beat:hover {
        opacity: 1;
        filter: drop-shadow(0 0 5px var(--lit));
    }
}

@keyframes sh-beat-in {
    from {
        opacity: 0;
        transform: translateY(6px);
    }

    40% {
        opacity: 1;
        filter: brightness(1.6) drop-shadow(0 0 6px var(--lit));
    }
}

@keyframes sh-beat-glow {
    50% {
        filter: drop-shadow(0 0 5px var(--lit)) drop-shadow(0 0 2px var(--lit));
    }
}

@media (prefers-reduced-motion: reduce) {
    .sh-beat,
    .sh-beat.newest {
        animation: sh-beat-fade var(--dur-move) var(--ease-ui) backwards;
    }
}

@keyframes sh-beat-fade {
    from {
        opacity: 0;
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
    border-radius: 8px;
    border: 1px solid #2e2e2e;
    background: var(--color-surface-raised);
    font-family: var(--sh-mono);
    font-variant-numeric: tabular-nums;
    box-shadow: var(--shadow-md);
    color: var(--color-text-primary);
    font-size: 11px;
    line-height: 14px;
    animation: ui-page-in var(--dur-hover) var(--ease-ui) backwards;
}
</style>
