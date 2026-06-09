import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { storage } from '../../shared/storage.js'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref({
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    autoPublish: false,
    profiles: [],
    activeProfileId: '',
  })
  const loading = ref(false)

  const profiles = computed(() => settings.value.profiles || [])
  const activeProfile = computed(() =>
    profiles.value.find(p => p.id === settings.value.activeProfileId) || profiles.value[0] || null
  )

  async function load() {
    const s = await storage.get('settings')
    // 兜底：旧数据无 profiles 时由当前单配置生成
    if (!Array.isArray(s.profiles) || s.profiles.length === 0) {
      s.profiles = [{
        id: 'default', name: '默认配置',
        baseUrl: s.baseUrl || 'https://api.openai.com/v1',
        apiKey: s.apiKey || '', model: s.model || 'gpt-4o-mini',
      }]
      s.activeProfileId = 'default'
    }
    if (!s.activeProfileId) s.activeProfileId = s.profiles[0].id
    settings.value = s
  }

  // 把当前激活配置的值镜像到顶层，供 background/llm-service 读取
  function syncMirror() {
    const active = activeProfile.value
    if (active) {
      settings.value.baseUrl = active.baseUrl
      settings.value.apiKey = active.apiKey
      settings.value.model = active.model
    }
  }

  async function persist() {
    syncMirror()
    await storage.set('settings', JSON.parse(JSON.stringify(settings.value)))
  }

  // 通用保存（如 autoPublish 开关）
  async function save(patch) {
    settings.value = { ...settings.value, ...patch }
    await persist()
  }

  async function addProfile() {
    const id = `prof_${Date.now()}`
    settings.value.profiles.push({ id, name: '新配置', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: '' })
    settings.value.activeProfileId = id
    await persist()
    return id
  }

  // 保存某个配置的字段（编辑表单提交）
  async function saveProfile(id, patch) {
    const p = settings.value.profiles.find(x => x.id === id)
    if (p) Object.assign(p, patch)
    await persist()
  }

  async function removeProfile(id) {
    if (settings.value.profiles.length <= 1) return // 至少保留一个
    settings.value.profiles = settings.value.profiles.filter(x => x.id !== id)
    if (settings.value.activeProfileId === id) {
      settings.value.activeProfileId = settings.value.profiles[0].id
    }
    await persist()
  }

  async function setActive(id) {
    settings.value.activeProfileId = id
    await persist()
  }

  return {
    settings, loading, profiles, activeProfile,
    load, save, addProfile, saveProfile, removeProfile, setActive,
  }
})
