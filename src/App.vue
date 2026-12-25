<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { LINKS, SITE } from '@/config'
import { dataset } from '@/data/store'

const route = useRoute()
const menuOpen = ref(false)
watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
)

const nav = [
  { to: '/', label: '地图' },
  { to: '/events', label: '事件列表' },
  { to: '/stats', label: '数据统计' },
  { to: '/about', label: '关于与共建' },
]
</script>

<template>
  <a class="skip-link" href="#main">跳到主要内容</a>
  <header class="site-header">
    <div class="container header-inner">
      <RouterLink to="/" class="brand" aria-label="返回首页">
        <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true">
          <path d="M32 10c-8.8 0-16 7-16 15.7C16 37.5 32 54 32 54s16-16.5 16-28.3C48 17 40.8 10 32 10z" fill="none" stroke="#e5484d" stroke-width="5" />
          <circle cx="32" cy="26" r="6" fill="#e5484d" />
        </svg>
        <span class="brand-text">
          <strong>{{ SITE.nameZh }}</strong>
          <small>{{ SITE.name }}</small>
        </span>
      </RouterLink>
      <button class="menu-btn" type="button" :aria-expanded="menuOpen" aria-label="菜单" @click="menuOpen = !menuOpen">☰</button>
      <nav class="nav" :class="{ open: menuOpen }" aria-label="主导航">
        <RouterLink v-for="n in nav" :key="n.to" :to="n.to" :class="{ active: n.to === '/' ? route.path === '/' : route.path.startsWith(n.to) }">
          {{ n.label }}
        </RouterLink>
        <label class="dataset-switch" title="切换数据集">
          <span class="sr-only">数据集</span>
          <select v-model="dataset">
            <option value="official">正式数据</option>
            <option value="demo">DEMO 示例数据</option>
          </select>
        </label>
        <a class="btn primary small" :href="LINKS.submitEvent" target="_blank" rel="noopener">＋ 贡献事件</a>
      </nav>
    </div>
  </header>

  <div v-if="dataset === 'demo'" class="demo-banner" role="status">
    <div class="container">
      <strong>DEMO 示例数据模式</strong>：当前展示的全部事件均为虚构的开发测试数据，不对应任何真实事件、企业或个人，也不计入正式统计。
      <button type="button" class="link-btn" @click="dataset = 'official'">切换回正式数据</button>
    </div>
  </div>

  <main id="main">
    <RouterView v-slot="{ Component }">
      <component :is="Component" />
    </RouterView>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <strong>{{ SITE.name }}</strong> · 公益开源项目 · 记录公开报道的食品安全事件，不构成法律意见或产品质量结论。
        <br />
        <span class="muted">
          软件代码采用 Apache-2.0；事件数据、新闻素材与地图底图分别适用各自的许可，详见
          <a :href="LINKS.dataSources" target="_blank" rel="noopener">数据来源与许可</a>。
        </span>
      </div>
      <div class="footer-links">
        <a :href="SITE.repoUrl" target="_blank" rel="noopener">GitHub</a>
        <a :href="LINKS.correction" target="_blank" rel="noopener">数据纠错</a>
        <a :href="LINKS.guidelines" target="_blank" rel="noopener">数据规范</a>
        <span v-if="SITE.buildTime" class="muted">构建于 {{ SITE.buildTime }}</span>
      </div>
    </div>
  </footer>
</template>
