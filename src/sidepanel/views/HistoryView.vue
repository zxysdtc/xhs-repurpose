<template>
  <div style="padding: 12px;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
      <span style="font-size: 13px; color: #666;">生成历史 ({{ list.length }})</span>
      <a-button v-if="list.length" size="small" danger @click="clearAll">清空</a-button>
    </div>

    <a-empty v-if="list.length === 0" description="暂无生成记录" :image-style="{ height: '48px' }" style="padding: 32px 0;" />

    <div
      v-for="item in list"
      :key="item.id || item.createdAt"
      style="margin-bottom: 8px; border: 1px solid #f0f0f0; border-radius: 8px; padding: 10px; cursor: pointer;"
      @click="openDetail(item)"
    >
      <div style="display: flex; align-items: flex-start; gap: 8px;">
        <div style="flex: 1; min-width: 0; font-size: 13px; font-weight: 500; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical;">
          {{ resultTitle(item) || '(无标题)' }}
        </div>
        <a-popconfirm title="确定删除这条记录？" ok-text="删除" cancel-text="取消" @confirm="removeItem(item)">
          <a-button size="small" type="text" danger style="flex-shrink: 0; padding: 0 4px; height: 20px;" @click.stop>🗑</a-button>
        </a-popconfirm>
      </div>
      <div style="font-size: 11px; color: #999; margin-top: 4px; display: flex; gap: 8px; flex-wrap: wrap;">
        <a-tag v-if="item.sourceInfo?.platform === 'bilibili'" color="blue" style="margin: 0;">B站</a-tag>
        <a-tag v-else-if="item.sourceInfo?.platform === 'zhihu'" color="cyan" style="margin: 0;">知乎</a-tag>
        <span v-if="item.promptName">📝 {{ item.promptName }}</span>
        <span>{{ formatTime(item.createdAt) }}</span>
      </div>
      <div style="font-size: 11px; color: #bbb; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
        来源：{{ item.sourceTitle || '手动输入' }}
      </div>
    </div>

    <!-- 详情弹窗 -->
    <a-modal v-model:open="showDetail" title="生成详情" :footer="null" :width="360" :destroy-on-close="true">
      <template v-if="current">
        <div style="font-size: 11px; color: #999; margin-bottom: 2px;">标题</div>
        <div style="font-size: 14px; font-weight: 600; margin-bottom: 10px;">{{ resultTitle(current) }}</div>

        <div style="font-size: 11px; color: #999; margin-bottom: 2px;">正文</div>
        <div style="font-size: 13px; line-height: 1.7; white-space: pre-wrap; margin-bottom: 10px; max-height: 240px; overflow-y: auto; background: #fafafa; border-radius: 6px; padding: 8px;">{{ resultBody(current) }}</div>

        <div v-if="resultTags(current).length" style="margin-bottom: 12px;">
          <div style="font-size: 11px; color: #999; margin-bottom: 4px;">话题标签</div>
          <a-tag v-for="t in resultTags(current)" :key="t" color="red">#{{ t }}</a-tag>
        </div>

        <a-collapse v-if="current.sourceContent" ghost style="margin-bottom: 12px;">
          <a-collapse-panel key="src" header="查看原始内容">
            <div style="font-size: 12px; color: #666; line-height: 1.6; white-space: pre-wrap; max-height: 160px; overflow-y: auto;">{{ current.sourceContent }}</div>
          </a-collapse-panel>
        </a-collapse>

        <div style="display: flex; gap: 8px;">
          <a-button size="small" @click="copyItem(current)">复制</a-button>
          <a-button size="small" danger @click="removeItem(current)">删除</a-button>
          <a-button size="small" type="primary" style="flex: 1; background: #ff2442; border-color: #ff2442;" @click="regenerate(current)">
            🔄 重新生成
          </a-button>
        </div>
      </template>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { storage } from '../../shared/storage.js'

const router = useRouter()
const list = ref([])
const showDetail = ref(false)
const current = ref(null)

onMounted(load)

async function load() {
  list.value = await storage.get('generated')
}

// 兼容旧数据：result 可能是字符串或 {title, body, tags}
function resultTitle(item) {
  if (item.result && typeof item.result === 'object') return item.result.title || ''
  // 旧版纯文本：取首行
  return (item.result || '').split('\n')[0] || ''
}
function resultBody(item) {
  if (item.result && typeof item.result === 'object') return item.result.body || ''
  return item.result || ''
}
function resultTags(item) {
  if (item.result && typeof item.result === 'object') return item.result.tags || []
  return []
}

function openDetail(item) {
  current.value = item
  showDetail.value = true
}

async function copyItem(item) {
  const tags = resultTags(item).map(t => `#${t}`).join(' ')
  const text = `${resultTitle(item)}\n\n${resultBody(item)}${tags ? '\n\n' + tags : ''}`
  try {
    await navigator.clipboard.writeText(text)
    message.success('已复制')
  } catch {
    message.error('复制失败')
  }
}

async function removeItem(item) {
  list.value = await storage.update('generated', arr =>
    arr.filter(x => (x.id || x.createdAt) !== (item.id || item.createdAt))
  )
  showDetail.value = false
  message.success('已删除')
}

async function clearAll() {
  await storage.set('generated', [])
  list.value = []
  message.success('已清空')
}

function regenerate(item) {
  if (!item.sourceContent) {
    message.warning('该记录缺少原始内容，无法重新生成（旧记录不支持）')
    return
  }
  showDetail.value = false
  router.push({
    path: '/generate',
    query: {
      history: JSON.stringify({
        id: item.id || '',
        sourceContent: item.sourceContent,
        sourceInfo: item.sourceInfo || {},
        promptId: item.promptId,
        result: item.result && typeof item.result === 'object' ? item.result : null,
      })
    }
  })
}

function formatTime(ts) {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>
