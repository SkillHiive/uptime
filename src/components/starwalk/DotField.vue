<template>
    <!--
        StarWalk: the dot field behind the page, ported from the site's Ambient layer
        (starwalk-website, src/lib/components/story/Ambient.svelte, variant "dots").
        Slow bands of light cross the dots, the pointer lights the ones near it, and a new
        `pulse` value sends one ripple out: the page does that on every refresh.
        The dots carry the page's state colour. A still frame on phones and with reduced motion.
    -->
    <canvas ref="canvas" class="sw-dots" aria-hidden="true"></canvas>
</template>

<script>
const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}";
const FRAGMENT = `precision highp float;
uniform vec2 R,M;uniform vec3 C;uniform float T,D,W;
void main(){
  vec2 p=gl_FragCoord.xy/D;
  float sp=26.;vec2 q=mod(p,sp)-sp*.5,c=p-q;
  float w=pow(.5+.5*sin(c.x*.011+c.y*.016-T*.8),6.);
  float m=exp(-length(c-M)/130.);
  float ring=exp(-abs(length(c-R*vec2(.5,.78))-W*620.)/46.)*exp(-W*1.3);
  float v=clamp(smoothstep(2.4,1.,length(q))*(.09+.14*w+.6*m+.8*ring),0.,1.);
  gl_FragColor=vec4(C*v,v);
}`;

const FRAME = 32; // thirty frames a second is enough for slow movement

export default {
    props: {
        /** State colour, as #rrggbb */
        color: { type: String, default: "#ffffff" },
        /** Change to a new value to send one ripple */
        pulse: { type: [String, Number], default: "" },
    },
    watch: {
        color() {
            this.field?.recolor(this.color);
        },
        pulse() {
            this.field?.ripple();
        },
    },
    mounted() {
        // Not reactive: WebGL objects and per-frame values stay out of Vue's proxies.
        this.field = this.start(this.$refs.canvas);
        this.field?.recolor(this.color);
    },
    beforeUnmount() {
        this.field?.stop();
    },
    methods: {
        /**
         * Start drawing on the canvas
         * @param {HTMLCanvasElement} canvas Canvas to draw on
         * @returns {{recolor: Function, ripple: Function, stop: Function}|null} Controls, or null without WebGL
         */
        start(canvas) {
            const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
            if (!gl) {
                return null;
            }
            const program = gl.createProgram();
            for (const [type, source] of [
                [gl.VERTEX_SHADER, VERTEX],
                [gl.FRAGMENT_SHADER, FRAGMENT],
            ]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, source);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
            }
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                return null;
            }
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            const at = (name) => gl.getUniformLocation(program, name);
            const uniform = { R: at("R"), M: at("M"), C: at("C"), T: at("T"), D: at("D"), W: at("W") };

            const still = window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 720px), (pointer: coarse)");
            let pointer = { x: -9999, y: -9999 };
            let color = [1, 1, 1];
            let target = [1, 1, 1];
            let rippleAt = -100000;
            let last = 0;
            let frame = 0;

            const draw = (now) => {
                const scale = Math.min(window.devicePixelRatio || 1, 1.25);
                const width = canvas.clientWidth;
                const height = canvas.clientHeight;
                if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
                    canvas.width = Math.round(width * scale);
                    canvas.height = Math.round(height * scale);
                    gl.viewport(0, 0, canvas.width, canvas.height);
                }
                color = still.matches ? target : color.map((value, i) => value + (target[i] - value) * 0.08);
                gl.uniform2f(uniform.R, width, height);
                gl.uniform2f(uniform.M, pointer.x, height - pointer.y);
                gl.uniform3f(uniform.C, ...color);
                gl.uniform1f(uniform.D, scale);
                gl.uniform1f(uniform.T, still.matches ? 3 : now / 1000);
                gl.uniform1f(uniform.W, still.matches ? 100 : (now - rippleAt) / 1000);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            };
            const loop = (now) => {
                if (now - last >= FRAME) {
                    last = now;
                    draw(now);
                }
                frame = requestAnimationFrame(loop);
            };
            const update = () => {
                cancelAnimationFrame(frame);
                if (still.matches) {
                    draw(performance.now());
                } else {
                    frame = requestAnimationFrame(loop);
                }
            };
            const move = (event) => {
                pointer = { x: event.clientX, y: event.clientY };
            };
            const sized = new ResizeObserver(() => draw(performance.now()));

            sized.observe(canvas);
            window.addEventListener("pointermove", move, { passive: true });
            still.addEventListener("change", update);
            update();

            return {
                recolor: (hex) => {
                    const value = parseInt(hex.slice(1), 16);
                    target = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((part) => part / 255);
                    if (still.matches) {
                        draw(performance.now());
                    }
                },
                ripple: () => {
                    rippleAt = performance.now();
                },
                stop: () => {
                    cancelAnimationFrame(frame);
                    sized.disconnect();
                    window.removeEventListener("pointermove", move);
                    still.removeEventListener("change", update);
                    gl.getExtension("WEBGL_lose_context")?.loseContext();
                },
            };
        },
    },
};
</script>

<style lang="scss" scoped>
.sw-dots {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    mask-image: linear-gradient(transparent 180px, #000 460px);
}
</style>
