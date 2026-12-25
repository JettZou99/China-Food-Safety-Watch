<script setup lang="ts">
import { LINKS, SITE } from '@/config'
import { VERIFICATION } from '@/data/labels'
</script>

<template>
  <div class="page container about">
    <h1 class="page-title">关于与社区共建</h1>
    <p class="page-desc">China Food Safety Watch（中国食品安全事件地图）是一个零后端、数据公开、由社区共同维护的公益开源项目。</p>

    <section class="cta panel">
      <div>
        <h2>贡献食品安全事件</h2>
        <p>
          你知道某个有公开报道的食品安全事件尚未收录？填写 GitHub Issue 表单即可提交线索，不需要编程知识。提交的线索会先标记为“待核验”，维护者核对来源后才会收录为正式事件。
        </p>
      </div>
      <div class="cta-actions">
        <a class="btn primary" :href="LINKS.submitEvent" target="_blank" rel="noopener">＋ 提交事件线索</a>
        <a class="btn" :href="LINKS.correction" target="_blank" rel="noopener">数据纠错</a>
      </div>
    </section>

    <div class="grid-2 block">
      <section class="panel">
        <h2>项目介绍与建设目的</h2>
        <p>
          食品安全事件的信息往往分散在不同时期的新闻报道和各级部门的通报中，事件后续的调查结论、处罚结果和整改进展更难追溯。本项目尝试：
        </p>
        <ul>
          <li>把同一事件的新闻报道、官方通报、处理结果和整改进展归档在一起；</li>
          <li>以地图和统计图表呈现事件的时间与地域分布；</li>
          <li>公开全部数据与修改历史，接受公众监督与纠错；</li>
          <li>促进公众知情，支持新闻、研究与公共讨论。</li>
        </ul>
        <p class="muted">本项目不提供法律意见、产品质量结论或消费建议，也不针对任何企业或个人。</p>
      </section>

      <section class="panel">
        <h2>数据来源</h2>
        <ul>
          <li><b>官方通报</b>：各级市场监管、卫生健康、公安、法院、检察院等机关的公开通报与文书（优先采用）。</li>
          <li><b>新闻报道</b>：具备新闻资质的媒体公开报道。</li>
          <li><b>其他公开资料</b>：抽检公告、学术文献等可公开核验的资料。</li>
        </ul>
        <p>每条事件只收录元数据、自行撰写的简短摘要和原始链接，<b>不复制新闻全文</b>。</p>
        <p>
          地图底图来自阿里云 DataV.GeoAtlas 省级行政区划数据。数据来源、许可与坐标系说明见
          <a :href="LINKS.dataSources" target="_blank" rel="noopener">DATA_SOURCES.md</a>。
        </p>
      </section>

      <section class="panel">
        <h2>数据可信度说明</h2>
        <p>每条事件都标注核实状态：</p>
        <dl class="kv">
          <template v-for="v in VERIFICATION" :key="v.label">
            <dt>{{ v.label }}</dt>
            <dd>{{ v.desc }}</dd>
          </template>
        </dl>
        <ul>
          <li>每条正式事件至少有一个可核验的公开来源。</li>
          <li>Issue 提交的线索不会自动成为正式事件。</li>
          <li>自动校验只检查数据格式与一致性，不能替代人工核实。</li>
          <li>本站收录的事件数量不代表全国实际情况，也不代表各地食品安全水平。</li>
          <li>页面中的 <span class="demo-tag">DEMO</span> 数据为虚构示例，单独存放，不计入正式统计。</li>
        </ul>
      </section>

      <section class="panel">
        <h2>数据纠错渠道</h2>
        <p>发现事实错误、链接失效、地点不准确、重复事件，或认为某条记录侵害了合法权益：</p>
        <ul>
          <li>在事件详情页点击“报告错误或补充信息”；</li>
          <li>或直接 <a :href="LINKS.correction" target="_blank" rel="noopener">提交纠错 Issue</a>；</li>
          <li>涉及个人隐私等敏感问题，请按 <a :href="LINKS.security" target="_blank" rel="noopener">SECURITY.md</a> 中的方式私下联系维护者。</li>
        </ul>
        <p>所有数据修改都通过 Git 提交完成，任何人都可以查看完整的修改历史。</p>
      </section>

      <section class="panel">
        <h2>通过 Pull Request 贡献数据</h2>
        <ol>
          <li>Fork 仓库，在 <code>public/data/events/&lt;年份&gt;.json</code> 中新增或修改事件；</li>
          <li>运行 <code>npm run build:index</code> 更新索引，<code>npm run validate:data</code> 本地校验；</li>
          <li>提交 Pull Request，按模板说明事件 ID、来源、是否重复及修改原因；</li>
          <li>GitHub Actions 自动校验通过后，由维护者人工核实来源再合并。</li>
        </ol>
        <div class="row">
          <a class="btn small" :href="LINKS.guidelines" target="_blank" rel="noopener">数据规范</a>
          <a class="btn small" :href="LINKS.contributing" target="_blank" rel="noopener">贡献指南</a>
          <a class="btn small" :href="LINKS.pulls" target="_blank" rel="noopener">Pull Requests</a>
        </div>
      </section>

      <section class="panel">
        <h2>开源与许可</h2>
        <ul>
          <li>源代码：Apache License 2.0。</li>
          <li>事件结构化数据：CC BY 4.0（见 DATA_SOURCES.md）。</li>
          <li>新闻报道与官方文件：版权归原作者 / 发布机关所有，本站仅提供链接。</li>
          <li>地图底图：适用其提供方的使用条款，不适用本项目的许可证。</li>
        </ul>
        <div class="row">
          <a class="btn small" :href="SITE.repoUrl" target="_blank" rel="noopener">GitHub 仓库</a>
          <a class="btn small" :href="LINKS.issues" target="_blank" rel="noopener">Issues</a>
          <a class="btn small" :href="LINKS.dataDir" target="_blank" rel="noopener">原始数据</a>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.about p,
.about li {
  color: var(--text-2);
  line-height: 1.8;
}
.about ul,
.about ol {
  padding-left: 20px;
}
.cta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  border-color: #5a2a2d;
  background: linear-gradient(90deg, #2a1a1c, var(--panel));
}
.cta p {
  margin: 0;
  max-width: 760px;
}
.cta-actions {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}
@media (max-width: 760px) {
  .cta {
    flex-direction: column;
    align-items: flex-start;
  }
}
.block {
  margin-top: 16px;
}
.kv {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: 6px 12px;
  margin: 0 0 8px;
  font-size: 13px;
}
.kv dt {
  color: var(--text);
}
.kv dd {
  margin: 0;
  color: var(--text-2);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
code {
  background: var(--panel-2);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 12px;
}
</style>
