<template>
  <div class="roster-portrait-card">
    <button ref="tile" class="roster-portrait" type="button" :disabled="disabled"
      :aria-label="`Open sheet for ${entry.character_name}`" @click="$emit('open')">
      <img v-if="portrait" :src="portrait" alt="" decoding="async" @error="portrait = undefined" />
      <svg v-else viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="35" r="22" />
        <ellipse cx="50" cy="85" rx="34" ry="28" />
      </svg>
    </button>
    <v-btn v-if="canCrop && portrait" class="roster-crop" type="button" size="small"
      variant="flat" color="grey-darken-4" :disabled="disabled" :prepend-icon="mdiCrop"
      :aria-label="`Crop card portrait for ${entry.character_name}`" @click="$emit('crop')">
      Crop
    </v-btn>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { mdiCrop } from '@mdi/js'
import { loadCampaignPortrait, type CampaignEntry } from '@/store/campaignRoster'

const props = defineProps<{ entry: CampaignEntry; disabled: boolean; canCrop: boolean }>()
defineEmits<{ (e: 'open'): void; (e: 'crop'): void }>()
const tile = ref<HTMLButtonElement>()
const portrait = ref<string>()
let observer: IntersectionObserver | undefined
let generation = 0
let visible = false

async function load() {
  const current = ++generation
  try {
    const image = await loadCampaignPortrait(props.entry)
    if (current === generation) portrait.value = image
  } catch {
    if (current === generation) portrait.value = undefined
  }
}

onMounted(() => {
  const reveal = () => {
    visible = true
    void load()
  }
  if (typeof IntersectionObserver !== 'undefined' && tile.value) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer?.disconnect()
        reveal()
      }
    }, { rootMargin: '180px' })
    observer.observe(tile.value)
  } else reveal()
})
watch(() => [props.entry.id, props.entry.owner_id, props.entry.revision], () => {
  portrait.value = undefined
  if (visible) void load()
})
onUnmounted(() => { observer?.disconnect(); generation++ })
</script>

<style scoped>
.roster-portrait-card { position: relative; }
.roster-crop { position: absolute; right: 8px; bottom: 8px; }
@media (hover: hover) {
  .roster-crop {
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s;
  }
  .roster-portrait-card:hover .roster-crop,
  .roster-portrait:focus-visible + .roster-crop,
  .roster-crop:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }
}
.roster-portrait {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: #2a2a2a;
  cursor: pointer;
}
.roster-portrait:focus-visible { outline: 2px solid rgb(var(--v-theme-primary)); outline-offset: -3px; }
.roster-portrait:disabled { cursor: default; }
.roster-portrait img { display: block; width: 100%; height: 100%; object-fit: cover; }
.roster-portrait svg { width: 60%; height: 60%; fill: #555; }
</style>
