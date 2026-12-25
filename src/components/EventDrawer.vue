<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import type { FoodSafetyEvent } from '@/types/event'
import { sortEvents } from '@/data/filters'
import EventCard from './EventCard.vue'

const props = defineProps<{ open: boolean; title: string; subtitle?: string; events: FoodSafetyEvent[] }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const sorted = computed(() => sortEvents(props.events, 'date_desc'))

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="backdrop" @click="emit('close')"></div>
  </Transition>
  <Transition name="slide">
    <aside v-if="open" class="drawer" role="dialog" aria-modal="true" :aria-label="title">
      <header>
        <div>
          <h2>{{ title }}</h2>
          <p v-if="subtitle" class="muted">{{ subtitle }}</p>
        </div>
        <button type="button" class="close" aria-label="关闭" @click="emit('close')">✕</button>
      </header>
      <div class="list">
        <EventCard v-for="e in sorted" :key="e.id" :event="e" compact />
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 40;
}
.drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(440px, 100vw);
  background: var(--bg-2);
  border-left: 1px solid var(--border);
  z-index: 41;
  display: flex;
  flex-direction: column;
}
header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px 12px;
  border-bottom: 1px solid var(--border);
}
h2 {
  margin: 0;
  font-size: 17px;
}
header p {
  margin: 4px 0 0;
  font-size: 12px;
}
.close {
  background: none;
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 6px;
  width: 30px;
  height: 30px;
  cursor: pointer;
}
.list {
  overflow-y: auto;
  padding: 14px 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.22s ease;
}
.slide-enter-from,
.slide-leave-to {
  transform: translateX(100%);
}
</style>
