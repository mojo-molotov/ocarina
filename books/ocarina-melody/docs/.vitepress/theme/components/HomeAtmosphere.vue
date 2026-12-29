<script setup lang="ts">
import { useData } from 'vitepress';
import { onMounted, ref, watch } from 'vue';

import { isPhoneOrTablet } from '../device.ts';

const { isDark } = useData();
const mounted = ref(false);
onMounted(() => {
  mounted.value = !isPhoneOrTablet();
});

const grain = ref<HTMLDivElement>();
const motes = ref<{ x: number; y: number; size: number; drift: number; period: number; phase: number }[]>([]);

watch(grain, (element) => {
  if (!element) return;
  // Tile the same small texture at different offsets instead of repainting
  // a full-screen buffer for each frame.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const ctx = tile.getContext('2d');
  if (ctx) {
    const pixels = ctx.createImageData(tile.width, tile.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const tone = Math.random() > 0.5 ? 255 : 0;
      pixels.data.fill(tone, i, i + 3);
      pixels.data[i + 3] = 255 * Math.random() ** 2;
    }
    ctx.putImageData(pixels, 0, 0);
    element.parentElement?.style.setProperty('--emulsion', `url(${tile.toDataURL()})`);
  }

  motes.value = Array.from({ length: 60 }, (_, i) => ({
    x: 100 * ((i * 0.618034 + Math.random() * 0.06) % 1),
    y: Math.random() * 100,
    size: 1.4 + 3.6 * Math.random() ** 2,
    drift: Math.random() * 90 - 45,
    period: 22 + Math.random() * 22,
    phase: -Math.random() * 44
  }));
});
</script>

<template>
  <div v-if="mounted && isDark" class="home-atmosphere" aria-hidden="true">
    <div ref="grain" class="grain" />
    <span
      v-for="(x, index) in [0, 4, 9.5, 17, 24, 31, 51, 72, 76]"
      :key="index"
      class="scratch"
      :style="{ left: x + '%', backgroundPosition: index * 19 + 'px 0', animationDelay: -(index % 2) * 1.5 + 's' }"
    />
    <i
      v-for="(mote, index) in motes"
      :key="index"
      :style="{
        left: mote.x + '%',
        top: mote.y + '%',
        width: mote.size + 'px',
        '--drift': mote.drift + 'px',
        animationDuration: mote.period + 's',
        animationDelay: mote.phase + 's'
      }"
    />
  </div>
</template>

<style scoped>
.home-atmosphere {
  position: fixed;
  inset: 0;
  width: 100vw;
  overflow: hidden;
  pointer-events: none;
  color: #bababa;
  background: radial-gradient(ellipse at center, transparent 26%, rgb(200 200 200 / 5%));
}

.scratch {
  position: absolute;
  inset-block: -90px;
  width: 1px;
  background-image: var(--emulsion);
  mix-blend-mode: screen;
  opacity: 0.21;
  animation: scratch 6s steps(1) infinite;
}

.scratch:nth-of-type(3n) {
  opacity: 0.11;
}
.scratch:nth-of-type(4n) {
  opacity: 0.32;
}

@keyframes scratch {
  0% {
    transform: translate(11vw, 0);
  }
  8% {
    transform: translate(4vw, 41px);
  }
  16% {
    transform: translate(3.9vw, -70px);
  }
  25% {
    transform: translate(-8vw, 80px);
  }
  33% {
    transform: translate(-11vw, 15px);
  }
  41% {
    transform: translate(-17vw, -20px);
  }
  50% {
    transform: translate(46vw, 24px);
  }
  58% {
    transform: translate(44vw, -12px);
  }
  66% {
    transform: translate(38vw, 73px);
  }
  75% {
    transform: translate(29vw, -50px);
  }
  83% {
    transform: translate(28.8vw, 50px);
  }
  91% {
    transform: translate(17vw, -15px);
  }
}

.grain {
  position: absolute;
  inset: -96px;
  background-image: var(--emulsion);
  mask-image: radial-gradient(ellipse, #0007 10%, black 70%);
  opacity: 0.12;
  animation: grain 4s steps(1) infinite;
}

.home-atmosphere i {
  position: absolute;
  aspect-ratio: 1;
  background: currentColor;
  box-shadow: 0 0 3px #bbb6;
  border-radius: 50%;
  animation: float ease-in-out infinite;
}

.home-atmosphere i:nth-of-type(5n) {
  aspect-ratio: 0.65;
  rotate: -30deg;
  border-radius: 65% 35% 50% 40%;
}

.home-atmosphere i:nth-of-type(3n) {
  filter: blur(1px);
}

@keyframes grain {
  12% {
    transform: translate(37px, -71px);
  }
  24% {
    transform: translate(-52px, 30px);
  }
  36% {
    transform: translate(85px, 6px);
  }
  48% {
    transform: translate(-24px, -86px);
  }
  60% {
    transform: translate(39px, 64px);
  }
  72% {
    transform: translate(-75px, -31px);
  }
  84% {
    transform: translate(-11px, 85px);
  }
}

@keyframes float {
  0% {
    opacity: 0;
    transform: translate(0, 12vh) scale(0.55);
  }
  35% {
    opacity: 0.52;
    transform: translate(var(--drift), 3vh);
  }
  68% {
    opacity: 0.33;
    transform: translate(calc(var(--drift) * -0.5), -5vh);
  }
  100% {
    opacity: 0;
    transform: translate(0, -14vh) scale(0.65);
  }
}

@media (max-width: 48rem) {
  .home-atmosphere i:nth-of-type(even) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scratch,
  .grain,
  .home-atmosphere i {
    animation: none;
  }
  .home-atmosphere i {
    opacity: 0.25;
  }
}
</style>
