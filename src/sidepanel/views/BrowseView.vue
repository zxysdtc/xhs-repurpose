<template>
  <div style="display: flex; height: 100%; overflow: hidden;">
    <!-- 左侧账号列表 -->
    <div style="width: 64px; border-right: 1px solid #f0f0f0; overflow-y: auto; padding: 8px 4px; flex-shrink: 0;">
      <div
        v-for="account in accountsStore.accounts"
        :key="`${account.platform}-${account.uid}`"
        @click="selectAccount(account)"
        :style="{
          cursor: 'pointer',
          padding: '4px',
          borderRadius: '8px',
          marginBottom: '8px',
          background: selectedAccount?.uid === account.uid ? '#fff0f2' : 'transparent',
          textAlign: 'center',
        }"
      >
        <a-avatar :src="account.avatar" :size="40" />
        <div style="font-size: 10px; color: #666; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          {{ account.name }}
        </div>
      </div>
      <div v-if="accountsStore.accounts.length === 0" style="text-align: center; font-size: 11px; color: #ccc; padding: 8px 0;">
        无账号
      </div>
    </div>

    <!-- 右侧内容列表 -->
    <div style="flex: 1; overflow-y: auto; padding: 8px;">
      <!-- 当前页面快捷提取 -->
      <div v-if="currentPage" style="margin-bottom: 8px; padding: 10px; background: #fff7f8; border: 1px solid #ffcdd2; border-radius: 8px;">
        <div style="font-size: 11px; color: #ff2442; margin-bottom: 6px;">🎯 当前页面</div>
        <div style="font-size: 12px; color: #333; margin-bottom: 6px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">{{ currentPage.title }}</div>
        <a-button type="primary" size="small" block @click="generateFromCurrentPage">立即生成</a-button>
      </div>

      <div v-if="!selectedAccount" style="text-align: center; padding: 32px 0; color: #999; font-size: 13px;">
        请在左侧选择账号
      </div>

      <template v-else>
        <div style="font-size: 12px; color: #999; margin-bottom: 8px; display: flex; justify-content: space-between;">
          <span>{{ selectedAccount.name }} 的内容</span>
          <a-button size="small" :loading="contentsStore.loading" @click="loadContents(true)">刷新</a-button>
        </div>

        <!-- 错误提示 -->
        <a-alert v-if="loadError" :message="loadError" type="error" show-icon closable style="margin-bottom: 8px; font-size: 12px;" @close="loadError = ''" />

        <a-spin :spinning="contentsStore.loading">
          <!-- 空状态 -->
          <a-empty
            v-if="!contentsStore.loading && contentList.length === 0 && !loadError"
            description="暂无内容，点击刷新重试"
            :image-style="{ height: '48px' }"
            style="padding: 24px 0;"
          />

          <!-- B站视频卡片 -->
          <template v-if="selectedAccount.platform === 'bilibili'">
            <div
              v-for="item in contentList"
              :key="item.id"
              style="margin-bottom: 8px; border: 1px solid #f0f0f0; border-radius: 8px; overflow: hidden; cursor: pointer;"
              @click="selectContent(item)"
            >
              <img :src="item.thumbnail" style="width: 100%; height: 90px; object-fit: cover;" />
              <div style="padding: 8px;">
                <div style="font-size: 12px; font-weight: 500; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">{{ item.title }}</div>
                <div style="font-size: 11px; color: #999; margin-top: 4px; display: flex; gap: 8px;">
                  <span>▶ {{ formatNum(item.views) }}</span>
                  <span>⏱ {{ item.duration }}</span>
                </div>
              </div>
            </div>
          </template>

          <!-- 知乎回答卡片 -->
          <template v-else>
            <div
              v-for="item in contentList"
              :key="item.id"
              style="margin-bottom: 8px; border: 1px solid #f0f0f0; border-radius: 8px; padding: 10px; cursor: pointer;"
              @click="selectContent(item)"
            >
              <div style="font-size: 12px; font-weight: 500; margin-bottom: 4px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">{{ item.title }}</div>
              <div style="font-size: 11px; color: #666; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">{{ item.excerpt }}</div>
              <div style="font-size: 11px; color: #999; margin-top: 6px;">👍 {{ formatNum(item.voteup) }}</div>
            </div>
          </template>

          <!-- 加载更多 -->
          <div v-if="hasMore" style="text-align: center; padding: 8px;">
            <a-button size="small" :loading="loadingMore" @click="loadMore">加载更多</a-button>
          </div>
        </a-spin>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { message } from 'ant-design-vue'
import { useAccountsStore } from '../stores/accounts.js'
import { useContentsStore } from '../stores/contents.js'

const router = useRouter()
const route = useRoute()
const accountsStore = useAccountsStore()
const contentsStore = useContentsStore()

const selectedAccount = ref(null)
const contentList = ref([])
const currentPage = ref(null)
const currentPageNum = ref(1)
const hasMore = ref(false)
const loadingMore = ref(false)
const loadError = ref('')

onMounted(async () => {
  await accountsStore.load()
  currentPage.value = await contentsStore.getCurrentPageContent()

  // 如果有路由参数，自动选中账号
  if (route.query.uid) {
    const acc = accountsStore.accounts.find(
      a => a.uid === route.query.uid && a.platform === route.query.platform
    )
    if (acc) await selectAccount(acc)
  }
})

async function selectAccount(account) {
  selectedAccount.value = account
  contentList.value = []
  currentPageNum.value = 1
  loadError.value = ''
  await loadContents()
}

async function loadContents(reset = false) {
  if (!selectedAccount.value) return
  if (reset) { contentList.value = []; currentPageNum.value = 1; loadError.value = '' }

  try {
    const result = await contentsStore.fetchAccountContents(selectedAccount.value, currentPageNum.value)
    contentList.value = [...contentList.value, ...(result.list ?? [])]
    const total = result.total ?? 0
    hasMore.value = contentList.value.length < total
  } catch (e) {
    loadError.value = `加载失败：${e.message}`
    message.error(`加载${selectedAccount.value.platform === 'bilibili' ? '视频' : '回答'}列表失败：${e.message}`)
  }
}

async function loadMore() {
  loadingMore.value = true
  currentPageNum.value++
  await loadContents()
  loadingMore.value = false
}

function selectContent(item) {
  router.push({ path: '/generate', query: { prefill: JSON.stringify(item) } })
}

function generateFromCurrentPage() {
  if (currentPage.value) {
    router.push({ path: '/generate', query: { prefill: JSON.stringify(currentPage.value) } })
  }
}

function formatNum(n) {
  if (!n) return '0'
  if (n >= 10000) return (n / 10000).toFixed(1) + 'w'
  return n
}
</script>
