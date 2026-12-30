<script setup lang="ts">
import type { FoodSafetyEvent } from '@/types/event'
import { cardDate, formatLocation } from '@/data/format'
import { computed } from 'vue'
import { HANDLING, IMPACT_RELATION } from '@/data/labels'
import { useDicts } from '@/data/store'
import VerificationBadge from './VerificationBadge.vue'

const props = defineProps<{ event: FoodSafetyEvent; compact?: boolean }>()
const { categoryName } = useDicts()
const dateInfo = computed(() => cardDate(props.event))
const outside = computed(() => (props.event.impactAreas ?? []).filter((a) => a.province !== props.event.location.province))
const impactProvinces = computed(() => new Set(outside.value.map((a) => a.province)).size)
const impactTitle = computed(() => outside.value.map((a) => `${IMPACT_RELATION[a.relation].label}：${a.province}${a.city ? a.city : ''}`).join('\n'))
</script>

<template>
  <RouterLink class="event-card" :class="{ compact }" :to="{ name: 'event', params: { id: event.id } }">
    <div class="top">
      <VerificationBadge :status="event.verificationStatus" />
      <span v-if="event.demo" class="demo-tag">DEMO</span>
      <span class="date" :title="dateInfo.title">{{ dateInfo.text }}</span>
    </div>
    <h3 class="title">{{ event.title }}</h3>
    <div class="meta">
      <span>📍 {{ formatLocation(event.location) }}</span>
      <span class="chip">{{ categoryName(event.category) }}</span>
      <span class="handling">{{ HANDLING[event.handlingStatus] }}</span>
      <span v-if="event.nationwide" class="impact" title="来源表明影响范围为全国">影响全国</span>
      <span v-else-if="impactProvinces > 0" class="impact" :title="impactTitle">涉及 {{ impactProvinces }} 个外省</span>
    </div>
    <p v-if="!compact" class="summary">{{ event.summary }}</p>
  </RouterLink>
</template>

<style scoped>
.event-card {
  display: block;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--panel);
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.event-card:hover {
  border-color: var(--red);
  background: var(--panel-2);
}
.event-card.compact {
  padding: 10px 12px;
}
.top {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.date {
  margin-left: auto;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.title {
  margin: 8px 0 6px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
}
.compact .title {
  font-size: 14px;
  margin: 6px 0 4px;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  font-size: 12px;
  color: var(--text-2);
}
.handling {
  color: var(--muted);
}
.impact {
  color: #5b9cf2;
}
.summary {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
