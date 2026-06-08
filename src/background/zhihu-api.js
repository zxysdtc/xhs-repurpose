// 知乎 API 封装

async function getZhihuCookies() {
  return new Promise((resolve) => {
    chrome.cookies.getAll({ domain: '.zhihu.com' }, (cookies) => {
      const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ')
      resolve(cookieStr)
    })
  })
}

const ZHIHU_HEADERS = async () => ({
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': 'https://www.zhihu.com',
  'Cookie': await getZhihuCookies(),
  'x-requested-with': 'fetch',
})

export async function fetchZhihuUser(urlToken) {
  const headers = await ZHIHU_HEADERS()
  const res = await fetch(
    `https://www.zhihu.com/api/v4/members/${urlToken}?include=follower_count,following_count,answer_count,articles_count,description,avatar_url`,
    { headers }
  )
  if (!res.ok) throw new Error(`获取知乎用户失败: ${res.status}`)
  const data = await res.json()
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
  const headers = await ZHIHU_HEADERS()
  const include = 'data[*].content,voteup_count,created_time,updated_time,question,excerpt,comment_count'
  const res = await fetch(
    `https://www.zhihu.com/api/v4/members/${urlToken}/answers?include=${include}&offset=${offset}&limit=${limit}&order_by=created`,
    { headers }
  )
  if (!res.ok) throw new Error(`获取知乎回答失败: ${res.status}`)
  const data = await res.json()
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
