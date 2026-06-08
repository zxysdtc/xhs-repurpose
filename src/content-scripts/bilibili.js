// B站内容脚本：提取当前页面视频信息

import { MSG } from '../shared/messages.js'

function extractBilibiliInfo() {
  // 从URL提取 bvid
  const match = location.pathname.match(/\/video\/(BV[\w]+)/)
  if (!match) return null

  const bvid = match[1]
  const title = document.querySelector('h1.video-title')?.textContent?.trim()
    || document.querySelector('.video-title-container .title')?.textContent?.trim()
    || document.title.replace(' - 哔哩哔哩', '').trim()

  const author = document.querySelector('.up-name')?.textContent?.trim()
    || document.querySelector('[class*="up-info"] .name')?.textContent?.trim()
    || ''

  const description = document.querySelector('.basic-desc-info')?.textContent?.trim()
    || document.querySelector('.desc-info')?.textContent?.trim()
    || ''

  return { bvid, title, author, description, url: location.href, platform: 'bilibili' }
}

// 页面加载完成后发送信息给 background
function sendPageInfo() {
  const info = extractBilibiliInfo()
  if (!info) return

  chrome.runtime.sendMessage({
    type: MSG.CONTENT_BILIBILI_INFO,
    payload: info
  })
}

// 监听来自 background/sidepanel 的请求
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === MSG.GET_CURRENT_BILIBILI_VIDEO) {
    const info = extractBilibiliInfo()
    sendResponse(info)
  }
  return true
})

// 延迟执行，等待页面渲染
setTimeout(sendPageInfo, 2000)

// 监听 URL 变化（SPA）
let lastUrl = location.href
const observer = new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href
    setTimeout(sendPageInfo, 2000)
  }
})
observer.observe(document.body, { subtree: true, childList: true })
