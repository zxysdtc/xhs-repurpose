// 知乎内容脚本：提取当前页面回答内容

import { MSG } from '../shared/messages.js'

function extractZhihuInfo() {
  const url = location.href

  // 知乎回答页
  const answerMatch = url.match(/\/question\/(\d+)\/answer\/(\d+)/)
  // 知乎文章页
  const articleMatch = url.match(/\/p\/(\d+)/) || url.match(/zhuanlan\.zhihu\.com\/p\/(\d+)/)

  let info = null

  if (answerMatch) {
    const questionId = answerMatch[1]
    const answerId = answerMatch[2]

    const title = document.querySelector('h1.QuestionHeader-title')?.textContent?.trim()
      || document.querySelector('[class*="QuestionHeader"] h1')?.textContent?.trim()
      || document.title

    const authorEl = document.querySelector(`[data-za-detail-view-id="${answerId}"] .AuthorInfo-name`)
      || document.querySelector('.AnswerItem .AuthorInfo-name')
      || document.querySelector('.AuthorInfo-name')
    const author = authorEl?.textContent?.trim() || ''

    // 提取回答正文
    const contentEl = document.querySelector(`[data-za-detail-view-id="${answerId}"] .RichContent-inner`)
      || document.querySelector('.AnswerItem .RichContent-inner')
      || document.querySelector('.RichContent-inner')
    const content = contentEl ? extractTextContent(contentEl) : ''

    info = { type: 'answer', questionId, answerId, title, author, content, url, platform: 'zhihu' }
  } else if (articleMatch) {
    const articleId = articleMatch[1]
    const title = document.querySelector('.Post-Title')?.textContent?.trim() || document.title
    const author = document.querySelector('.AuthorInfo-name')?.textContent?.trim() || ''
    const contentEl = document.querySelector('.Post-RichTextContainer')
      || document.querySelector('.RichText')
    const content = contentEl ? extractTextContent(contentEl) : ''
    info = { type: 'article', articleId, title, author, content, url, platform: 'zhihu' }
  }

  return info
}

function extractTextContent(el) {
  // 处理 br 标签为换行
  const clone = el.cloneNode(true)
  clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'))
  clone.querySelectorAll('p, div, h1, h2, h3, h4, li').forEach(block => {
    block.insertAdjacentText('afterend', '\n')
  })
  return clone.textContent?.replace(/\n{3,}/g, '\n\n').trim() || ''
}

// 监听来自 sidepanel 的请求
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === MSG.GET_CURRENT_ZHIHU_ANSWER) {
    const info = extractZhihuInfo()
    sendResponse(info)
  }
  return true
})

// 发送页面信息给 background
function sendPageInfo() {
  const info = extractZhihuInfo()
  if (!info || !info.content) return
  chrome.runtime.sendMessage({
    type: MSG.CONTENT_ZHIHU_INFO,
    payload: info
  })
}

setTimeout(sendPageInfo, 2000)
