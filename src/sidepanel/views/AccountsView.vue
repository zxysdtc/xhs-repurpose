<template>
  <div style="padding: 16px;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
      <span style="font-size: 13px; color: #666;">账号管理</span>
      <a-button type="primary" size="small" @click="showAdd = true">+ 添加</a-button>
    </div>

    <div v-if="accountsStore.accounts.length === 0" style="text-align: center; padding: 32px 0; color: #999; font-size: 13px;">
      <p>暂无账号</p>
      <p style="font-size: 12px;">点击"添加"按钮添加知乎或B站账号</p>
    </div>

    <div v-for="account in accountsStore.accounts" :key="`${account.platform}-${account.uid}`" style="margin-bottom: 8px; border: 1px solid #f0f0f0; border-radius: 8px; padding: 12px;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <a-avatar :src="account.avatar" :size="36" />
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ account.name }}</div>
          <div style="font-size: 11px; color: #999; display: flex; gap: 8px; margin-top: 2px;">
            <span :style="{ color: account.platform === 'bilibili' ? '#00a1d6' : '#0084ff' }">
              {{ account.platform === 'bilibili' ? '📺 B站' : '💬 知乎' }}
            </span>
            <span v-if="account.follower">粉丝 {{ formatNum(account.follower) }}</span>
          </div>
        </div>
        <div style="display: flex; gap: 4px;">
          <a-button size="small" @click="browseAccount(account)">浏览</a-button>
          <a-button size="small" danger @click="removeAccount(account)">删除</a-button>
        </div>
      </div>
    </div>

    <!-- 添加账号弹窗 -->
    <a-modal v-model:open="showAdd" title="添加账号" :footer="null" :width="320">
      <a-form layout="vertical" :model="addForm" @finish="handleAdd">
        <a-form-item label="平台" name="platform" :rules="[{ required: true }]">
          <a-radio-group v-model:value="addForm.platform">
            <a-radio value="bilibili">📺 B站</a-radio>
            <a-radio value="zhihu">💬 知乎</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item
          :label="addForm.platform === 'bilibili' ? 'UID 或主页链接' : 'URL Token 或主页链接'"
          name="identifier"
          :rules="[{ required: true, message: '请输入账号信息' }]"
        >
          <a-input
            v-model:value="addForm.identifier"
            :placeholder="addForm.platform === 'bilibili' ? '如: 12345678 或 space.bilibili.com/12345678' : '如: abc-def 或 zhihu.com/people/abc-def'"
          />
        </a-form-item>
        <a-form-item>
          <a-button type="primary" html-type="submit" block :loading="accountsStore.loading">
            添加账号
          </a-button>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { useAccountsStore } from '../stores/accounts.js'

const router = useRouter()
const accountsStore = useAccountsStore()
const showAdd = ref(false)
const addForm = ref({ platform: 'bilibili', identifier: '' })

onMounted(() => accountsStore.load())

async function handleAdd() {
  try {
    await accountsStore.addAccount(addForm.value.platform, addForm.value.identifier)
    message.success('账号添加成功')
    showAdd.value = false
    addForm.value = { platform: 'bilibili', identifier: '' }
  } catch (e) {
    message.error(e.message)
  }
}

async function removeAccount(account) {
  await accountsStore.removeAccount(account.uid, account.platform)
  message.success('已删除')
}

function browseAccount(account) {
  router.push({ path: '/browse', query: { uid: account.uid, platform: account.platform } })
}

function formatNum(n) {
  if (n >= 10000) return (n / 10000).toFixed(1) + 'w'
  return n
}
</script>
