import { createRouter, createWebHashHistory } from 'vue-router'

// 使用 hash 路由：GitHub Pages 无服务端重写，hash 路由在刷新、直链访问时不会 404。
// 所有页面均为懒加载。
export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior(to, _from, saved) {
    if (saved) return saved
    if (to.hash) return { el: to.hash }
    return { top: 0 }
  },
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue'), meta: { title: '首页' } },
    { path: '/events', name: 'events', component: () => import('./views/EventsView.vue'), meta: { title: '事件列表' } },
    {
      path: '/events/:id',
      name: 'event',
      component: () => import('./views/EventDetailView.vue'),
      props: true,
      meta: { title: '事件详情' },
    },
    { path: '/stats', name: 'stats', component: () => import('./views/StatsView.vue'), meta: { title: '数据统计' } },
    { path: '/about', name: 'about', component: () => import('./views/AboutView.vue'), meta: { title: '关于与共建' } },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue'), meta: { title: '页面不存在' } },
  ],
})

router.afterEach((to) => {
  const t = to.meta.title as string | undefined
  document.title = `${t ? `${t} · ` : ''}China Food Safety Watch 中国食品安全事件地图`
})
