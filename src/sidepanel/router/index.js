import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/dashboard' },
  { path: '/dashboard', component: () => import('../views/DashboardView.vue'), meta: { title: '首页' } },
  { path: '/accounts', component: () => import('../views/AccountsView.vue'), meta: { title: '账号管理' } },
  { path: '/browse', component: () => import('../views/BrowseView.vue'), meta: { title: '内容浏览' } },
  { path: '/generate', component: () => import('../views/GenerateView.vue'), meta: { title: '生成内容' } },
  { path: '/prompts', component: () => import('../views/PromptsView.vue'), meta: { title: '提示词' } },
  { path: '/history', component: () => import('../views/HistoryView.vue'), meta: { title: '历史' } },
  { path: '/settings', component: () => import('../views/SettingsView.vue'), meta: { title: '设置' } },
]

export default createRouter({
  history: createWebHashHistory(),
  routes,
})
