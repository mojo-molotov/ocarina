<script setup lang="ts">
import { useData } from 'vitepress';
import { isPhoneOrTablet } from '../device.ts';
import { onMounted, ref } from 'vue';

import { audible, setSound } from '../book-sound.ts';

const { lang } = useData();
const available = ref(false);
const key = 'ocarina-book-sound';

onMounted(() => {
  if (isPhoneOrTablet()) return;
  available.value = true;
  try {
    setSound(localStorage.getItem(key) !== 'off');
  } catch {
    // Storage can be unavailable in private browsing.
  }
});

function toggle(): void {
  setSound(!audible.value);
  try {
    localStorage.setItem(key, audible.value ? 'on' : 'off');
  } catch {
    // Keep the in-memory setting for this visit.
  }
}
</script>

<template>
  <button
    v-if="available"
    type="button"
    class="book-sound"
    :aria-label="lang.startsWith('fr') ? 'Son du site' : 'Site audio'"
    :aria-pressed="audible"
    :title="lang.startsWith('fr') ? 'Son du site' : 'Site audio'"
    @click="toggle"
  >
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M3 9h4l5-4v14l-5-4H3Z" />
      <path v-if="audible" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
      <path v-else d="m16 10 5 5m0-5-5 5" />
    </svg>
  </button>
</template>

<style scoped>
.book-sound {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin-inline: auto 5px;
  color: var(--vp-c-text-2);
}
.book-sound:hover {
  color: var(--vp-c-brand-2);
}
</style>
