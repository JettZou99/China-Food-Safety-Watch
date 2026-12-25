// 站点配置。本项目不使用任何密钥；以下均为可公开信息。
const repo = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() || 'JettZou99/China-Food-Safety-Watch'

export const SITE = {
  name: 'China Food Safety Watch',
  nameZh: '中国食品安全事件地图',
  repo,
  repoUrl: `https://github.com/${repo}`,
  /** 构建时间（用于页脚显示，与数据更新时间区分） */
  buildTime: import.meta.env.VITE_BUILD_TIME as string | undefined,
}

export const LINKS = {
  submitEvent: `${SITE.repoUrl}/issues/new?template=submit-event.yml`,
  correction: `${SITE.repoUrl}/issues/new?template=correct-event.yml`,
  issues: `${SITE.repoUrl}/issues`,
  pulls: `${SITE.repoUrl}/pulls`,
  newPr: `${SITE.repoUrl}/compare`,
  dataDir: `${SITE.repoUrl}/tree/main/public/data`,
  guidelines: `${SITE.repoUrl}/blob/main/docs/DATA_GUIDELINES.md`,
  dataSources: `${SITE.repoUrl}/blob/main/docs/DATA_SOURCES.md`,
  contributing: `${SITE.repoUrl}/blob/main/CONTRIBUTING.md`,
  security: `${SITE.repoUrl}/blob/main/SECURITY.md`,
}

export function correctionLink(eventId: string, title: string): string {
  const q = new URLSearchParams({ template: 'correct-event.yml', title: `[纠错] ${eventId} ${title}`, 'event-id': eventId })
  return `${SITE.repoUrl}/issues/new?${q.toString()}`
}
