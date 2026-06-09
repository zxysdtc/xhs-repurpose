// B站 API 封装
// 核心策略：通过 chrome.scripting 在真实的 bilibili.com 标签页上下文(MAIN world)执行请求，
// 这样 Origin/Referer/Cookie/浏览器指纹全部真实，最大限度绕过 B 站 -352/-799 风控。

// ============ 在 B站页面上下文执行的自包含 worker ============
// 注意：此函数会被序列化注入页面，不能引用任何外部变量，所有依赖内联。
// action: 'user' | 'videos' | 'subtitle' | 'view'
async function biliPageWorker(action, arg1, arg2, arg3) {
  // ---- 纯JS md5 (blueimp, 已验证与 crypto 一致) ----
  function md5(str) {
    function rl(n, c) { return (n << c) | (n >>> (32 - c)) }
    function au(x, y) { var l = (x & 0xFFFF) + (y & 0xFFFF), m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 0xFFFF) }
    function cmn(q, a, b, x, s, t) { return au(rl(au(au(a, q), au(x, t)), s), b) }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | ((~b) & d), a, b, x, s, t) }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & (~d)), a, b, x, s, t) }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t) }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | (~d)), a, b, x, s, t) }
    function tb(s) { var n = ((s.length + 8) >> 6) + 1, blks = new Array(n * 16).fill(0), i; for (i = 0; i < s.length; i++) blks[i >> 2] |= s.charCodeAt(i) << ((i % 4) * 8); blks[i >> 2] |= 0x80 << ((i % 4) * 8); blks[n * 16 - 2] = s.length * 8; return blks }
    function utf8(s) { return unescape(encodeURIComponent(s)) }
    var x = tb(utf8(str)), a = 1732584193, b = -271733879, c = -1732584194, d = 271733878, i
    for (i = 0; i < x.length; i += 16) {
      var oa = a, ob = b, oc = c, od = d
      a = ff(a, b, c, d, x[i], 7, -680876936); d = ff(d, a, b, c, x[i + 1], 12, -389564586); c = ff(c, d, a, b, x[i + 2], 17, 606105819); b = ff(b, c, d, a, x[i + 3], 22, -1044525330)
      a = ff(a, b, c, d, x[i + 4], 7, -176418897); d = ff(d, a, b, c, x[i + 5], 12, 1200080426); c = ff(c, d, a, b, x[i + 6], 17, -1473231341); b = ff(b, c, d, a, x[i + 7], 22, -45705983)
      a = ff(a, b, c, d, x[i + 8], 7, 1770035416); d = ff(d, a, b, c, x[i + 9], 12, -1958414417); c = ff(c, d, a, b, x[i + 10], 17, -42063); b = ff(b, c, d, a, x[i + 11], 22, -1990404162)
      a = ff(a, b, c, d, x[i + 12], 7, 1804603682); d = ff(d, a, b, c, x[i + 13], 12, -40341101); c = ff(c, d, a, b, x[i + 14], 17, -1502002290); b = ff(b, c, d, a, x[i + 15], 22, 1236535329)
      a = gg(a, b, c, d, x[i + 1], 5, -165796510); d = gg(d, a, b, c, x[i + 6], 9, -1069501632); c = gg(c, d, a, b, x[i + 11], 14, 643717713); b = gg(b, c, d, a, x[i], 20, -373897302)
      a = gg(a, b, c, d, x[i + 5], 5, -701558691); d = gg(d, a, b, c, x[i + 10], 9, 38016083); c = gg(c, d, a, b, x[i + 15], 14, -660478335); b = gg(b, c, d, a, x[i + 4], 20, -405537848)
      a = gg(a, b, c, d, x[i + 9], 5, 568446438); d = gg(d, a, b, c, x[i + 14], 9, -1019803690); c = gg(c, d, a, b, x[i + 3], 14, -187363961); b = gg(b, c, d, a, x[i + 8], 20, 1163531501)
      a = gg(a, b, c, d, x[i + 13], 5, -1444681467); d = gg(d, a, b, c, x[i + 2], 9, -51403784); c = gg(c, d, a, b, x[i + 7], 14, 1735328473); b = gg(b, c, d, a, x[i + 12], 20, -1926607734)
      a = hh(a, b, c, d, x[i + 5], 4, -378558); d = hh(d, a, b, c, x[i + 8], 11, -2022574463); c = hh(c, d, a, b, x[i + 11], 16, 1839030562); b = hh(b, c, d, a, x[i + 14], 23, -35309556)
      a = hh(a, b, c, d, x[i + 1], 4, -1530992060); d = hh(d, a, b, c, x[i + 4], 11, 1272893353); c = hh(c, d, a, b, x[i + 7], 16, -155497632); b = hh(b, c, d, a, x[i + 10], 23, -1094730640)
      a = hh(a, b, c, d, x[i + 13], 4, 681279174); d = hh(d, a, b, c, x[i], 11, -358537222); c = hh(c, d, a, b, x[i + 3], 16, -722521979); b = hh(b, c, d, a, x[i + 6], 23, 76029189)
      a = hh(a, b, c, d, x[i + 9], 4, -640364487); d = hh(d, a, b, c, x[i + 12], 11, -421815835); c = hh(c, d, a, b, x[i + 15], 16, 530742520); b = hh(b, c, d, a, x[i + 2], 23, -995338651)
      a = ii(a, b, c, d, x[i], 6, -198630844); d = ii(d, a, b, c, x[i + 7], 10, 1126891415); c = ii(c, d, a, b, x[i + 14], 15, -1416354905); b = ii(b, c, d, a, x[i + 5], 21, -57434055)
      a = ii(a, b, c, d, x[i + 12], 6, 1700485571); d = ii(d, a, b, c, x[i + 3], 10, -1894986606); c = ii(c, d, a, b, x[i + 10], 15, -1051523); b = ii(b, c, d, a, x[i + 1], 21, -2054922799)
      a = ii(a, b, c, d, x[i + 8], 6, 1873313359); d = ii(d, a, b, c, x[i + 15], 10, -30611744); c = ii(c, d, a, b, x[i + 6], 15, -1560198380); b = ii(b, c, d, a, x[i + 13], 21, 1309151649)
      a = ii(a, b, c, d, x[i + 4], 6, -145523070); d = ii(d, a, b, c, x[i + 11], 10, -1120210379); c = ii(c, d, a, b, x[i + 2], 15, 718787259); b = ii(b, c, d, a, x[i + 9], 21, -343485551)
      a = au(a, oa); b = au(b, ob); c = au(c, oc); d = au(d, od)
    }
    function rh(n) { var s = '', j; for (j = 0; j < 4; j++) s += ((n >> (j * 8 + 4)) & 0x0F).toString(16) + ((n >> (j * 8)) & 0x0F).toString(16); return s }
    return rh(a) + rh(b) + rh(c) + rh(d)
  }

  // ---- WBI 签名 ----
  const mixinKeyEncTab = [46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52]
  async function getWbiKeys() {
    const res = await fetch('https://api.bilibili.com/x/web-interface/nav', { credentials: 'include' })
    const json = await res.json()
    const img = json.data.wbi_img.img_url, sub = json.data.wbi_img.sub_url
    const imgKey = img.slice(img.lastIndexOf('/') + 1, img.lastIndexOf('.'))
    const subKey = sub.slice(sub.lastIndexOf('/') + 1, sub.lastIndexOf('.'))
    const orig = imgKey + subKey
    const mixinKey = mixinKeyEncTab.map(n => orig[n]).join('').slice(0, 32)
    return mixinKey
  }
  function encWbi(params, mixinKey) {
    params.wts = Math.round(Date.now() / 1000)
    const query = Object.keys(params).sort().map(k => {
      const v = String(params[k]).replace(/[!'()*]/g, '')
      return encodeURIComponent(k) + '=' + encodeURIComponent(v)
    }).join('&')
    return query + '&w_rid=' + md5(query + mixinKey)
  }

  // ---- 各 action 实现 ----
  try {
    if (action === 'user') {
      const mixinKey = await getWbiKeys()
      const q = encWbi({ mid: arg1, platform: 'web', web_location: '1550101', token: '', w_webid: '' }, mixinKey)
      const r = await fetch('https://api.bilibili.com/x/space/wbi/acc/info?' + q, { credentials: 'include' })
      return await r.json()
    }
    if (action === 'videos') {
      const mixinKey = await getWbiKeys()
      const params = { mid: arg1, ps: 30, pn: arg2, order: 'pubdate', platform: 'web', web_location: '1550101', dm_img_list: '[]', dm_img_str: 'V2ViR0wgMS4wIChPcGVuR0wgRVMgMi4wIENocm9taXVtKQ', dm_cover_img_str: 'QU5HTEUgKEludGVsKQ' }
      if (arg3) params.keyword = arg3 // 按关键词搜索该UP主视频
      const q = encWbi(params, mixinKey)
      const r = await fetch('https://api.bilibili.com/x/space/wbi/arc/search?' + q, { credentials: 'include' })
      return await r.json()
    }
    if (action === 'view') {
      const r = await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + arg1, { credentials: 'include' })
      return await r.json()
    }
    if (action === 'subtitle') {
      // 仅在页面上下文完成需要过风控的 view + player/v2，拿到字幕文件 URL；
      // 字幕文件本身(跨域CDN)交给 background 下载，避免页面 CSP/CORS 拦截。
      const bvid = arg1
      const vr = await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + bvid, { credentials: 'include', cache: 'no-store' })
      const vd = await vr.json()
      if (vd.code !== 0) return { _err: '获取视频信息失败(' + vd.code + '): ' + vd.message }
      // 安全校验：view 接口回显的 bvid 必须与请求一致，否则说明接口串台，报错可重试
      if (vd.data.bvid && vd.data.bvid !== bvid) {
        return { _err: '接口返回了不匹配的视频(' + vd.data.bvid + ' ≠ ' + bvid + ')，请重试' }
      }
      const cid = vd.data.cid, aid = vd.data.aid
      const pr = await fetch('https://api.bilibili.com/x/player/v2?bvid=' + bvid + '&cid=' + cid + '&aid=' + aid, { credentials: 'include', cache: 'no-store' })
      const pd = await pr.json()
      // player/v2 回显校验：返回的 bvid/aid 必须匹配
      if (pd.data && pd.data.bvid && pd.data.bvid !== bvid) {
        return { _err: 'player接口返回了不匹配的视频(' + pd.data.bvid + ' ≠ ' + bvid + ')，请重试' }
      }
      const subs = (pd.data && pd.data.subtitle && pd.data.subtitle.subtitles) || []
      if (!subs.length) return { _subtitle: { hasSubtitle: false, url: '' } }
      let pick = subs.find(s => s.lan && s.lan.indexOf('zh') === 0) || subs[0]
      let url = pick.subtitle_url
      if (url.indexOf('//') === 0) url = 'https:' + url
      return { _subtitle: { hasSubtitle: true, url, lan: pick.lan_doc } }
    }
    return { _err: '未知 action: ' + action }
  } catch (e) {
    return { _err: '页面请求异常: ' + (e && e.message ? e.message : String(e)) }
  }
}

// ============ background 侧：找/建 B站标签页并注入执行 ============
function waitTabComplete(tabId, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener)
      reject(new Error('B站页面加载超时'))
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

async function execInBiliPage(action, arg1, arg2, arg3) {
  // 复用已打开的 bilibili 标签页注入执行
  let tabs = await chrome.tabs.query({ url: '*://*.bilibili.com/*' })
  let tabId
  let createdTab = false

  if (tabs.length > 0) {
    const ready = tabs.find(t => t.status === 'complete') || tabs[0]
    tabId = ready.id
  } else {
    const tab = await chrome.tabs.create({ url: 'https://www.bilibili.com', active: false })
    tabId = tab.id
    createdTab = true
    await waitTabComplete(tabId)
    await new Promise(r => setTimeout(r, 2000)) // 等 b_lsid/_uuid 等动态cookie生成
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN', // 主世界执行，cookie/指纹/Origin 全部真实
      func: biliPageWorker,
      args: [action, arg1, arg2 ?? null, arg3 ?? null],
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
export async function fetchBilibiliUser(uid) {
  const data = await execInBiliPage('user', String(uid))
  if (!data || data.code !== 0) {
    throw new Error(`获取用户信息失败${data ? '(' + data.code + ')' : ''}: ${data?.message || '无响应'}`)
  }
  const info = data.data
  return {
    uid: String(uid),
    platform: 'bilibili',
    name: info.name,
    avatar: info.face,
    bio: info.sign,
    follower: info.fans ?? info.follower ?? 0,
    following: info.friend ?? info.following ?? 0,
    videoCount: info.archive_count ?? 0,
  }
}

export async function fetchBilibiliVideos(uid, page = 1, pageSize = 30, keyword = '') {
  const data = await execInBiliPage('videos', String(uid), page, keyword || null)
  if (!data || data.code !== 0) {
    throw new Error(`获取视频列表失败${data ? '(' + data.code + ')' : ''}: ${data?.message || '无响应'}`)
  }
  const list = data.data?.list?.vlist ?? []
  const total = data.data?.page?.count ?? 0
  return {
    total,
    page,
    pageSize,
    list: list.map(v => ({
      id: v.bvid,
      bvid: v.bvid,
      aid: v.aid,
      title: v.title,
      description: v.description,
      thumbnail: v.pic,
      duration: v.length,
      views: v.play,
      createdAt: v.created * 1000,
      url: `https://www.bilibili.com/video/${v.bvid}`,
      platform: 'bilibili',
    }))
  }
}

export async function fetchBilibiliSubtitles(bvid) {
  // 1. 页面上下文拿到字幕文件 URL（过风控）
  const data = await execInBiliPage('subtitle', bvid)
  const sub = data?._subtitle
  if (!sub) throw new Error('字幕提取失败：无响应')
  if (!sub.hasSubtitle || !sub.url) {
    return { hasSubtitle: false, text: '', subtitles: [] }
  }

  // 2. background 扩展特权下载字幕文件（hdslb CDN，跨域无碍）
  let body = []
  try {
    const res = await fetch(sub.url, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    body = json.body ?? []
  } catch (e) {
    throw new Error(`下载字幕文件失败: ${e.message}`)
  }

  const text = body
    .map(item => item.content)
    .join('。')
    .replace(/。+/g, '。')
  return {
    hasSubtitle: true,
    text,
    subtitles: body,
    lan: sub.lan,
  }
}

// 通过视频 BV 号获取作者信息（用户粘贴视频链接时自动识别账号）
export async function fetchBilibiliVideoAuthor(bvid) {
  const data = await execInBiliPage('view', bvid)
  if (!data || data.code !== 0) {
    throw new Error(`获取视频信息失败${data ? '(' + data.code + ')' : ''}: ${data?.message || '无响应'}`)
  }
  const owner = data.data.owner
  if (!owner?.mid) throw new Error('无法从视频中获取作者信息')
  return fetchBilibiliUser(owner.mid)
}
