<template>
  <div style="padding: 16px;">
    <div style="font-size: 13px; color: #666; margin-bottom: 16px;">⚙️ API 设置</div>

    <a-form layout="vertical" :model="form" @finish="saveSettings">
      <a-form-item label="API Base URL" name="baseUrl">
        <a-input
          v-model:value="form.baseUrl"
          placeholder="https://api.openai.com/v1"
        />
        <div style="font-size: 11px; color: #999; margin-top: 4px;">
          支持任何 OpenAI 兼容接口，如 DeepSeek、通义千问等
        </div>
      </a-form-item>

      <a-form-item label="API Key" name="apiKey">
        <a-input-password
          v-model:value="form.apiKey"
          placeholder="sk-..."
        />
      </a-form-item>

      <a-form-item label="模型名称" name="model">
        <a-input
          v-model:value="form.model"
          placeholder="gpt-4o-mini"
        />
        <div style="font-size: 11px; color: #999; margin-top: 4px;">
          常用：gpt-4o-mini, gpt-4o, deepseek-chat, qwen-turbo
        </div>
      </a-form-item>

      <div style="display: flex; gap: 8px;">
        <a-button @click="testConnection" :loading="testing" style="flex: 1;">
          测试连接
        </a-button>
        <a-button type="primary" html-type="submit" :loading="saving" style="flex: 1;">
          保存设置
        </a-button>
      </div>
    </a-form>

    <a-divider />

    <div style="font-size: 12px; color: #999;">
      <div style="margin-bottom: 8px; font-weight: 500;">使用说明</div>
      <ul style="padding-left: 16px; line-height: 2;">
        <li>请确保已在 B站 / 知乎 登录，插件将复用浏览器会话</li>
        <li>B站字幕需要视频开启了字幕功能</li>
        <li>知乎内容可直接在回答页面点击"提取当前页面"</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { message } from 'ant-design-vue'
import { useSettingsStore } from '../stores/settings.js'
import { MSG } from '../../shared/messages.js'

const settingsStore = useSettingsStore()
const form = ref({ baseUrl: '', apiKey: '', model: '' })
const saving = ref(false)
const testing = ref(false)

onMounted(async () => {
  await settingsStore.load()
  form.value = { ...settingsStore.settings }
})

async function saveSettings() {
  saving.value = true
  try {
    await settingsStore.save(form.value)
    message.success('设置已保存')
  } finally {
    saving.value = false
  }
}

async function testConnection() {
  testing.value = true
  try {
    // 先保存当前设置
    await settingsStore.save(form.value)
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
