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

  // keyword: B站走服务端搜索；知乎接口不支持关键词，返回 supportsServerSearch=false 由前端过滤
  async function fetchAccountContents(account, page = 1, keyword = '') {
    loading.value = true
    try {
      let result
      if (account.platform === 'bilibili') {
        result = await sendMsg(MSG.FETCH_BILIBILI_VIDEOS, { uid: account.uid, page, keyword })
        result.supportsServerSearch = true
      } else {
        const offset = (page - 1) * 20
        result = await sendMsg(MSG.FETCH_ZHIHU_ANSWERS, { urlToken: account.urlToken || account.uid, offset })
        result.supportsServerSearch = false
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

    const isBili = tab.url?.includes('bilibili.com/video/')
    const isZhihu = tab.url?.match(/zhihu\.com\/(question\/\d+\/answer|p)\//)
    if (!isBili && !isZhihu) return null

    const msgType = isBili ? MSG.GET_CURRENT_BILIBILI_VIDEO : MSG.GET_CURRENT_ZHIHU_ANSWER

    // 优先走 content script 消息
    const viaContentScript = await new Promise((resolve) => {
      chrome.tabs.sendMessage(tab.id, { type: msgType }, (response) => {
        if (chrome.runtime.lastError) resolve(null)
        else resolve(response)
      })
    })
    if (viaContentScript) return viaContentScript

    // 兜底：content script 未注入/未响应时，直接用 scripting 注入提取
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractCurrentPageInline,
      })
      return results?.[0]?.result ?? null
    } catch {
      return null
    }
  }

  async function saveToHistory(item) {
    await storage.update('generated', list => [item, ...list].slice(0, 100))
  }

  // 按 id 更新历史记录（用于结果区编辑后实时同步，避免重新生成时丢失改动）
  async function updateHistory(id, patch) {
    if (!id) return
    await storage.update('generated', list =>
      list.map(it => (it.id === id ? { ...it, ...patch } : it))
    )
  }

  return {
    contents, loading, currentPageContent,
    load, fetchAccountContents, extractSubtitles, getCurrentPageContent, saveToHistory, updateHistory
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

// 注入页面执行的兜底提取（content script 未响应时使用，需自包含）
function extractCurrentPageInline() {
  const url = location.href
  // B站视频
  const bm = location.pathname.match(/\/video\/(BV[\w]+)/)
  if (bm) {
    const bvid = bm[1]
    const title = document.querySelector('h1.video-title')?.textContent?.trim()
      || document.querySelector('.video-title-container .title')?.textContent?.trim()
      || document.title.replace(' - 哔哩哔哩', '').trim()
    const author = document.querySelector('.up-name')?.textContent?.trim() || ''
    return { bvid, title, author, url, platform: 'bilibili' }
  }
  // 知乎回答
  const am = url.match(/\/question\/(\d+)\/answer\/(\d+)/)
  if (am) {
    const title = document.querySelector('h1.QuestionHeader-title')?.textContent?.trim() || document.title
    const ce = document.querySelector('.RichContent-inner')
    const content = ce ? ce.textContent.replace(/\n{3,}/g, '\n\n').trim() : ''
    return { type: 'answer', questionId: am[1], answerId: am[2], title, content, url, platform: 'zhihu' }
  }
  // 知乎文章
  const pm = url.match(/\/p\/(\d+)/)
  if (pm) {
    const title = document.querySelector('.Post-Title')?.textContent?.trim() || document.title
    const ce = document.querySelector('.Post-RichTextContainer') || document.querySelector('.RichText')
    const content = ce ? ce.textContent.replace(/\n{3,}/g, '\n\n').trim() : ''
    return { type: 'article', articleId: pm[1], title, content, url, platform: 'zhihu' }
  }
  return null
}
