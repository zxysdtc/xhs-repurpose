// 小红书创作平台内容脚本
// 在 creator.xiaohongshu.com/publish/* 注入悬浮面板，自动填充标题/正文/话题
// 正文是 TipTap/ProseMirror 编辑器，必须用 execCommand 走原生输入路径，不能直接改 innerHTML

const PENDING_KEY = 'pendingPublish'

// ---------- 工具：多选择器链式查找 ----------
function q(selectors) {
  for (const sel of selectors) {
    const el = document.querySelector(sel)
    if (el) return el
  }
  return null
}

function findTitleInput() {
  return q([
    'div.d-input input',
    "input[placeholder*='填写标题']",
    "input[placeholder*='标题']",
    'input.d-text',
  ])
}

function findBodyEditor() {
  return q([
    'div.tiptap.ProseMirror',
    'div.ProseMirror[contenteditable="true"]',
    'div.ql-editor[contenteditable="true"]',
    'div[contenteditable="true"]',
  ])
}

function findPublishButton() {
  const direct = q(['.publish-page-publish-btn button', '.publish-btn button', 'button.bg-red'])
  if (direct) return direct
  // 文案兜底
  const btns = Array.from(document.querySelectorAll('button'))
  return btns.find(b => b.textContent.trim() === '发布') || null
}

// ---------- 填充标题（普通 input，用 native setter） ----------
function fillTitle(el, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

// ---------- 填充正文（ProseMirror，用 execCommand 走原生路径） ----------
function fillBody(el, text) {
  el.focus()
  // 选中编辑器全部内容
  const range = document.createRange()
  range.selectNodeContents(el)
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
  // 清空已有内容
  document.execCommand('delete', false)

  // 逐段插入，段间用 insertParagraph
  const paras = text.split('\n')
  paras.forEach((p, i) => {
    if (i > 0) document.execCommand('insertParagraph', false)
    if (p) document.execCommand('insertText', false, p)
  })
}

// ---------- 组合正文 + 话题 ----------
function buildBodyText(data) {
  const tags = (data.tags || []).map(t => `#${String(t).replace(/^#|#$/g, '')}#`).join(' ')
  let body = data.body || ''
  if (tags) body += '\n\n' + tags
  return body
}

// ---------- 执行填充 ----------
async function doFill(data, panel) {
  const titleEl = findTitleInput()
  const bodyEl = findBodyEditor()

  if (!titleEl && !bodyEl) {
    setStatus(panel, '⚠️ 未找到输入框，请先上传图片进入编辑状态', '#d4380d')
    return false
  }

  if (titleEl && data.title) {
    fillTitle(titleEl, data.title)
  }
  if (bodyEl) {
    fillBody(bodyEl, buildBodyText(data))
  }

  setStatus(panel, '✅ 已填入标题和正文，请上传图片后发布', '#389e0d')
  // 填入成功后才清除待发布任务
  chrome.storage.local.remove(PENDING_KEY)

  // 自动发布
  if (data.autoPublish) {
    setStatus(panel, '✅ 已填入，3秒后自动发布…（图片需已上传）', '#389e0d')
    await new Promise(r => setTimeout(r, 3000))
    const btn = findPublishButton()
    if (btn && !btn.disabled) {
      btn.click()
      setStatus(panel, '🚀 已点击发布', '#389e0d')
    } else {
      setStatus(panel, '⚠️ 发布按钮不可用（可能未上传图片），请手动发布', '#d4380d')
    }
  }
  return true
}

// ---------- 悬浮面板 ----------
function setStatus(panel, text, color) {
  const s = panel.querySelector('.xhs-helper-status')
  if (s) { s.textContent = text; s.style.color = color || '#666' }
}

function buildPanel(data) {
  const panel = document.createElement('div')
  panel.id = 'xhs-helper-panel'
  panel.style.cssText = `
    position: fixed; right: 20px; bottom: 20px; width: 300px; z-index: 999999;
    background: #fff; border: 1px solid #ffccd5; border-radius: 12px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.15); padding: 14px; font-size: 13px;
    font-family: -apple-system, sans-serif; color: #333;
  `
  const tagsText = (data.tags || []).map(t => `#${t}`).join(' ')
  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <span style="font-weight:bold;color:#ff2442;">🌸 小红书助手 · 待发布</span>
      <span class="xhs-helper-close" style="cursor:pointer;color:#999;font-size:16px;">×</span>
    </div>
    <div style="max-height:120px;overflow-y:auto;margin-bottom:10px;background:#fafafa;border-radius:8px;padding:8px;">
      <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(data.title || '(无标题)')}</div>
      <div style="color:#666;white-space:pre-wrap;font-size:12px;">${escapeHtml((data.body || '').slice(0, 120))}${(data.body || '').length > 120 ? '…' : ''}</div>
      <div style="color:#ff2442;font-size:12px;margin-top:4px;">${escapeHtml(tagsText)}</div>
    </div>
    <div style="font-size:11px;color:#fa8c16;margin-bottom:8px;">💡 请先在页面上传图片，再点下方按钮填入文字</div>
    <button class="xhs-helper-fill" style="width:100%;padding:8px;background:#ff2442;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;">📥 一键填入标题和正文</button>
    <div class="xhs-helper-status" style="margin-top:8px;font-size:12px;color:#666;text-align:center;"></div>
  `
  panel.querySelector('.xhs-helper-close').addEventListener('click', () => panel.remove())
  panel.querySelector('.xhs-helper-fill').addEventListener('click', () => doFill(data, panel))
  return panel
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

// ---------- 入口 ----------
async function init() {
  const store = await chrome.storage.local.get(PENDING_KEY)
  const data = store[PENDING_KEY]
  if (!data) return
  // 仅处理 10 分钟内的待发布任务
  if (Date.now() - (data.ts || 0) > 10 * 60 * 1000) return

  mountPanel(data)
}

// SPA 健壮挂载：定时确保面板存在；若被框架重绘移除则自动重挂
function mountPanel(data) {
  function ensure() {
    if (document.getElementById('xhs-helper-panel')) return
    if (!document.body) return
    document.body.appendChild(buildPanel(data))
  }
  ensure()
  const timer = setInterval(ensure, 1500)
  // 60秒后停止守护（期间用户应已看到并使用面板）
  setTimeout(() => clearInterval(timer), 60000)
}

// 监听 storage 变化：若 sidepanel 在本页打开后才下发任务，也能弹出面板
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[PENDING_KEY]?.newValue) {
    const data = changes[PENDING_KEY].newValue
    if (Date.now() - (data.ts || 0) <= 10 * 60 * 1000) {
      const old = document.getElementById('xhs-helper-panel')
      if (old) old.remove()
      mountPanel(data)
    }
  }
})

init()
