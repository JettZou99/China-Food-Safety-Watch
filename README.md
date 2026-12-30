# China Food Safety Watch · 中国食品安全事件地图

[![Deploy to GitHub Pages](https://github.com/JettZou99/China-Food-Safety-Watch/actions/workflows/deploy.yml/badge.svg)](https://github.com/JettZou99/China-Food-Safety-Watch/actions/workflows/deploy.yml)

**🌐 在线访问：<https://jettzou99.github.io/China-Food-Safety-Watch/>**

以地图方式记录中国 2000 年以来公开报道的食品安全事件，把每个事件的发生经过、媒体报道、官方调查、行政处理和整改进展归档在一起，促进公众知情和食品安全监督。

- **零后端**：纯静态网站，部署在 GitHub Pages，不需要服务器、数据库或登录。
- **数据与代码分离**：所有事件数据存放在 `public/data/` 下按年份拆分的 JSON 文件中，前端代码中没有任何事件数据。
- **GitHub 驱动、社区共建**：普通用户通过 Issue 表单提交线索；数据贡献者通过 Pull Request 修改 JSON；GitHub Actions 自动校验。
- **可核验**：每条事件标注核实状态，附原始报道与官方通报链接，不复制新闻全文，不编造信息。
- **影响范围可视化**：记录事发地以外的产品流向地、原料来源地等影响地区，在地图上以飞线展示。

> **AI 生成声明：本项目的全部代码均由 AI Agents 编写**，包括前端、数据校验脚本、JSON Schema、GitHub Actions 工作流和项目文档。现有事件数据也由 AI Agent 检索公开报道、逐条打开来源核对后整理录入。AI 整理的内容仍可能有错漏，引用前请以原始来源为准；发现问题欢迎[提交纠错](https://github.com/JettZou99/China-Food-Safety-Watch/issues/new?template=correct-event.yml)。

## 当前数据

- 正式数据收录 **49 条** 2004–2026 年事件，其中 22 条记录了事发地以外的影响地区，2 条标记为影响全国。
- 部分“官方证实”事件目前引用的是权威媒体对官方通报的转述（来源中注明 `officialIssuer`），CI 会给出警告。欢迎补充官方原始链接。
- 收录范围为有可核验公开来源、影响较大的事件，不是全部食品安全违法案件（每年各地查处的案件数以万计）。2000–2003、2016、2018 年收录较少或暂无，欢迎补充。
- 页面右上角可切换到 **DEMO 示例数据**（或访问 `?dataset=demo`）查看功能演示。DEMO 数据为虚构内容，单独存放于 `public/data/demo/`，不会混入正式统计。

## 功能

| 页面 | 功能 |
| --- | --- |
| 首页地图 | 省级地图、事件标记与聚合、缩放、点击省份筛选、点击标记打开事件列表抽屉、地图与右侧列表联动、年份 / 类别筛选；悬停列表中的事件时显示其影响范围飞线，选中省份时显示与该省相关的流入、流出飞线及“外省事件涉及本省”列表；累计事件数、涉及省份数、年度趋势、类别分布、最新事件、数据更新时间 |
| 事件列表 | 年份 / 省份 / 城市 / 食品类别 / 事件类型 / 核实状态 / 处理进展筛选，关键词搜索、排序、分页，筛选条件同步到 URL |
| 事件详情 | 基本信息、摘要、发生地点与位置精度、影响范围小地图与影响地列表、时间线、处理结果与整改进展、官方通报与新闻报道列表（原始链接 + 存档链接，标注“转述官方通报”）、纠错入口 |
| 数据统计 | 年度 / 月度趋势、各省排名、食品类别、事件类型、处理状态、核实状态分布，全国热力地图，交叉筛选联动，统计口径说明 |
| 关于与共建 | 项目介绍、数据来源、可信度说明、纠错渠道、贡献指南、Issue / PR 入口 |

## 快速开始

需要 [Node.js](https://nodejs.org/) 16.18 及以上（推荐 20 LTS）。不需要启动任何后端服务。

```bash
npm install
npm run dev          # 开发服务器 http://localhost:5173
```

其他命令：

```bash
npm run validate:data   # 数据校验（与 CI 相同）
npm run build:index     # 根据事件文件重新生成 data-index.json
npm run new:event -- 2008  # 在 2008.json 中追加新事件模板
npm test                # 校验器自测
npm run typecheck       # TypeScript 类型检查
npm run build           # 数据校验 + 类型检查 + 生产构建，输出到 dist/
npm run preview         # 预览生产构建 http://localhost:4173
```

可选环境变量（见 `.env.example`，均非机密）：

- `VITE_GITHUB_REPO`：`owner/repo`，用于生成 Issue / PR 链接。GitHub Actions 部署时自动注入。
- `BASE_PATH`：构建 base 路径，默认 `./`。

## 目录结构

```
.
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── submit-event.yml      # 事件线索提交表单
│   │   ├── correct-event.yml     # 数据纠错表单
│   │   └── config.yml
│   ├── pull_request_template.md  # PR 模板
│   └── workflows/
│       ├── validate.yml          # PR 自动校验
│       └── deploy.yml            # main 分支自动部署 GitHub Pages
├── docs/
│   ├── DATA_GUIDELINES.md        # 数据规范
│   └── DATA_SOURCES.md           # 数据来源与许可
├── public/
│   ├── data/
│   │   ├── events/2000.json … 2026.json   # 正式事件（按发生年份）
│   │   ├── categories.json       # 食品类别、事件类型枚举
│   │   ├── regions.json          # 省级行政区枚举
│   │   ├── data-index.json       # 索引（自动生成）
│   │   └── demo/                 # DEMO 示例数据（虚构，独立存放）
│   └── geo/china.json            # 省级底图 GeoJSON
├── schemas/                      # JSON Schema（事件 / 年份文件 / 索引）
├── scripts/
│   ├── validator.mjs             # 校验逻辑
│   ├── validate-data.mjs         # 校验 CLI（CI 使用）
│   ├── build-index.mjs           # 生成索引
│   ├── new-event.mjs             # 新事件模板
│   └── test-validator.mjs        # 校验器自测
└── src/
    ├── types/event.ts            # 类型定义（与 Schema 一致）
    ├── data/                     # 数据加载（按年份按需加载 + 缓存）、筛选、统计
    ├── charts/                   # ECharts 按需引入、底图注册、标记聚合、影响范围飞线
    ├── components/               # 地图、图表、事件卡片、抽屉等
    └── views/                    # 首页、列表、详情、统计、关于
```

## 数据架构

- 事件按**发生年份**拆分为 `events/<年份>.json`；`data-index.json` 记录每个年份的文件路径、事件数、最后更新时间，以及各省、各类别计数。
- 前端先读索引，再按需加载所选年份；事件数为 0 的年份不发请求；所有请求按 URL 缓存。首页总览（累计事件、涉及省份、年度趋势、类别分布）直接由索引计算，不需要加载全部事件文件。
- 事件详情通过 ID 中的年份只加载一个文件。
- 一个事件可关联多篇新闻报道和多份官方通报（`sources[].type` 区分）。
- 只有省 / 市级位置的事件不填坐标，地图上以“区域代表点”样式显示在所属省份的代表点，与具体地点区分。
- 结构定义见 `schemas/`，字段说明见 [docs/DATA_GUIDELINES.md](docs/DATA_GUIDELINES.md)。

### 核实状态

| 状态 | 含义 |
| --- | --- |
| 官方证实 | 有政府、监管或司法机关的公开通报认定事实 |
| 官方已介入 | 官方已调查或采取措施（调查组、查封、约谈、刑事强制措施等），但尚未公布事实认定结论 |
| 媒体报道 | 有可靠媒体报道，尚未见官方介入或通报 |
| 存在争议 | 各方说法不一，或关键事实存疑 |
| 已辟谣 | 官方或权威机构已澄清为不实信息 |

CI 会检查核实状态与时间线是否一致：“媒体报道”的时间线不能含官方环节，“官方已介入”必须至少含一个官方环节。

### 影响地区与飞线

- 事件可选字段 `impactAreas` 记录事发地以外的影响地区，分三种关系：**产品流向地**（事发地 → 该地）、**原料来源地**（该地 → 事发地）、**其他涉及地区**（受害者、召回下架、查处或关联涉事企业所在地）。`nationwide: true` 表示来源明确写明影响全国。
- 每个影响地必须引用支持它的来源；只记录来源中明确写到的地区，来源只写到省就只填省。
- 首页默认不画飞线，只在聚焦某个事件或省份时显示，避免地图杂乱。影响地统一画在省份代表点，同省不同市只高亮、不画线。
- 影响地**不计入**“各省事件数”统计。

## 参与贡献

- **提交事件线索**：Issues → New issue → “提交食品安全事件线索”。线索需经维护者核实后才会收录。
- **修改数据**：编辑 `public/data/events/<年份>.json` 后提交 PR，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。
- **纠错**：事件详情页点击“报告错误或补充信息”，或使用“数据纠错”Issue 模板。

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库（例如 `China-Food-Safety-Watch`），推送代码到 `main` 分支。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送到 `main` 后，`deploy.yml` 会自动执行：安装依赖 → 数据校验 → 类型检查 → 构建 → 部署 `dist/`。
4. 访问 `https://<owner>.github.io/<repo>/`。
5. （推荐）**Settings → Branches** 为 `main` 添加保护规则：要求 `Validate / data-and-build` 状态检查通过、要求 PR 审核。这样校验失败的 PR 无法合并。
6. （可选）**自定义域名**：在 Settings → Pages → Custom domain 填写域名，并在 DNS 中添加 CNAME 记录指向 `<owner>.github.io`。构建时 base 路径会根据 `actions/configure-pages` 的输出自动适配，无需修改代码。

网站使用 hash 路由（`#/events/...`），在 GitHub Pages 上刷新或直接访问任何页面都不会 404。

## 许可

| 内容 | 许可 |
| --- | --- |
| 源代码 | [Apache License 2.0](LICENSE) |
| 事件结构化数据（摘要、分类、时间线等） | CC BY 4.0 |
| 新闻报道、官方文件 | 版权归原作者 / 发布机关，本项目仅提供链接 |
| 地图底图 | 适用提供方（阿里云 DataV.GeoAtlas）的条款 |

详见 [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md)。

## 关于 AI 生成

本项目的**全部代码均由 AI Agents 编写**，人类维护者负责提出需求、确认方案和发布。具体包括：

- 前端应用（Vue 3 + TypeScript + ECharts）、数据加载、筛选、统计与地图飞线；
- 数据校验器、索引生成脚本、校验器自测与 JSON Schema；
- GitHub Issue / PR 模板与 GitHub Actions 工作流；
- README、贡献指南、数据规范等全部文档。

现有事件数据同样由 AI Agent 整理：检索公开报道，逐条打开来源网页核对后，用自己的话撰写摘要并录入。自动化校验和 AI 核对都不能替代人工核实，欢迎任何人复核来源、补充官方原始链接或提交纠错。

## 免责声明

本项目整理的是公开报道的信息，不构成法律意见、产品质量结论或消费建议。收录数量不代表全国食品安全事件的实际数量，也不代表各地食品安全水平。事件数据由 AI 整理，可能存在错漏，请以原始来源为准。如发现错误，欢迎纠错。

另见：[行为准则](CODE_OF_CONDUCT.md) · [安全政策](SECURITY.md)
