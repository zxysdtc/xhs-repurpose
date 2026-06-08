import { defineStore } from 'pinia'
import { ref } from 'vue'
import { storage } from '../../shared/storage.js'
import { MSG } from '../../shared/messages.js'

export const usePromptsStore = defineStore('prompts', () => {
  const prompts = ref([])
  const loading = ref(false)
  const optimizing = ref(false)

  async function load() {
    prompts.value = await storage.get('prompts')
  }

  async function save(prompt) {
    const isNew = !prompt.id
    const item = {
      ...prompt,
      id: prompt.id || `prompt_${Date.now()}`,
      createdAt: prompt.createdAt || Date.now(),
      updatedAt: Date.now(),
    }
    prompts.value = await storage.update('prompts', list => {
      if (isNew) return [...list, item]
      return list.map(p => p.id === item.id ? item : p)
    })
    return item
  }

  async function remove(id) {
    prompts.value = await storage.update('prompts', list => list.filter(p => p.id !== id))
  }

  async function optimize(promptContent) {
    optimizing.value = true
    try {
      return await sendMsg(MSG.OPTIMIZE_PROMPT, { prompt: promptContent })
    } finally {
      optimizing.value = false
    }
  }

  return { prompts, loading, optimizing, load, save, remove, optimize }
})

async function sendMsg(type, payload) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type, payload }, (response) => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message))
      else if (response?.error) reject(new Error(response.error))
      else resolve(response)
    })
  })
}
