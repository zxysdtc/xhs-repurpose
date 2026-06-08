import { defineStore } from 'pinia'
import { ref } from 'vue'
import { storage } from '../../shared/storage.js'
import { MSG } from '../../shared/messages.js'

export const useAccountsStore = defineStore('accounts', () => {
  const accounts = ref([])
  const loading = ref(false)

  async function load() {
    accounts.value = await storage.get('accounts')
  }

  async function addAccount(platform, identifier) {
    loading.value = true
    try {
      let userInfo
      if (platform === 'bilibili') {
        // 支持视频链接：先从视频解析出作者
        const bvid = extractBilibiliBvid(identifier)
        if (bvid) {
          userInfo = await sendMsg(MSG.FETCH_BILIBILI_VIDEO_AUTHOR, { bvid })
        } else {
          const uid = extractBilibiliUid(identifier)
          userInfo = await sendMsg(MSG.FETCH_BILIBILI_USER, { uid })
        }
      } else {
        const urlToken = extractZhihuToken(identifier)
        userInfo = await sendMsg(MSG.FETCH_ZHIHU_USER, { urlToken })
      }

      const account = {
        ...userInfo,
        addedAt: Date.now(),
      }

      accounts.value = await storage.update('accounts', list => {
        const exists = list.findIndex(a => a.uid === account.uid && a.platform === account.platform)
        if (exists >= 0) {
          list[exists] = account
          return list
        }
        return [...list, account]
      })
      return account
    } finally {
      loading.value = false
    }
  }

  async function removeAccount(uid, platform) {
    accounts.value = await storage.update('accounts', list =>
      list.filter(a => !(a.uid === uid && a.platform === platform))
    )
  }

  return { accounts, loading, load, addAccount, removeAccount }
})

function extractBilibiliBvid(input) {
  const match = input.match(/(BV[0-9A-Za-z]{8,12})/)
  return match ? match[1] : null
}

function extractBilibiliUid(input) {
  const match = input.match(/space\.bilibili\.com\/(\d+)/)
  if (match) return match[1]
  if (/^\d+$/.test(input.trim())) return input.trim()
  throw new Error('无法识别B站UID，请输入纯数字UID、主页链接或视频链接')
}

function extractZhihuToken(input) {
  const match = input.match(/zhihu\.com\/people\/([^/?]+)/)
  if (match) return match[1]
  if (/^[a-zA-Z0-9_-]+$/.test(input.trim())) return input.trim()
  throw new Error('无法识别知乎标识，请输入 url_token 或主页链接')
}

async function sendMsg(type, payload) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type, payload }, (response) => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message))
      else if (response?.error) reject(new Error(response.error))
      else resolve(response)
    })
  })
}
