<template>
  <div style="padding: 12px; height: 100%; display: flex; flex-direction: column; overflow: hidden;">
    <!-- 步骤1：原始内容 -->
    <div style="margin-bottom: 12px; flex-shrink: 0;">
      <div style="font-size: 12px; color: #666; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
        <span>📝 原始内容</span>
        <div style="display: flex; gap: 4px;">
          <a-tag v-if="sourceInfo.platform === 'bilibili'" color="blue">B站</a-tag>
          <a-tag v-else-if="sourceInfo.platform === 'zhihu'" color="cyan">知乎</a-tag>
          <a-button v-if="sourceInfo.bvid" size="small" :loading="extracting" @click="extractSubtitles()">
            {{ extracting ? '提取中…' : (sourceContent ? '🔄 重新提取字幕' : '提取字幕') }}
          </a-button>
        </div>
      </div>
      <a-textarea
        v-model:value="sourceContent"
        :rows="5"
        placeholder="粘贴内容、提取字幕或从内容浏览页跳转过来..."
        style="font-size: 12px; resize: none;"
      />
      <!-- 字幕提取错误：持久显示，可手动关闭 -->
      <a-alert
        v-if="subtitleError"
        :message="subtitleError"
        type="error"
        show-icon
        closable
        style="margin-top: 6px; font-size: 12px;"
        @close="subtitleError = ''"
      />
      <div v-if="sourceInfo.title" style="font-size: 11px; color: #999; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
        来源：<a
          v-if="sourceUrl"
          :title="`打开原${sourceInfo.platform === 'zhihu' ? '回答' : '视频'}：${sourceInfo.title}`"
          style="color: #ff2442;"
          @click.prevent="openSource"
        >🔗 {{ sourceInfo.title }}</a>
        <span v-else>{{ sourceInfo.title }}</span>
      </div>
    </div>

    <!-- 步骤2：选择提示词 -->
    <div style="margin-bottom: 12px; flex-shrink: 0;">
      <div style="font-size: 12px; color: #666; margin-bottom: 6px;">💡 提示词模板</div>
      <a-select
        v-model:value="selectedPromptId"
        style="width: 100%"
        size="small"
        :options="promptOptions"
      />
    </div>

    <!-- 生成按钮 -->
    <a-button
      type="primary"
      block
      :loading="generating"
      :disabled="!sourceContent"
      @click="generate"
      style="margin-bottom: 12px; flex-shrink: 0; background: #ff2442; border-color: #ff2442;"
    >
      ✨ 生成小红书内容
    </a-button>

    <!-- 结果区域 -->
    <div v-if="result" style="flex: 1; overflow-y: auto; border: 1px solid #f0f0f0; border-radius: 8px; padding: 10px; background: #fafafa;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <span style="font-size: 12px; color: #ff2442; font-weight: 500;">🌸 生成结果</span>
        <div style="display: flex; gap: 4px;">
          <a-button size="small" @click="saveEdits">💾 保存修改</a-button>
          <a-button size="small" @click="copyResult">一键复制</a-button>
        </div>
      </div>

      <!-- 标题 -->
      <div style="margin-bottom: 8px;">
        <div style="font-size: 11px; color: #999; margin-bottom: 2px;">标题</div>
        <a-textarea v-model:value="result.title" :auto-size="{ minRows: 1, maxRows: 2 }" style="font-size: 13px; font-weight: 600;" />
      </div>
      <!-- 正文 -->
      <div style="margin-bottom: 8px;">
        <div style="font-size: 11px; color: #999; margin-bottom: 2px;">正文</div>
        <a-textarea v-model:value="result.body" :auto-size="{ minRows: 4, maxRows: 12 }" style="font-size: 12px; line-height: 1.7;" />
      </div>
      <!-- 话题标签 -->
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; color: #999; margin-bottom: 4px;">话题标签</div>
        <a-select
          v-model:value="result.tags"
          mode="tags"
          style="width: 100%"
          size="small"
          placeholder="输入话题后回车"
          :token-separators="[',', ' ', '#']"
        />
      </div>

      <!-- 自动发布开关 + 发布按钮 -->
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
        <span style="font-size: 12px; color: #666;">
          自动点击发布
          <a-tooltip title="开启后填入内容会自动点发布；关闭则需你手动确认。无论如何图片都要先手动上传">
            <span style="color: #ccc; cursor: help;"> ⓘ</span>
          </a-tooltip>
        </span>
        <a-switch v-model:checked="autoPublish" size="small" />
      </div>
      <a-button
        type="primary"
        block
        :loading="publishing"
        @click="publish"
        style="background: #ff2442; border-color: #ff2442;"
      >
        🚀 发布到小红书
      </a-button>
      <div style="font-size: 11px; color: #fa8c16; margin-top: 6px; text-align: center;">
        将打开小红书创作页，上传图片后点面板「一键填入」
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { message } from 'ant-design-vue'
import { usePromptsStore } from '../stores/prompts.js'
import { useContentsStore } from '../stores/contents.js'
import { useSettingsStore } from '../stores/settings.js'
import { MSG } from '../../shared/messages.js'

const route = useRoute()
const promptsStore = usePromptsStore()
const contentsStore = useContentsStore()
const settingsStore = useSettingsStore()

const sourceContent = ref('')
const sourceInfo = ref({})
const selectedPromptId = ref('default')
const result = ref(null) // { title, body, tags }
const generating = ref(false)
const extracting = ref(false)
const publishing = ref(false)
const autoPublish = ref(false)
const subtitleError = ref('')
const currentGenId = ref('') // 当前结果对应的历史记录 id，用于「保存修改」回写

const promptOptions = computed(() =>
  promptsStore.prompts.map(p => ({ value: p.id, label: p.name }))
)

// 原视频/回答链接：优先用 url，否则按平台字段拼接兜底
const sourceUrl = computed(() => {
  const s = sourceInfo.value
  if (!s) return ''
  if (s.url) return s.url
  if (s.bvid) return `https://www.bilibili.com/video/${s.bvid}`
  if (s.questionId && s.answerId) return `https://www.zhihu.com/question/${s.questionId}/answer/${s.answerId}`
  if (s.articleId) return `https://zhuanlan.zhihu.com/p/${s.articleId}`
  return ''
})

function openSource() {
  if (sourceUrl.value) chrome.tabs.create({ url: sourceUrl.value })
}

onMounted(async () => {
  await promptsStore.load()
  await settingsStore.load()
  autoPublish.value = !!settingsStore.settings.autoPublish
  if (promptsStore.prompts.length > 0) {
    // 默认选中「设为默认」的提示词，否则第一个
    const did = promptsStore.defaultPromptId
    selectedPromptId.value = (did && promptsStore.prompts.some(p => p.id === did))
      ? did
      : promptsStore.prompts[0].id
  }

  // 从路由参数获取预填内容
  if (route.query.prefill) {
    try {
      const info = JSON.parse(route.query.prefill)
      sourceInfo.value = info
      // 知乎直接有content，B站需要提取字幕
      if (info.content) {
        sourceContent.value = info.content
      } else if (info.platform === 'bilibili' && info.bvid) {
        // B站：进入页面即自动提取字幕，无需手动再点
        extractSubtitles({ silent: true })
      }
    } catch {}
  }

  // 从历史「重新生成」恢复完整上下文
  if (route.query.history) {
    try {
      const h = JSON.parse(route.query.history)
      sourceInfo.value = h.sourceInfo || {}
      sourceContent.value = h.sourceContent || ''
      if (h.promptId && promptsStore.prompts.some(p => p.id === h.promptId)) {
        selectedPromptId.value = h.promptId
      }
      // 也回显上次的生成结果，便于对比
      if (h.result) {
        result.value = {
          title: h.result.title || '',
          body: h.result.body || '',
          tags: h.result.tags || [],
        }
      }
      // 记录历史 id，后续「保存修改」回写这条记录
      if (h.id) currentGenId.value = h.id
    } catch {}
  }
})

// 手动保存结果区的修改（标题/正文/话题标签）到历史记录
async function saveEdits() {
  if (!result.value) return
  if (!currentGenId.value) return message.warning('请先生成内容')
  await contentsStore.updateHistory(currentGenId.value, {
    result: {
      title: result.value.title,
      body: result.value.body,
      tags: [...(result.value.tags || [])],
    },
  })
  message.success('已保存修改到历史记录')
}

async function extractSubtitles(opts = {}) {
  const silent = opts.silent === true
  // 记录发起时的 bvid：结果回来后若当前视频已切换，则丢弃这次过期结果，避免串台
  const reqBvid = sourceInfo.value.bvid
  extracting.value = true
  subtitleError.value = ''
  try {
    const res = await contentsStore.extractSubtitles(reqBvid)
    // 守卫：当前页面视频已不是发起时那个，直接丢弃
    if (sourceInfo.value.bvid !== reqBvid) return
    if (res.hasSubtitle) {
      sourceContent.value = res.text
      message.success('字幕已提取')
    } else {
      subtitleError.value = '该视频暂无字幕（B站AI字幕未生成或UP主未上传），请手动输入内容'
    }
  } catch (e) {
    if (sourceInfo.value.bvid !== reqBvid) return // 过期请求的错误也忽略
    // 失败原因持久显示在文本框下方，可点「重新提取」重试
    subtitleError.value = `字幕提取失败：${e.message}`
  } finally {
    extracting.value = false
  }
}

async function generate() {
  const prompt = promptsStore.prompts.find(p => p.id === selectedPromptId.value)
  if (!prompt) return message.error('请选择提示词模板')
  if (!sourceContent.value.trim()) return message.error('请输入原始内容')

  generating.value = true
  result.value = null
  try {
    const res = await sendMsg(MSG.GENERATE_XHS_CONTENT, {
      content: sourceContent.value,
      promptTemplate: prompt.content,
      vars: {
        content: sourceContent.value,
        title: sourceInfo.value.title || '',
        platform: sourceInfo.value.platform === 'bilibili' ? 'B站视频' : '知乎回答',
        author: sourceInfo.value.author || '',
      }
    })
    // res = { title, body, tags, raw }
    result.value = {
      title: res.title || '',
      body: res.body || '',
      tags: res.tags || [],
    }
    // 保存到历史（含重新生成所需的完整上下文）；记录新 id 以便后续编辑同步
    const newId = `gen_${Date.now()}`
    currentGenId.value = newId
    await contentsStore.saveToHistory({
      id: newId,
      sourceTitle: sourceInfo.value.title || '手动输入',
      sourceContent: sourceContent.value,
      sourceInfo: sourceInfo.value,
      promptId: selectedPromptId.value,
      promptName: prompt.name,
      result: { ...result.value },
      createdAt: Date.now(),
    })
  } catch (e) {
    message.error('生成失败：' + e.message)
  } finally {
    generating.value = false
  }
}

function combinedText(r) {
  const tags = (r.tags || []).map(t => `#${t}`).join(' ')
  return `${r.title}\n\n${r.body}${tags ? '\n\n' + tags : ''}`
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(combinedText(result.value))
    message.success('已复制到剪贴板')
  } catch {
    message.error('复制失败，请手动复制')
  }
}

async function publish() {
  if (!result.value) return
  if (!result.value.title && !result.value.body) {
    return message.error('内容为空，无法发布')
  }
  publishing.value = true
  try {
    // 记住自动发布开关偏好
    await settingsStore.save({ autoPublish: autoPublish.value })
    await sendMsg(MSG.PUBLISH_TO_XIAOHONGSHU, {
      title: result.value.title,
      body: result.value.body,
      tags: result.value.tags,
      autoPublish: autoPublish.value,
    })
    message.success('已打开小红书创作页，请上传图片后在页面右下角点「一键填入」')
  } catch (e) {
    message.error('发布失败：' + e.message)
  } finally {
    publishing.value = false
  }
}

function sendMsg(type, payload) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type, payload }, (response) => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message))
      else if (response?.error) reject(new Error(response.error))
      else resolve(response)
    })
  })
}
</script>
