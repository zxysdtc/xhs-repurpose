// OpenAI 兼容 LLM 服务

import { storage } from '../shared/storage.js'

export async function callLLM(messages, options = {}) {
  const settings = await storage.get('settings')
  const { baseUrl, apiKey, model } = settings

  if (!apiKey) throw new Error('请先在设置中配置 API Key')
  if (!baseUrl) throw new Error('请先在设置中配置 API Base URL')

  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: options.model || model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 2000,
      stream: false,
    }),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`LLM API 错误 ${res.status}: ${errText}`)
  }

  const data = await res.json()
  return data.choices[0]?.message?.content ?? ''
}

export async function generateXhsContent(content, promptTemplate, vars) {
  const finalPrompt = buildPrompt(promptTemplate, vars)

  // 追加结构化输出指令，便于自动填入小红书各字段
  const systemPrompt = `你是小红书爆款内容创作助手。无论用户提示词如何要求，你最终都必须严格以如下 JSON 格式输出结果，不要输出任何 JSON 以外的内容、不要用 markdown 代码块包裹：
{"title": "小红书标题(20字以内,带emoji)", "body": "正文内容(分段,带emoji,不含话题标签)", "tags": ["话题1", "话题2", "话题3"]}
其中 tags 是不含#号的纯关键词数组，3-6个。`

  const result = await callLLM([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: finalPrompt },
  ])
  return parseXhsResult(result)
}

// 解析 LLM 返回为 {title, body, tags}，带多重降级
export function parseXhsResult(raw) {
  if (!raw) return { title: '', body: '', tags: [], raw: '' }
  let text = raw.trim()

  // 去掉可能的 ```json ``` 包裹
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenced) text = fenced[1].trim()

  // 尝试提取第一个 {...} JSON 对象
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (jsonMatch) {
    try {
      const obj = JSON.parse(jsonMatch[0])
      return {
        title: String(obj.title || '').trim(),
        body: String(obj.body || '').trim(),
        tags: Array.isArray(obj.tags) ? obj.tags.map(t => String(t).replace(/^#|#$/g, '').trim()).filter(Boolean) : [],
        raw,
      }
    } catch { /* 降级到启发式解析 */ }
  }

  // 启发式降级：首行作标题，正文提取 #标签#
  const lines = raw.trim().split('\n').filter(l => l.trim())
  const title = (lines[0] || '').replace(/^#+\s*/, '').slice(0, 30)
  const tags = []
  const tagRe = /#([^#\s]+)#?/g
  let m
  while ((m = tagRe.exec(raw))) tags.push(m[1])
  const body = lines.slice(1).join('\n').replace(/#[^#\s]+#?/g, '').trim()
  return { title, body: body || raw, tags, raw }
}

export async function optimizePrompt(currentPrompt) {
  const metaPrompt = `你是一个专业的 prompt 工程师。请优化以下用于生成小红书内容的提示词，使其更能产出高质量、符合小红书风格的内容。

当前提示词：
"""
${currentPrompt}
"""

请直接输出优化后的提示词，不要任何解释或说明。`

  return await callLLM([{ role: 'user', content: metaPrompt }], {
    temperature: 0.5,
  })
}

export async function testConnection() {
  const result = await callLLM([
    { role: 'user', content: '请回复"连接成功"这四个字。' }
  ], { maxTokens: 50 })
  return result
}

// 拉取 OpenAI 兼容接口的模型列表。baseUrl/apiKey 可显式传入（用于测试未保存的配置）
export async function fetchModels(baseUrl, apiKey) {
  const settings = await storage.get('settings')
  const url = (baseUrl || settings.baseUrl || '').replace(/\/$/, '')
  const key = apiKey || settings.apiKey || ''
  if (!url) throw new Error('请先填写 API Base URL')

  const res = await fetch(`${url}/models`, {
    headers: { 'Authorization': `Bearer ${key}` },
  })
  if (!res.ok) {
    const t = await res.text()
    throw new Error(`获取模型列表失败 ${res.status}: ${t.slice(0, 200)}`)
  }
  const data = await res.json()
  // 标准 OpenAI 格式 { data: [{id}] }；个别兼容接口直接返回数组
  const list = Array.isArray(data) ? data : (data.data || data.models || [])
  const ids = list.map(m => (typeof m === 'string' ? m : (m.id || m.name))).filter(Boolean)
  // 去重 + 排序
  return [...new Set(ids)].sort()
}

export function buildPrompt(template, vars) {
  let prompt = template
  for (const [key, value] of Object.entries(vars)) {
    prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value || '')
  }
  return prompt
}
