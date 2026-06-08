<template>
  <div style="padding: 16px;">
    <div style="margin-bottom: 16px; font-size: 13px; color: #666;">
      📊 数据概览
    </div>

    <a-row :gutter="[8, 8]">
      <a-col :span="12">
        <a-card size="small" style="text-align: center;">
          <div style="font-size: 11px; color: #999; margin-bottom: 4px;">账号数</div>
          <div style="font-size: 24px; font-weight: bold; color: #ff2442;">{{ stats.accounts }}</div>
        </a-card>
      </a-col>
      <a-col :span="12">
        <a-card size="small" style="text-align: center;">
          <div style="font-size: 11px; color: #999; margin-bottom: 4px;">已生成</div>
          <div style="font-size: 24px; font-weight: bold; color: #ff2442;">{{ stats.generated }}</div>
        </a-card>
      </a-col>
    </a-row>

    <!-- 当前页面检测 -->
    <div v-if="currentPage" style="margin-top: 16px; padding: 12px; background: #fff7f8; border: 1px solid #ffcdd2; border-radius: 8px;">
      <div style="font-size: 12px; color: #ff2442; font-weight: 500; margin-bottom: 8px;">
        🎯 检测到当前页面
      </div>
      <div style="font-size: 12px; color: #333; margin-bottom: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
        {{ currentPage.title }}
      </div>
      <a-button type="primary" size="small" block @click="goGenerate" :loading="extracting">
        提取内容并生成
      </a-button>
    </div>

    <!-- 最近生成 -->
    <div style="margin-top: 16px;">
      <div style="font-size: 13px; color: #666; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
        <span>最近生成</span>
        <a v-if="recentGenerated.length" style="font-size: 12px; color: #ff2442;" @click="router.push('/history')">查看全部 ›</a>
      </div>
      <div v-if="recentGenerated.length === 0" style="text-align: center; color: #999; font-size: 12px; padding: 16px;">
        暂无生成记录
      </div>
      <a-list
        v-else
        size="small"
        :data-source="recentGenerated"
      >
        <template #renderItem="{ item }">
          <a-list-item style="padding: 8px 0; cursor: pointer;" @click="router.push('/history')">
            <div style="font-size: 12px;">
              <div style="color: #333; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ item.sourceTitle }}</div>
              <div style="color: #999; margin-top: 2px;">{{ formatTime(item.createdAt) }}</div>
            </div>
          </a-list-item>
        </template>
      </a-list>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storage } from '../../shared/storage.js'
import { useContentsStore } from '../stores/contents.js'

const router = useRouter()
const contentsStore = useContentsStore()

const stats = ref({ accounts: 0, generated: 0 })
const currentPage = ref(null)
const recentGenerated = ref([])
const extracting = ref(false)

onMounted(async () => {
  const data = await storage.getAll()
  stats.value = {
    accounts: data.accounts?.length ?? 0,
    generated: data.generated?.length ?? 0,
  }
  recentGenerated.value = (data.generated ?? []).slice(0, 5)
  currentPage.value = await contentsStore.getCurrentPageContent()
})

async function goGenerate() {
  extracting.value = true
  try {
    const info = await contentsStore.getCurrentPageContent()
    if (info) {
      router.push({ path: '/generate', query: { prefill: JSON.stringify(info) } })
    }
  } finally {
    extracting.value = false
  }
}

function formatTime(ts) {
  const d = new Date(ts)
  return `${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`
}
</script>
