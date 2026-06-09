import { storage } from '../shared/storage.js'
import { MSG } from '../shared/messages.js'
import { fetchBilibiliUser, fetchBilibiliVideos, fetchBilibiliSubtitles, fetchBilibiliVideoAuthor } from './bilibili-api.js'
import { fetchZhihuUser, fetchZhihuAnswers } from './zhihu-api.js'
import { generateXhsContent, optimizePrompt, testConnection, fetchModels } from './llm-service.js'

// 初始化存储默认值
chrome.runtime.onInstalled.addListener(async () => {
  await storage.initDefaults()
  console.log('[XHS助手] 插件安装完成')
})

// 点击图标时打开 Side Panel
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id })
})

// 消息处理
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch(err => sendResponse({ error: err.message }))
  return true // 保持通道开放（异步响应）
})

async function handleMessage(message, sender) {
  const { type, payload } = message

  switch (type) {
    case MSG.FETCH_BILIBILI_USER:
      return await fetchBilibiliUser(payload.uid)

    case MSG.FETCH_BILIBILI_VIDEOS:
      return await fetchBilibiliVideos(payload.uid, payload.page, payload.pageSize, payload.keyword)

    case MSG.FETCH_BILIBILI_SUBTITLES:
      return await fetchBilibiliSubtitles(payload.bvid)

    case MSG.FETCH_BILIBILI_VIDEO_AUTHOR:
      return await fetchBilibiliVideoAuthor(payload.bvid)

    case MSG.FETCH_ZHIHU_USER:
      return await fetchZhihuUser(payload.urlToken)

    case MSG.FETCH_ZHIHU_ANSWERS:
      return await fetchZhihuAnswers(payload.urlToken, payload.offset, payload.limit)

    case MSG.GENERATE_XHS_CONTENT:
      return await generateXhsContent(payload.content, payload.promptTemplate, payload.vars)

    case MSG.OPTIMIZE_PROMPT:
      return await optimizePrompt(payload.prompt)

    case MSG.TEST_LLM_CONNECTION:
      return await testConnection()

    case MSG.FETCH_LLM_MODELS:
      return await fetchModels(payload?.baseUrl, payload?.apiKey)

    case MSG.PUBLISH_TO_XIAOHONGSHU:
      return await publishToXiaohongshu(payload)

    case MSG.CONTENT_BILIBILI_INFO:
    case MSG.CONTENT_ZHIHU_INFO:
      // 转发给 side panel（如果有打开的 side panel）
      chrome.runtime.sendMessage({ type, payload })
      return { ok: true }

    default:
      throw new Error(`未知消息类型: ${type}`)
  }
}

// 发布到小红书：暂存待发布任务，打开/聚焦创作页，由 content script 注入填充
async function publishToXiaohongshu(payload) {
  const pending = {
    title: payload.title || '',
    body: payload.body || '',
    tags: payload.tags || [],
    autoPublish: !!payload.autoPublish,
    ts: Date.now(),
  }
  await new Promise(resolve => chrome.storage.local.set({ pendingPublish: pending }, resolve))

  const publishUrl = 'https://creator.xiaohongshu.com/publish/publish?source=official'
  // 复用已打开的创作页，否则新建
  const tabs = await chrome.tabs.query({ url: '*://creator.xiaohongshu.com/publish/*' })
  if (tabs.length > 0) {
    await chrome.tabs.update(tabs[0].id, { active: true, url: publishUrl })
    await chrome.windows.update(tabs[0].windowId, { focused: true })
  } else {
    await chrome.tabs.create({ url: publishUrl, active: true })
  }
  return { ok: true }
}
