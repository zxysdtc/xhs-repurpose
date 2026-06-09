// chrome.storage.local 的 Promise 封装

const DEFAULT_DATA = {
  accounts: [],
  contents: [],
  defaultPromptId: 'default',
  prompts: [
    {
      id: 'default',
      name: '默认小红书风格',
      content: `请将以下{platform}内容转化为小红书风格的帖子。

原始内容标题：{title}
作者：{author}
原始内容：
{content}

要求：
1. 标题吸引眼球，带emoji，20字以内
2. 正文分段清晰，每段加emoji装饰
3. 语言活泼有趣，符合小红书受众（18-35岁女性为主）
4. 配3-6个相关话题标签
5. 正文字数控制在500字以内`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    {
      id: 'faithful-tone',
      name: '忠实原作语调',
      content: `请将以下{platform}内容改写为一篇可发布的图文笔记，核心要求是【尽可能保留原作者的语调、口吻和表达风格】，而不是套用小红书的网红腔。

原始内容标题：{title}
作者：{author}
原始内容：
{content}

具体要求：
1. 保留原作者的语气特征：如果原作克制理性，就保持克制理性；如果原作幽默犀利，就保持幽默犀利；如果原作温和娓娓道来，就保持温和。不要强行加感叹号、不要堆砌emoji、不要用"姐妹们""家人们""谁懂啊"这类小红书套话。
2. 保留原作的核心观点、关键论据和独特表达，不要稀释或曲解作者本意。
3. 标题忠实概括原作主旨，可以适度凝练但不夸张化、不做标题党。
4. 正文做适度分段以便手机阅读，但段落节奏、用词偏好尽量贴近原作。emoji 仅在原作本身就轻松活泼时少量使用，否则不用。
5. 话题标签选取与内容真正相关的关键词，3-5个即可。
6. 如果原文是视频字幕（口语化、有冗余），请整理为通顺书面表达，但保留作者的核心说法和语气，不要改写成另一种风格。`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
  ],
  settings: {
    // 顶层字段镜像「当前激活配置」，供 llm-service 直接读取（保持兼容）
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    autoPublish: false,
    // 多套 API 配置
    profiles: [
      { id: 'default', name: '默认配置', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
    ],
    activeProfileId: 'default',
  },
  generated: [],
}

export const storage = {
  async get(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get(key, (result) => {
        if (key) {
          resolve(result[key] ?? DEFAULT_DATA[key])
        } else {
          resolve(result)
        }
      })
    })
  },

  async set(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, resolve)
    })
  },

  async getAll() {
    return new Promise((resolve) => {
      chrome.storage.local.get(null, (result) => {
        resolve({ ...DEFAULT_DATA, ...result })
      })
    })
  },

  async update(key, updater) {
    const current = await this.get(key)
    const updated = updater(current)
    await this.set(key, updated)
    return updated
  },

  async initDefaults() {
    const data = await this.getAll()
    const toSet = {}
    for (const [key, val] of Object.entries(DEFAULT_DATA)) {
      if (data[key] === undefined) {
        toSet[key] = val
      }
    }
    // 为已安装用户补全缺失的内置提示词模板（按 id 比对，不覆盖用户已改内容）
    const existing = Array.isArray(data.prompts) ? data.prompts : []
    if (existing.length > 0) {
      const existingIds = new Set(existing.map(p => p.id))
      const missing = DEFAULT_DATA.prompts.filter(p => !existingIds.has(p.id))
      if (missing.length > 0) {
        toSet.prompts = [...existing, ...missing]
      }
    }
    // 迁移：旧版单配置 settings（无 profiles）→ 生成一个默认 profile
    if (data.settings && !Array.isArray(data.settings.profiles)) {
      const s = data.settings
      const prof = {
        id: 'default',
        name: '默认配置',
        baseUrl: s.baseUrl || 'https://api.openai.com/v1',
        apiKey: s.apiKey || '',
        model: s.model || 'gpt-4o-mini',
      }
      toSet.settings = {
        ...s,
        profiles: [prof],
        activeProfileId: 'default',
      }
    }
    if (Object.keys(toSet).length > 0) {
      await new Promise((resolve) => chrome.storage.local.set(toSet, resolve))
    }
  }
}
