import { defineStore } from 'pinia'
import { ref } from 'vue'
import { storage } from '../../shared/storage.js'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref({
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  })
  const loading = ref(false)

  async function load() {
    settings.value = await storage.get('settings')
  }

  async function save(newSettings) {
    settings.value = { ...settings.value, ...newSettings }
    await storage.set('settings', settings.value)
  }

  return { settings, loading, load, save }
})
