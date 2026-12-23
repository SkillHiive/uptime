<template>
    <!--
        StarWalk: the site's hero light behind the headline (starwalk-website, static/hero.mp4).
        The light carries the state: white when everything is up, the state colour otherwise.
        Phones, reduced motion and data saving get the still picture and never load the video.
    -->
    <div class="sw-slats" :style="{ '--light': color }" aria-hidden="true">
        <img class="sw-slats-light" :src="poster" alt="" />
        <video
            v-if="moving"
            ref="video"
            class="sw-slats-light"
            :src="video"
            :poster="poster"
            autoplay
            muted
            loop
            playsinline
        ></video>
    </div>
</template>

<script>
import poster from "../../assets/starwalk/media/slats.webp";
import video from "../../assets/starwalk/media/slats.mp4";

const STILL = "(prefers-reduced-motion: reduce), (max-width: 720px)";

export default {
    props: {
        /** State colour, as #rrggbb */
        color: { type: String, default: "#ffffff" },
    },
    data() {
        return { poster, video, moving: false };
    },
    mounted() {
        this.still = window.matchMedia(STILL);
        this.still.addEventListener("change", this.decide);
        this.decide();
        // Out of sight, the video rests.
        this.seen = new IntersectionObserver(([entry]) => {
            const element = this.$refs.video;
            if (element) {
                entry.isIntersecting ? element.play().catch(() => {}) : element.pause();
            }
        });
        this.seen.observe(this.$el);
    },
    beforeUnmount() {
        this.still.removeEventListener("change", this.decide);
        this.seen.disconnect();
    },
    methods: {
        /**
         * Moving picture or still one
         * @returns {void}
         */
        decide() {
            this.moving = !this.still.matches && !navigator.connection?.saveData;
        },
    },
};
</script>

<style lang="scss" scoped>
.sw-slats {
    /* Edge to edge, out of upstream's centred container and its top margin */
    position: absolute;
    top: -1rem;
    left: 50%;
    width: 100vw;
    margin-left: -50vw;
    height: clamp(480px, 78vh, 760px);
    overflow: hidden;
    pointer-events: none;
    isolation: isolate;
    background: #000000;
    mask-image: linear-gradient(#000 45%, transparent);

    /* White light times the state colour; white leaves it as it is. */
    &::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 1;
        background: var(--light);
        mix-blend-mode: multiply;
        transition: background-color 900ms var(--sh-ease-out);
    }

    /* The site's own scrim, a little deeper: the page is for reading. */
    &::after {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 2;
        background:
            linear-gradient(180deg, rgba(0, 0, 0, 0.55) 0%, rgba(0, 0, 0, 0.2) 30%, rgba(0, 0, 0, 0.35) 100%),
            radial-gradient(70% 60% at 50% 42%, rgba(0, 0, 0, 0.62) 0%, rgba(0, 0, 0, 0.1) 100%);
    }
}

.sw-slats-light {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 0;
    animation: sw-drift 25s var(--sw-ease-drift) infinite alternate;
}

@keyframes sw-drift {
    to {
        transform: scale(1.06);
    }
}

@media (prefers-reduced-motion: reduce) {
    .sw-slats-light {
        animation: none;
    }
}
</style>
