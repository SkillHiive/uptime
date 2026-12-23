<template>
    <!--
        SkillHiive: a Vue port of platform's Segmented (apps/web/src/components/ui/Segmented.tsx).
        The sliding pill sits on the chosen option and follows the pointer or keyboard focus.
        It works as a radio group: one option is always chosen.
    -->
    <div ref="root" role="radiogroup" :aria-label="label" class="sh-seg" @mouseleave="hovered = null">
        <button
            v-for="(option, index) in options"
            :key="option.value"
            :ref="(el) => setRef(option.value, el)"
            type="button"
            role="radio"
            :aria-checked="option.value === modelValue"
            :tabindex="option.value === modelValue ? 0 : -1"
            class="sh-seg-option ui-press"
            :class="{ lit: option.value === target, sm: size === 'sm' }"
            @click="choose(option.value)"
            @keydown="onKeyDown($event, index)"
            @mouseenter="hovered = option.value"
            @focus="hovered = option.value"
            @blur="hovered = null"
        >
            {{ option.label }}
        </button>
        <span aria-hidden="true" class="sh-seg-pill" :style="pillStyle"></span>
    </div>
</template>

<script>
export default {
    props: {
        /** Options: [{ value, label }] */
        options: {
            type: Array,
            required: true,
        },
        /** The chosen value */
        modelValue: {
            type: String,
            required: true,
        },
        /** Accessible name for the group */
        label: {
            type: String,
            required: true,
        },
        /** "sm" or "md", as in platform */
        size: {
            type: String,
            default: "md",
        },
    },
    emits: ["update:modelValue"],
    data() {
        return {
            hovered: null,
            pill: { left: 0, top: 0, width: 0, height: 0, opacity: 0 },
            refs: new Map(),
            observer: null,
        };
    },
    computed: {
        target() {
            return this.hovered ?? this.modelValue;
        },
        pillStyle() {
            return {
                left: this.pill.left + "px",
                top: this.pill.top + "px",
                width: this.pill.width + "px",
                height: this.pill.height + "px",
                opacity: this.pill.opacity,
            };
        },
    },
    watch: {
        target() {
            this.measure();
        },
        options() {
            this.$nextTick(() => this.measure());
        },
    },
    mounted() {
        this.measure();
        if (typeof ResizeObserver !== "undefined") {
            this.observer = new ResizeObserver(() => this.measure());
            this.observer.observe(this.$refs.root);
        }
        document.fonts?.ready.then(() => this.measure());
    },
    beforeUnmount() {
        this.observer?.disconnect();
    },
    methods: {
        /**
         * Keep a reference to each option button
         * @param {string} value Option value
         * @param {HTMLElement|null} el Button element
         * @returns {void}
         */
        setRef(value, el) {
            if (el) {
                this.refs.set(value, el);
            } else {
                this.refs.delete(value);
            }
        },
        /**
         * Move the pill onto the target option. offset sizes ignore the hover scale.
         * @returns {void}
         */
        measure() {
            const el = this.refs.get(this.target);
            this.pill = el
                ? { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, opacity: 1 }
                : { ...this.pill, opacity: 0 };
        },
        /**
         * Choose an option
         * @param {string} value Option value
         * @returns {void}
         */
        choose(value) {
            this.$emit("update:modelValue", value);
        },
        /**
         * Arrow keys move the choice, as in platform
         * @param {KeyboardEvent} event Key event
         * @param {number} index Index of the focused option
         * @returns {void}
         */
        onKeyDown(event, index) {
            const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            if (step === 0) {
                return;
            }
            event.preventDefault();
            const next = this.options[(index + step + this.options.length) % this.options.length];
            if (!next) {
                return;
            }
            this.choose(next.value);
            this.$nextTick(() => this.refs.get(next.value)?.focus());
        },
    },
};
</script>

<style lang="scss" scoped>
.sh-seg {
    position: relative;
    display: inline-flex;
    max-width: 100%;
    align-items: center;
    gap: 2px;
    overflow-x: auto;
    padding: 3px;
    border-radius: 10px;
    border: 1px solid var(--color-border-subtle);
    background: var(--color-surface-primary);
}

.sh-seg-option {
    position: relative;
    z-index: 1;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    border: 0;
    border-radius: 7px;
    background: none;
    cursor: pointer;
    padding: 8px 14px;
    font-family: var(--sh-sans);
    font-weight: 500;
    font-size: 14px;
    line-height: 20px;
    color: var(--color-text-secondary);

    &.sm {
        padding: 6px 12px;
        font-size: 12px;
        line-height: 16px;
    }

    &.lit {
        color: var(--sh-on-pill);
    }
}

.sh-seg-pill {
    position: absolute;
    z-index: 0;
    border-radius: 7px;
    background: var(--sh-pill);
    box-shadow: 0 0 16px var(--sw-glow-strong);
    pointer-events: none;
    transition:
        left var(--dur-move) var(--ease-ui),
        width var(--dur-move) var(--ease-ui),
        opacity var(--dur-hover) var(--ease-ui);
}
</style>
