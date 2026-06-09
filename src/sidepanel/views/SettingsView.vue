<template>
  <div style="padding: 16px;">
    <div style="font-size: 13px; color: #666; margin-bottom: 12px;">⚙️ API 设置</div>

    <!-- 配置选择 -->
    <div style="margin-bottom: 12px;">
      <div style="font-size: 12px; color: #666; margin-bottom: 4px;">当前配置</div>
      <div style="display: flex; gap: 6px;">
        <a-select
          v-model:value="activeId"
          style="flex: 1;"
          size="small"
          :options="profileOptions"
          @change="onSwitchProfile"
        />
        <a-button size="small" @click="onAddProfile">＋ 新建</a-button>
        <a-popconfirm
          title="删除当前配置？"
          ok-text="删除"
          cancel-text="取消"
          :disabled="settingsStore.profiles.length <= 1"
          @confirm="onRemoveProfile"
        >
          <a-button size="small" danger :disabled="settingsStore.profiles.length <= 1">删除</a-button>
        </a-popconfirm>
      </div>
    </div>

    <a-divider style="margin: 12px 0;" />

    <a-form layout="vertical">
      <a-form-item label="配置名称">
        <a-input v-model:value="form.name" placeholder="如：OpenAI 官方 / DeepSeek" size="small" />
      </a-form-item>

      <a-form-item label="API Base URL">
        <a-input v-model:value="form.baseUrl" placeholder="https://api.openai.com/v1" size="small" />
        <div style="font-size: 11px; color: #999; margin-top: 4px;">
          支持任何 OpenAI 兼容接口，如 DeepSeek、通义千问等
        </div>
      </a-form-item>

      <a-form-item label="API Key">
        <a-input-password v-model:value="form.apiKey" placeholder="sk-..." size="small" />
      </a-form-item>

      <a-form-item label="模型">
        <div style="display: flex; gap: 6px;">
          <a-auto-complete
            v-model:value="form.model"
            style="flex: 1;"
            size="small"
            placeholder="选择或输入模型名"
            :options="modelOptions"
            :filter-option="filterModel"
          />
          <a-button size="small" :loading="loadingModels" @click="loadModels">🔄 获取模型</a-button>
        </div>
        <div style="font-size: 11px; color: #999; margin-top: 4px;">
          点「获取模型」从接口拉取列表；也可直接手动输入
        </div>
      </a-form-item>

      <div style="display: flex; gap: 8px;">
        <a-button size="small" @click="testConnection" :loading="testing" style="flex: 1;">
          测试连接
        </a-button>
        <a-button size="small" type="primary" :loading="saving" @click="saveCurrent" style="flex: 1;">
          保存配置
        </a-button>
      </div>
    </a-form>

    <a-divider />

    <div style="font-size: 12px; color: #999;">
      <div style="margin-bottom: 8px; font-weight: 500;">使用说明</div>
      <ul style="padding-left: 16px; line-height: 2;">
        <li>可保存多套 API 配置，顶部下拉切换，生成时使用当前选中的配置</li>
        <li>请确保已在 B站 / 知乎 登录，插件将复用浏览器会话</li>
        <li>B站字幕需要视频开启了字幕功能</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { message } from 'ant-design-vue'
import { useSettingsStore } from '../stores/settings.js'
import { MSG } from '../../shared/messages.js'

const settingsStore = useSettingsStore()
const form = ref({ name: '', baseUrl: '', apiKey: '', model: '' })
const activeId = ref('')
const modelList = ref([])
const saving = ref(false)
const testing = ref(false)
const loadingModels = ref(false)

const profileOptions = computed(() =>
  settingsStore.profiles.map(p => ({ value: p.id, label: p.name || '(未命名)' }))
)
const modelOptions = computed(() => modelList.value.map(m => ({ value: m })))

onMounted(async () => {
  await settingsStore.load()
  activeId.value = settingsStore.activeProfile?.id || ''
  loadFormFromActive()
})

function loadFormFromActive() {
  const p = settingsStore.activeProfile
  if (p) form.value = { name: p.name, baseUrl: p.baseUrl, apiKey: p.apiKey, model: p.model }
  modelList.value = []
}

async function onSwitchProfile(id) {
  await settingsStore.setActive(id)
  loadFormFromActive()
}

async function onAddProfile() {
  const id = await settingsStore.addProfile()
  activeId.value = id
  loadFormFromActive()
  message.success('已新建配置')
}

async function onRemoveProfile() {
  await settingsStore.removeProfile(activeId.value)
  activeId.value = settingsStore.activeProfile?.id || ''
  loadFormFromActive()
  message.success('已删除')
}

function filterModel(input, option) {
  return option.value.toLowerCase().includes((input || '').toLowerCase())
}

async function saveCurrent() {
  if (!form.value.baseUrl) return message.error('请填写 Base URL')
  saving.value = true
  try {
    await settingsStore.saveProfile(activeId.value, { ...form.value })
    message.success('配置已保存')
  } finally {
    saving.value = false
  }
}

async function loadModels() {
  if (!form.value.baseUrl) return message.error('请先填写 Base URL')
  loadingModels.value = true
  try {
    const list = await sendMsg(MSG.FETCH_LLM_MODELS, {
      baseUrl: form.value.baseUrl,
      apiKey: form.value.apiKey,
    })
    modelList.value = list || []
    if (modelList.value.length) {
      message.success(`获取到 ${modelList.value.length} 个模型`)
    } else {
      message.warning('接口未返回模型列表，可手动输入')
    }
  } catch (e) {
    message.error('获取模型失败：' + e.message)
  } finally {
    loadingModels.value = false
  }
}

async function testConnection() {
  testing.value = true
  try {
    // 先保存当前 form 为激活配置，再测
    await settingsStore.saveProfile(activeId.value, { ...form.value })
    const result = await sendMsg(MSG.TEST_LLM_CONNECTION, {})
    message.success('连接成功：' + result)
  } catch (e) {
    message.error('连接失败：' + e.message)
  } finally {
    testing.value = false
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
