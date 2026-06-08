// 知乎 API 封装
// 与 B 站一致：通过 chrome.scripting 在真实 zhihu.com 标签页上下文(MAIN world)执行请求，
// 使 Origin/Referer/Cookie/指纹全部真实，规避知乎反爬（403/空响应）。

// ============ 在知乎页面上下文执行的自包含 worker ============
// action: 'user' | 'answers'
async function zhihuPageWorker(action, urlToken, offset) {
  try {
    const opt = { credentials: 'include', headers: { 'x-requested-with': 'fetch' } }
    if (action === 'user') {
      const inc = 'follower_count,following_count,answer_count,articles_count,description,avatar_url,headline'
      const r = await fetch('https://www.zhihu.com/api/v4/members/' + urlToken + '?include=' + inc, opt)
      return await r.json()
    }
    if (action === 'answers') {
      const inc = 'data[*].content,voteup_count,created_time,updated_time,question,excerpt,comment_count'
      const url = 'https://www.zhihu.com/api/v4/members/' + urlToken + '/answers?include=' + inc +
        '&offset=' + offset + '&limit=20&order_by=created'
      const r = await fetch(url, opt)
      return await r.json()
    }
    return { _err: '未知 action: ' + action }
  } catch (e) {
    return { _err: '页面请求异常: ' + (e && e.message ? e.message : String(e)) }
  }
}

// ============ background 侧：找/建知乎标签页并注入执行 ============
function waitTabComplete(tabId, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener)
      reject(new Error('知乎页面加载超时'))
    }, timeout)
    function listener(id, info) {
      if (id === tabId && info.status === 'complete') {
        clearTimeout(timer)
        chrome.tabs.onUpdated.removeListener(listener)
        resolve()
      }
    }
    chrome.tabs.onUpdated.addListener(listener)
  })
}

async function execInZhihuPage(action, urlToken, offset) {
  let tabs = await chrome.tabs.query({ url: '*://*.zhihu.com/*' })
  let tabId
  let createdTab = false

  if (tabs.length > 0) {
    const ready = tabs.find(t => t.status === 'complete') || tabs[0]
    tabId = ready.id
  } else {
    const tab = await chrome.tabs.create({ url: 'https://www.zhihu.com', active: false })
    tabId = tab.id
    createdTab = true
    await waitTabComplete(tabId)
    await new Promise(r => setTimeout(r, 1500))
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: zhihuPageWorker,
      args: [action, urlToken, offset ?? 0],
    })
    const result = results?.[0]?.result
    if (result?._err) throw new Error(result._err)
    return result
  } finally {
    if (createdTab) {
      try { await chrome.tabs.remove(tabId) } catch {}
    }
  }
}

// ============ 对外导出（签名不变） ============
export async function fetchZhihuUser(urlToken) {
  const data = await execInZhihuPage('user', urlToken)
  if (!data || data.error || !data.id) {
    throw new Error(`获取知乎用户失败: ${data?.error?.message || '无响应或未登录'}`)
  }
  return {
    uid: data.id,
    urlToken: data.url_token,
    platform: 'zhihu',
    name: data.name,
    avatar: data.avatar_url,
    bio: data.headline || data.description,
    follower: data.follower_count,
    following: data.following_count,
    answerCount: data.answer_count,
    articleCount: data.articles_count,
  }
}

export async function fetchZhihuAnswers(urlToken, offset = 0, limit = 20) {
  const data = await execInZhihuPage('answers', urlToken, offset)
  if (!data || data.error) {
    throw new Error(`获取知乎回答失败: ${data?.error?.message || '无响应'}`)
  }
  return {
    total: data.paging?.totals ?? 0,
    isEnd: data.paging?.is_end ?? true,
    offset: offset + (data.data?.length ?? 0),
    list: (data.data ?? []).map(a => ({
      id: String(a.id),
      platform: 'zhihu',
      title: a.question?.title ?? '未知问题',
      excerpt: a.excerpt ?? '',
      content: stripHtml(a.content ?? ''),
      rawContent: a.content ?? '',
      voteup: a.voteup_count,
      commentCount: a.comment_count,
      createdAt: (a.created_time ?? 0) * 1000,
      url: `https://www.zhihu.com/question/${a.question?.id}/answer/${a.id}`,
      questionId: a.question?.id,
    }))
  }
}

function stripHtml(html) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim()
}
