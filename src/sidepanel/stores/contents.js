import { defineStore } from 'pinia'
import { ref } from 'vue'
import { storage } from '../../shared/storage.js'
import { MSG } from '../../shared/messages.js'

export const useContentsStore = defineStore('contents', () => {
  const contents = ref([])
  const loading = ref(false)
  const currentPageContent = ref(null) // 当前浏览器页面内容

  async function load() {
    contents.value = await storage.get('contents')
  }

  async function fetchAccountContents(account, page = 1) {
    loading.value = true
    try {
      let result
      if (account.platform === 'bilibili') {
        result = await sendMsg(MSG.FETCH_BILIBILI_VIDEOS, { uid: account.uid, page })
      } else {
        const offset = (page - 1) * 20
        result = await sendMsg(MSG.FETCH_ZHIHU_ANSWERS, { urlToken: account.urlToken || account.uid, offset })
      }
      return result
    } finally {
      loading.value = false
    }
  }

  async function extractSubtitles(bvid) {
    loading.value = true
    try {
      return await sendMsg(MSG.FETCH_BILIBILI_SUBTITLES, { bvid })
    } finally {
      loading.value = false
    }
  }

  async function getCurrentPageContent() {
    // 查询当前活动tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return null

    let msgType = null
    if (tab.url?.includes('bilibili.com/video/')) {
      msgType = MSG.GET_CURRENT_BILIBILI_VIDEO
    } else if (tab.url?.match(/zhihu\.com\/(question\/\d+\/answer|p)\//)) {
      msgType = MSG.GET_CURRENT_ZHIHU_ANSWER
    }

    if (!msgType) return null

    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tab.id, { type: msgType }, (response) => {
        if (chrome.runtime.lastError) resolve(null)
        else resolve(response)
      })
    })
  }

  async function saveToHistory(item) {
    await storage.update('generated', list => [item, ...list].slice(0, 100))
  }

  return {
    contents, loading, currentPageContent,
    load, fetchAccountContents, extractSubtitles, getCurrentPageContent, saveToHistory
  }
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
