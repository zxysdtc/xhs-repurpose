<template>
  <div style="padding: 12px;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
      <span style="font-size: 13px; color: #666;">提示词管理</span>
      <a-button type="primary" size="small" @click="openAdd">+ 新建</a-button>
    </div>

    <div
      v-for="prompt in promptsStore.prompts"
      :key="prompt.id"
      :style="{
        marginBottom: '8px',
        border: prompt.id === promptsStore.defaultPromptId ? '1px solid #ff2442' : '1px solid #f0f0f0',
        background: prompt.id === promptsStore.defaultPromptId ? '#fff7f8' : '#fff',
        borderRadius: '8px',
        padding: '10px',
      }"
    >
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 13px; font-weight: 500;">
            {{ prompt.name }}
            <a-tag v-if="prompt.id === promptsStore.defaultPromptId" color="red" style="margin-left: 4px; transform: scale(0.85); transform-origin: left;">默认</a-tag>
          </div>
          <div style="font-size: 11px; color: #999; margin-top: 4px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">
            {{ prompt.content }}
          </div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 4px; margin-left: 8px; flex-shrink: 0;">
          <div style="display: flex; gap: 4px;">
            <a-button size="small" @click="openEdit(prompt)">编辑</a-button>
            <a-button size="small" danger @click="deletePrompt(prompt.id)" :disabled="prompt.id === 'default'">删除</a-button>
          </div>
          <a-button
            size="small"
            :type="prompt.id === promptsStore.defaultPromptId ? 'default' : 'dashed'"
            :disabled="prompt.id === promptsStore.defaultPromptId"
            @click="setDefault(prompt.id)"
          >
            {{ prompt.id === promptsStore.defaultPromptId ? '✓ 当前默认' : '设为默认' }}
          </a-button>
        </div>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <a-modal
      v-model:open="showEditor"
      :title="editingPrompt.id ? '编辑提示词' : '新建提示词'"
      :footer="null"
      :width="380"
      :destroy-on-close="true"
    >
      <a-form layout="vertical">
        <a-form-item label="名称">
          <a-input v-model:value="editForm.name" placeholder="如：技术干货转化" />
        </a-form-item>
        <a-form-item label="提示词内容">
          <div style="font-size: 11px; color: #999; margin-bottom: 4px;">
            支持变量：{content} {title} {platform} {author}
          </div>
          <a-textarea
            v-model:value="editForm.content"
            :rows="10"
            placeholder="输入提示词内容..."
            style="font-size: 12px;"
          />
        </a-form-item>
        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <a-button @click="optimizeCurrentPrompt" :loading="promptsStore.optimizing">
            🪄 AI优化
          </a-button>
          <a-button @click="showEditor = false">取消</a-button>
          <a-button type="primary" @click="savePrompt">保存</a-button>
        </div>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { message } from 'ant-design-vue'
import { usePromptsStore } from '../stores/prompts.js'

const promptsStore = usePromptsStore()
const showEditor = ref(false)
const editingPrompt = ref({})
const editForm = ref({ name: '', content: '' })

onMounted(() => promptsStore.load())

function openAdd() {
  editingPrompt.value = {}
  editForm.value = { name: '', content: '' }
  showEditor.value = true
}

function openEdit(prompt) {
  editingPrompt.value = prompt
  editForm.value = { name: prompt.name, content: prompt.content }
  showEditor.value = true
}

async function savePrompt() {
  if (!editForm.value.name) return message.error('请输入名称')
  if (!editForm.value.content) return message.error('请输入提示词内容')
  await promptsStore.save({ ...editingPrompt.value, ...editForm.value })
  showEditor.value = false
  message.success('保存成功')
}

async function deletePrompt(id) {
  await promptsStore.remove(id)
  // 删的是默认提示词则回退到第一个
  if (promptsStore.defaultPromptId === id) {
    await promptsStore.setDefault(promptsStore.prompts[0]?.id || '')
  }
  message.success('已删除')
}

async function setDefault(id) {
  await promptsStore.setDefault(id)
  message.success('已设为默认提示词')
}

async function optimizeCurrentPrompt() {
  if (!editForm.value.content.trim()) return message.error('请先输入提示词内容')
  try {
    const optimized = await promptsStore.optimize(editForm.value.content)
    editForm.value.content = optimized
    message.success('提示词已优化')
  } catch (e) {
    message.error('优化失败：' + e.message)
  }
}
</script>
