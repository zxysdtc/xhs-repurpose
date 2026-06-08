<template>
  <a-config-provider :theme="{ token: { colorPrimary: '#ff2442' } }">
    <a-layout style="height: 100vh; min-width: 360px;">
      <!-- 顶部标题 -->
      <a-layout-header style="height: 48px; line-height: 48px; background: #ff2442; padding: 0 16px; display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 18px;">🌸</span>
        <span style="color: white; font-weight: bold; font-size: 14px;">小红书内容助手</span>
      </a-layout-header>

      <a-layout style="flex: 1; overflow: hidden;">
        <!-- 左侧导航 -->
        <a-layout-sider
          width="56"
          style="background: #fafafa; border-right: 1px solid #f0f0f0; overflow: hidden;"
        >
          <a-menu
            v-model:selectedKeys="selectedKeys"
            mode="inline"
            :inline-collapsed="true"
            style="height: 100%; border-right: none; background: transparent;"
            @click="handleMenuClick"
          >
            <a-menu-item key="/dashboard">
              <template #icon><home-outlined /></template>
              首页
            </a-menu-item>
            <a-menu-item key="/accounts">
              <template #icon><user-outlined /></template>
              账号
            </a-menu-item>
            <a-menu-item key="/browse">
              <template #icon><unordered-list-outlined /></template>
              浏览
            </a-menu-item>
            <a-menu-item key="/generate">
              <template #icon><edit-outlined /></template>
              生成
            </a-menu-item>
            <a-menu-item key="/prompts">
              <template #icon><bulb-outlined /></template>
              提示词
            </a-menu-item>
            <a-menu-item key="/history">
              <template #icon><history-outlined /></template>
              历史
            </a-menu-item>
            <a-menu-item key="/settings">
              <template #icon><setting-outlined /></template>
              设置
            </a-menu-item>
          </a-menu>
        </a-layout-sider>

        <!-- 主内容区 -->
        <a-layout-content style="overflow-y: auto; background: white;">
          <router-view />
        </a-layout-content>
      </a-layout>
    </a-layout>
  </a-config-provider>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {
  HomeOutlined, UserOutlined, UnorderedListOutlined,
  EditOutlined, BulbOutlined, SettingOutlined, HistoryOutlined
} from '@ant-design/icons-vue'

const router = useRouter()
const route = useRoute()
const selectedKeys = ref([route.path])

watch(() => route.path, (path) => {
  selectedKeys.value = [path]
})

function handleMenuClick({ key }) {
  router.push(key)
}
</script>
