<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EventSource, FoodSafetyEvent } from '@/types/event'
import VerificationBadge from '@/components/VerificationBadge.vue'
import { findEvent } from '@/data/loader'
import { useDicts } from '@/data/store'
import { formatDate, formatLocation } from '@/data/format'
import { HANDLING, IMPACT_RELATION, PRECISION, SEVERITY, SOURCE_TYPE, TIMELINE_TYPE, VERIFICATION } from '@/data/labels'
import ChinaMap from '@/components/ChinaMap.vue'
import { correctionLink } from '@/config'

const props = defineProps<{ id: string }>()
const { categoryName, eventTypeName } = useDicts()

const event = ref<FoodSafetyEvent | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

watch(
  () => props.id,
  async (id) => {
    loading.value = true
    error.value = null
    event.value = null
    try {
      event.value = await findEvent(id)
    } catch (e) {
      error.value = (e as Error).message
    } finally {
      loading.value = false
    }
  },
  { immediate: true },
)

const grouped = computed(() => {
  const e = event.value
  const withIdx = (e?.sources ?? []).map((s, i) => ({ ...s, idx: i }))
  return {
    official: withIdx.filter((s) => s.type === 'official'),
    news: withIdx.filter((s) => s.type === 'news'),
    other: withIdx.filter((s) => s.type === 'other'),
  }
})
const timeline = computed(() => [...(event.value?.timeline ?? [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)))

function hostOf(s: EventSource) {
  try {
    return new URL(s.url).hostname
  } catch {
    return ''
  }
}
</script>

<template>
  <div class="page container detail">
    <RouterLink to="/events" class="back">← 返回事件列表</RouterLink>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="error" class="error-box">{{ error }}</p>
    <div v-else-if="!event" class="panel not-found">
      <h1>未找到事件 {{ id }}</h1>
      <p class="muted">事件编号可能有误，或该事件已被合并 / 删除。可在 GitHub 仓库的提交历史中查询变更记录。</p>
    </div>

    <article v-else>
      <div v-if="event.demo" class="demo-note">DEMO 示例事件：内容完全虚构，仅用于功能演示，不对应任何真实事件、企业或个人。</div>

      <header class="head">
        <div class="badges">
          <VerificationBadge :status="event.verificationStatus" />
          <span class="chip">{{ categoryName(event.category) }}</span>
          <span v-for="t in event.eventTypes" :key="t" class="chip">{{ eventTypeName(t) }}</span>
        </div>
        <h1>{{ event.title }}</h1>
        <p class="muted id">事件编号 {{ event.id }} · 最后更新 {{ formatDate(event.lastUpdated) }}</p>
      </header>

      <div class="layout">
        <div class="main-col">
          <section class="panel">
            <h2>事件摘要</h2>
            <p class="summary">{{ event.summary }}</p>
            <p class="notice">摘要由贡献者根据下列来源整理，不代表本项目对相关企业或个人的法律评价。事实以官方通报和原始报道为准。</p>
          </section>

          <section v-if="event.nationwide || event.impactAreas?.length" class="panel" id="impact">
            <h2>影响范围</h2>
            <p v-if="event.nationwide" class="nationwide">来源表明该事件影响范围为全国。</p>
            <ChinaMap :events="[event]" :focus-events="[event]" :selected-province="event.location.province" height="360px" />
            <ul v-if="event.impactAreas?.length" class="impact-list">
              <li v-for="(a, i) in event.impactAreas" :key="i">
                <span class="rel" :style="{ color: IMPACT_RELATION[a.relation].color }">{{ IMPACT_RELATION[a.relation].label }}</span>
                <span>{{ a.province }}{{ a.city ? ` · ${a.city}` : '' }}</span>
                <span v-if="a.note" class="muted">{{ a.note }}</span>
                <span class="refs">
                  来源：
                  <a v-for="r in a.sources" :key="r" :href="event.sources[r]?.url" target="_blank" rel="noopener noreferrer nofollow">[{{ r + 1 }}]</a>
                </span>
              </li>
            </ul>
            <p class="notice">
              黄色边框为事发地所在省份。影响地只记录来源中明确写到的地区，地图上统一显示在省份代表点，不代表具体地点。影响地不计入“各省事件数”统计。
            </p>
          </section>

          <section class="panel">
            <h2>事件时间线</h2>
            <p v-if="timeline.length === 0" class="muted">暂无时间线记录。</p>
            <ol v-else class="timeline">
              <li v-for="(t, i) in timeline" :key="i" :class="`t-${t.type}`">
                <div class="t-date">{{ formatDate(t.date) }}</div>
                <div class="t-body">
                  <span class="t-type">{{ TIMELINE_TYPE[t.type] }}</span>
                  <p>{{ t.description }}</p>
                  <div v-if="t.sources?.length" class="t-refs">
                    来源：
                    <a v-for="r in t.sources" :key="r" :href="event.sources[r]?.url" target="_blank" rel="noopener noreferrer nofollow">
                      [{{ r + 1 }}]
                    </a>
                  </div>
                </div>
              </li>
            </ol>
          </section>

          <section class="panel">
            <h2>处理结果与整改进展</h2>
            <dl class="kv">
              <dt>处理状态</dt>
              <dd>{{ HANDLING[event.handlingStatus] }}</dd>
              <dt>处理结果</dt>
              <dd>{{ event.handling?.result || '暂无公开信息' }}</dd>
              <dt>整改进展</dt>
              <dd>{{ event.handling?.rectification || '暂无公开信息' }}</dd>
            </dl>
          </section>

          <section class="panel" id="sources">
            <h2>信息来源</h2>
            <p class="notice">本站仅提供原始网页链接与简要信息，不转载新闻全文。原始链接失效时可使用存档链接。</p>
            <template v-for="(group, key) in grouped" :key="key">
              <div v-if="group.length" class="src-group">
                <h3>{{ key === 'official' ? '官方通报' : key === 'news' ? '新闻报道' : '其他资料' }}（{{ group.length }}）</h3>
                <ul class="sources">
                  <li v-for="s in group" :key="s.idx">
                    <span class="src-no">[{{ s.idx + 1 }}]</span>
                    <div>
                      <a :href="s.url" target="_blank" rel="noopener noreferrer nofollow">{{ s.title }}</a>
                      <div class="src-meta">
                        <span>{{ s.publisher }}</span>
                        <span v-if="s.publishedDate">发布于 {{ formatDate(s.publishedDate) }}</span>
                        <span v-if="s.accessedDate">访问于 {{ formatDate(s.accessedDate) }}</span>
                        <span class="muted">{{ hostOf(s) }}</span>
                        <a v-if="s.archiveUrl" :href="s.archiveUrl" target="_blank" rel="noopener noreferrer nofollow">存档</a>
                        <span class="chip">{{ SOURCE_TYPE[s.type] }}</span>
                        <span v-if="s.officialIssuer" class="chip relay" title="该报道转述了官方通报，官方原始链接待补充">转述官方通报：{{ s.officialIssuer }}</span>
                      </div>
                      <p v-if="s.note" class="muted src-note">{{ s.note }}</p>
                    </div>
                  </li>
                </ul>
              </div>
            </template>
          </section>
        </div>

        <aside class="side-col">
          <section class="panel">
            <h2>基本信息</h2>
            <dl class="kv">
              <dt>发生日期</dt>
              <dd>{{ formatDate(event.date) }}</dd>
              <dt>首次报道</dt>
              <dd>{{ formatDate(event.firstReportedDate) }}</dd>
              <dt>核实状态</dt>
              <dd>
                {{ VERIFICATION[event.verificationStatus].label }}
                <div class="muted small">{{ VERIFICATION[event.verificationStatus].desc }}</div>
              </dd>
              <dt>处理状态</dt>
              <dd>{{ HANDLING[event.handlingStatus] }}</dd>
              <dt>官方分级</dt>
              <dd>{{ SEVERITY[event.severity] }}</dd>
              <dt>来源数量</dt>
              <dd>官方 {{ grouped.official.length }} · 报道 {{ grouped.news.length }} · 其他 {{ grouped.other.length }}</dd>
            </dl>
          </section>

          <section class="panel">
            <h2>发生地点</h2>
            <p class="loc">{{ formatLocation(event.location) }}</p>
            <dl class="kv">
              <dt>位置精度</dt>
              <dd>{{ PRECISION[event.location.precision] }}</dd>
              <template v-if="event.location.longitude !== null && event.location.latitude !== null">
                <dt>坐标</dt>
                <dd>{{ event.location.longitude }}, {{ event.location.latitude }}（{{ event.location.coordinateSystem }}）</dd>
              </template>
            </dl>
            <p v-if="event.location.note" class="muted small">{{ event.location.note }}</p>
            <p v-if="event.location.precision === 'province' || event.location.precision === 'city'" class="notice">
              该事件只有{{ PRECISION[event.location.precision] }}位置信息，地图上显示在省份代表点，不代表具体发生地。
            </p>
          </section>

          <section class="panel">
            <h2>数据更新与纠错</h2>
            <p class="small">最后更新：{{ formatDate(event.lastUpdated) }}</p>
            <p class="small muted">所有修改均通过 GitHub 提交，保留完整历史记录。</p>
            <a class="btn small" :href="correctionLink(event.id, event.title)" target="_blank" rel="noopener">报告错误或补充信息</a>
          </section>

          <section v-if="event.relatedEvents?.length" class="panel">
            <h2>相关事件</h2>
            <ul class="related">
              <li v-for="r in event.relatedEvents" :key="r">
                <RouterLink :to="{ name: 'event', params: { id: r } }">{{ r }}</RouterLink>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </article>
  </div>
</template>

<style scoped>
.back {
  display: inline-block;
  margin-bottom: 12px;
  color: var(--text-2);
  text-decoration: none;
}
.demo-note {
  padding: 10px 14px;
  border-radius: 8px;
  background: #3a2a0f;
  border: 1px solid #6b4c16;
  color: #ffd79a;
  margin-bottom: 14px;
  font-size: 13px;
}
.head h1 {
  margin: 10px 0 4px;
  font-size: 24px;
}
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.id {
  margin: 0 0 18px;
  font-size: 12px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 16px;
  align-items: start;
}
.main-col,
.side-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
@media (max-width: 960px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.summary {
  line-height: 1.9;
  margin: 0 0 8px;
}
.kv {
  display: grid;
  grid-template-columns: 76px 1fr;
  gap: 8px 12px;
  margin: 0;
  font-size: 13px;
}
.kv dt {
  color: var(--muted);
}
.kv dd {
  margin: 0;
}
.small {
  font-size: 12px;
}
.loc {
  font-size: 15px;
  margin: 0 0 10px;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  position: relative;
}
.timeline li {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 12px;
  padding: 0 0 16px;
  position: relative;
}
.timeline li::before {
  content: '';
  position: absolute;
  left: 127px;
  top: 6px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--muted);
}
.timeline li::after {
  content: '';
  position: absolute;
  left: 131px;
  top: 18px;
  bottom: 0;
  width: 1px;
  background: var(--border);
}
.timeline li:last-child::after {
  display: none;
}
.timeline li.t-official_response::before,
.timeline li.t-penalty::before,
.timeline li.t-judicial::before {
  background: #4cc3a5;
}
.timeline li.t-exposure::before {
  background: var(--amber);
}
.timeline li.t-occurrence::before {
  background: var(--red);
}
.t-date {
  font-size: 12px;
  color: var(--text-2);
  text-align: right;
  padding-right: 14px;
  font-variant-numeric: tabular-nums;
}
.t-body {
  padding-left: 14px;
}
.t-type {
  font-size: 12px;
  color: var(--muted);
}
.t-body p {
  margin: 2px 0;
}
.t-refs {
  font-size: 12px;
  color: var(--muted);
}
.t-refs a {
  margin-right: 4px;
}
.src-group h3 {
  font-size: 13px;
  color: var(--text-2);
  margin: 14px 0 8px;
}
.sources {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sources li {
  display: flex;
  gap: 10px;
}
.src-no {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.src-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}
.nationwide {
  color: #ffd166;
  margin: 0 0 8px;
}
.impact-list {
  list-style: none;
  margin: 10px 0 6px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}
.impact-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.impact-list .rel {
  min-width: 84px;
  font-weight: 600;
}
.impact-list .refs {
  font-size: 12px;
  color: var(--muted);
}
.impact-list .refs a {
  margin-right: 4px;
}
.chip.relay {
  color: #4cc3a5;
  border-color: #2c5a4f;
}
.src-note {
  margin: 4px 0 0;
  font-size: 12px;
}
.related {
  margin: 0;
  padding-left: 18px;
}
@media (max-width: 600px) {
  .timeline li {
    grid-template-columns: 1fr;
    padding-left: 20px;
  }
  .timeline li::before {
    left: 0;
  }
  .timeline li::after {
    left: 4px;
  }
  .t-date {
    text-align: left;
    padding: 0;
  }
  .t-body {
    padding: 0;
  }
}
</style>
