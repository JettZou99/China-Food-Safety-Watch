<script setup lang="ts">
import { LINKS } from '@/config'
import { dataset } from '@/data/store'

withDefaults(defineProps<{ title?: string; hint?: string; showActions?: boolean }>(), {
  title: '暂无事件数据',
  hint: '',
  showActions: true,
})
</script>

<template>
  <div class="empty">
    <div class="icon" aria-hidden="true">◎</div>
    <h3>{{ title }}</h3>
    <p v-if="hint" class="muted">{{ hint }}</p>
    <p v-else-if="dataset === 'official'" class="muted">
      正式数据库目前还没有收录经核验的事件。本站不会用虚构数据填充统计。欢迎提交有可靠来源的事件线索，或切换到 DEMO 示例数据查看功能演示。
    </p>
    <div v-if="showActions" class="actions">
      <a class="btn primary" :href="LINKS.submitEvent" target="_blank" rel="noopener">贡献食品安全事件</a>
      <button v-if="dataset === 'official'" type="button" class="btn" @click="dataset = 'demo'">查看 DEMO 示例数据</button>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty {
  text-align: center;
  padding: 40px 20px;
  border: 1px dashed var(--border);
  border-radius: 12px;
  background: var(--panel);
}
.icon {
  font-size: 32px;
  color: var(--muted);
}
h3 {
  margin: 8px 0;
  font-size: 16px;
}
p {
  max-width: 560px;
  margin: 0 auto;
  line-height: 1.7;
  font-size: 13px;
}
.actions {
  margin-top: 16px;
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
}
</style>
