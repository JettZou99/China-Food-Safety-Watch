# 贡献指南

感谢你愿意参与 China Food Safety Watch！本项目欢迎以下贡献：

- 提交食品安全事件线索（不需要编程知识）
- 核实、补充、纠正已有事件数据
- 改进网站代码、文档和设计

参与即表示你同意遵守 [行为准则](CODE_OF_CONDUCT.md)。提交数据前请先阅读 [数据规范](docs/DATA_GUIDELINES.md)。

## 方式一：通过 Issue 提交线索（推荐普通用户）

1. 打开仓库的 **Issues → New issue → 提交食品安全事件线索**。
2. 填写事件名称、发生日期、省份、城市、食品类别、描述和来源链接。
3. 提交后 Issue 会带上 `needs-verification` 标签。**Issue 只是待核验线索，不会自动成为正式事件。**
4. 维护者或其他贡献者核实来源后，会通过 Pull Request 把它整理为正式事件，并在 PR 中关联该 Issue。

发现已有数据有误，请使用 **数据纠错 / 补充信息** 模板。

## 方式二：通过 Pull Request 修改数据

### 准备

```bash
git clone https://github.com/<你的账号>/China-Food-Safety-Watch.git
cd China-Food-Safety-Watch
npm install
```

需要 Node.js 16.18 及以上版本（推荐 20）。

### 新增事件

```bash
npm run new:event -- 2008        # 在 public/data/events/2008.json 末尾追加模板，自动分配 ID
```

然后编辑该文件，按 [数据规范](docs/DATA_GUIDELINES.md) 填写所有字段。不知道的字段填 `null`，不要猜测。

一条完整的事件示例（结构示意，内容为占位）：

```json
{
  "id": "CFSW-2008-0001",
  "title": "事件名称",
  "date": "2008-09",
  "firstReportedDate": "2008-09-11",
  "location": {
    "province": "河北省",
    "city": "石家庄市",
    "district": null,
    "longitude": null,
    "latitude": null,
    "coordinateSystem": null,
    "precision": "city"
  },
  "category": "infant_food",
  "eventTypes": ["illegal_addition"],
  "severity": "unknown",
  "verificationStatus": "officially_confirmed",
  "handlingStatus": "judicial",
  "summary": "用自己的话写的简短摘要。",
  "handling": { "result": "以官方通报为准的处理结果", "rectification": null },
  "sources": [
    { "type": "official", "title": "通报标题", "publisher": "发布机关", "url": "https://...", "publishedDate": "2008-09-13", "accessedDate": "2026-01-01", "archiveUrl": null },
    { "type": "news", "title": "报道标题", "publisher": "媒体名称", "url": "https://...", "publishedDate": "2008-09-11", "accessedDate": "2026-01-01", "archiveUrl": null }
  ],
  "timeline": [
    { "date": "2008-09-11", "type": "exposure", "description": "媒体公开报道", "sources": [1] },
    { "date": "2008-09-13", "type": "official_response", "description": "官方发布通报", "sources": [0] }
  ],
  "lastUpdated": "2026-01-01"
}
```

### 本地校验

```bash
npm run build:index      # 根据事件文件重新生成 data-index.json
npm run validate:data    # 运行全部数据校验
npm run dev              # 本地预览 http://localhost:5173
```

### 提交 PR

- 一个 PR 尽量只处理一个或几个相关事件。
- 按 PR 模板说明：新增还是修改、事件 ID、发生时间、信息来源、是否重复、修改原因。
- 提交信息示例：`data: 新增 CFSW-2008-0001`、`data: 更新 CFSW-2011-0003 处理结果 (#42)`。

### 自动校验

每个 PR 都会运行 GitHub Actions（`.github/workflows/validate.yml`），检查：

1. JSON 格式是否合法
2. JSON Schema 是否通过
3. 事件 ID 是否重复、格式与年份是否正确
4. 日期格式与日历有效性，是否晚于今天
5. URL 格式是否合法
6. 经纬度是否在合理范围，是否符合位置精度规则
7. 食品类别、事件类型、省份是否属于预设枚举
8. 是否缺少必要的信息来源（“官方证实”需有官方来源）
9. `data-index.json` 是否与实际数据一致
10. 是否存在疑似重复事件

校验失败的 PR 不能合并。**校验通过只说明格式正确，维护者仍需人工核实每一条来源。**

## 代码贡献

- 技术栈：Vue 3 + TypeScript + Vite + ECharts，纯静态，无后端。
- 不引入后端服务、登录系统或收费 API。不引入大型 UI 组件库。
- **不要在组件中写死事件数据**，所有事件数据都通过 `src/data/loader.ts` 从 JSON 加载。
- 提交前运行 `npm run typecheck`、`npm test` 和 `npm run build`。

## 维护者

- 在 Settings → Branches 中为 `main` 开启分支保护，要求 `Validate / data-and-build` 检查通过、至少一名维护者审核后才能合并。
- 合并数据 PR 前按 [数据规范 §10](docs/DATA_GUIDELINES.md#10-维护者核验清单) 逐项核验。
- 不强制推送 `main`，不改写历史。
