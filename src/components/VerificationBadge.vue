<script setup lang="ts">
import { computed } from 'vue'
import type { VerificationStatus } from '@/types/event'
import { VERIFICATION } from '@/data/labels'

const props = defineProps<{ status: VerificationStatus }>()
const info = computed(() => VERIFICATION[props.status] ?? { label: props.status, tone: 'reported', desc: '' })
</script>

<template>
  <span class="badge" :class="`tone-${info.tone}`" :title="info.desc">{{ info.label }}</span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  border: 1px solid currentColor;
}
.badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.tone-confirmed {
  color: #4cc3a5;
}
.tone-investigating {
  color: #5b9cf2;
}
.tone-reported {
  color: #f2a541;
}
.tone-disputed {
  color: #b18cf2;
}
.tone-refuted {
  color: #9aa3b2;
}
</style>
