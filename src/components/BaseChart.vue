<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { ECharts, EChartsCoreOption } from 'echarts/core'
import { echarts } from '@/charts/echarts'

const props = withDefaults(defineProps<{ option: EChartsCoreOption; height?: string; ariaLabel?: string }>(), {
  height: '300px',
  ariaLabel: '统计图表',
})
const emit = defineEmits<{ (e: 'chart-click', params: { name: string; seriesType?: string; dataIndex: number }): void }>()

const el = ref<HTMLDivElement | null>(null)
const chart = shallowRef<ECharts | null>(null)
let ro: ResizeObserver | null = null

onMounted(() => {
  if (!el.value) return
  const c = echarts.init(el.value)
  chart.value = c
  c.setOption(props.option)
  c.on('click', (p) => emit('chart-click', p as unknown as { name: string; seriesType?: string; dataIndex: number }))
  ro = new ResizeObserver(() => c.resize())
  ro.observe(el.value)
})

watch(
  () => props.option,
  (opt) => chart.value?.setOption(opt, { notMerge: true }),
)

onBeforeUnmount(() => {
  ro?.disconnect()
  chart.value?.dispose()
})
</script>

<template>
  <div ref="el" class="base-chart" :style="{ height }" role="img" :aria-label="ariaLabel"></div>
</template>

<style scoped>
.base-chart {
  width: 100%;
}
</style>
