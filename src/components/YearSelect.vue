<script setup lang="ts">
import type { DataIndex, YearSelection } from '@/types/event'

defineProps<{ index: DataIndex | null; modelValue: YearSelection | null; label?: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: YearSelection): void }>()

function onChange(ev: Event) {
  const v = (ev.target as HTMLSelectElement).value
  emit('update:modelValue', v === 'all' ? 'all' : Number(v))
}
</script>

<template>
  <label class="field">
    <span>{{ label ?? '年份' }}</span>
    <select :value="modelValue ?? ''" @change="onChange">
      <option value="all">全部年份</option>
      <option v-for="y in [...(index?.years ?? [])].reverse()" :key="y.year" :value="y.year">
        {{ y.year }} 年（{{ y.count }}）
      </option>
    </select>
  </label>
</template>
