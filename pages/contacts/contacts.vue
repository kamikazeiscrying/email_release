<template>
  <view class="contacts-container pageBg">
    <!-- 页面头部 -->
    <view class="header">
      <text class="header-title">联系人</text>
      <view class="header-subtitle">{{ contactsList.length }} 位联系人</view>
    </view>
    
    <!-- 邮件列表 -->
    <scroll-view 
      class="mail-list" 
      scroll-y 
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="list-content">
        <MailItem 
          v-for="item in contactsList" 
          :key="item._id" 
          :mail="item"
          :mailType="'contact'"
          :clickAction="'detail'"
          class="mail-item"
        />
      </view>
      
      <!-- 空状态提示 -->
      <view v-if="!loading && contactsList.length === 0" class="empty-state">
        <view class="empty-icon">📧</view>
        <text class="empty-text">还没有联系人</text>
        <text class="empty-hint">发送邮件后，收件人会出现在这里</text>
      </view>
      
      <!-- 加载更多提示 - 只显示加载中状态 -->
      <view 
        v-if="contactsList.length > 0 && loadStatus === 'loading'" 
        class="loading-more"
      >
        <u-loading-icon mode="spinner" size="24" color="#007AFF"></u-loading-icon>
        <text class="loading-text">正在加载...</text>
      </view>
    </scroll-view>
    
    <!-- 加载中提示 -->
    <u-loading-page :loading="loading" loadingText="正在加载联系人..."/>
  </view>
</template>

<script>
import MailItem from '@/components/MailItem.vue';
import { store } from '@/uni_modules/uni-id-pages/common/store.js'
const db = uniCloud.database()

export default {
  components: {
    MailItem
  },
  data() {
    return {
      contactsList: [],    // 联系人列表数据
      loading: false,      // 加载状态
      refreshing: false,   // 下拉刷新状态
      loadStatus: 'loadmore', // 加载更多状态
      pageSize: 10,        // 每页数量
      currentPage: 1       // 当前页码
    }
  },
  onLoad() {
    if (!store.hasLogin) {
      uni.redirectTo({
        url: '/uni_modules/uni-id-pages/pages/login/login-withpwd'
      })
      return
    }
    this.loadContacts()
  },
  onReachBottom() {
    this.loadMore()
  },
  methods: {
    // 加载联系人列表
    async loadContacts() {
      this.loading = true
      this.loadStatus = 'loading'
      
      try {
        // 1. 获取当前用户作为 from 发出的邮件（不限制 status）
        const res = await db.collection('email')
          .where({
            'from.email': store.userInfo.username
          })
          .field({
            'to': true, 'from': true
          })
          .get()
    
        const allEmails = res.result.data || []
        
        // 提取所有 to 字段中的 email 字符串
        const allRecipients = allEmails.flatMap(email => email.to || [])
        
        // 去重（不排除自己）
        const uniqueRecipients = [...new Set(allRecipients)].filter(r => !!r)
	
        if (uniqueRecipients.length === 0) {
          this.contactsList = []
          this.loadStatus = 'nomore'
          return
        }
    
        // 3. 根据 username 查询用户表，获取 nickname、register_date
        const userRes = await db.collection('uni-id-users')
          .where({
            username: db.command.in(uniqueRecipients)
          })
          .field({
            username: true,
            register_date: true,
            nickname: true
          })
          .get()
    
        // 4. 构造联系人数据列表，格式化为与MailItem组件兼容的格式
        this.contactsList = userRes.result.data.map(user => ({
          _id: user._id,
          username: user.username,
          nickname: user.nickname,
          fromname: user.nickname || user.username,
          date: user.register_date || new Date(),
          subject: user.username // 把 username 显示在主题字段位置
        }))
    
        this.loadStatus = 'nomore' // 一次性加载全部，无分页
      } catch (err) {
        console.error('加载联系人失败:', err)
        uni.showToast({
          title: '加载失败',
          icon: 'none'
        })
        this.loadStatus = 'loadmore'
      } finally {
        this.loading = false
        this.refreshing = false
      }
    },
    
    // 下拉刷新
    onRefresh() {
      this.refreshing = true
      this.currentPage = 1
      this.loadContacts()
    },
    
    // 上拉加载更多
    loadMore() {
      if (this.loadStatus !== 'loadmore') return
      this.currentPage++
      this.loadContacts()
    },
  }
}
</script>

<style lang="scss">
.contacts-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  position: relative;
  
  // 添加微妙的背景纹理
  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 80% 20%, rgba(255, 255, 255, 0.08) 0%, transparent 50%),
                radial-gradient(circle at 40% 80%, rgba(255, 255, 255, 0.06) 0%, transparent 50%);
    pointer-events: none;
  }
  
  .header {
    padding: 60rpx 40rpx 40rpx;
    background: transparent;
    position: relative;
    z-index: 1;
    
    .header-title {
      font-size: 56rpx;
      font-weight: 700;
      
      display: block;
      margin-bottom: 8rpx;
      text-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
    }
    
    .header-subtitle {
      font-size: 28rpx;
      
      font-weight: 400;
    }
  }
  
  .mail-list {
    flex: 1;
    height: 0;
    
    border-radius: 40rpx 40rpx 0 0;
    position: relative;
    z-index: 1;
    
    // 添加顶部阴影
    box-shadow: 0 -8rpx 32rpx rgba(0, 0, 0, 0.1);
    
    .list-content {
      padding: 40rpx 32rpx 20rpx;
      
      .mail-item {
        margin-bottom: 24rpx;
        border-radius: 16rpx;
        background: #ffffff;
        box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.06);
        border: 1rpx solid rgba(0, 0, 0, 0.04);
        overflow: hidden;
        transition: all 0.3s ease;
        
        &:hover {
          transform: translateY(-2rpx);
          box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.12);
        }
        
        &:last-child {
          margin-bottom: 0;
        }
      }
    }
  }
  
  // 空状态样式
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 120rpx 40rpx;
    
    .empty-icon {
      font-size: 120rpx;
      margin-bottom: 32rpx;
      opacity: 0.3;
    }
    
    .empty-text {
      font-size: 32rpx;
      color: #333333;
      font-weight: 500;
      margin-bottom: 16rpx;
    }
    
    .empty-hint {
      font-size: 26rpx;
      color: #999999;
      text-align: center;
      line-height: 1.5;
    }
  }
  
  // 加载更多样式
  .loading-more {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40rpx;
    
    .loading-text {
      font-size: 28rpx;
      color: #666666;
      margin-left: 16rpx;
    }
  }
}

// 响应式设计
@media (max-width: 750rpx) {
  .contacts-container {
    .header {
      padding: 50rpx 32rpx 32rpx;
      
      .header-title {
        font-size: 48rpx;
      }
      
      .header-subtitle {
        font-size: 26rpx;
      }
    }
    
    .mail-list {
      border-radius: 32rpx 32rpx 0 0;
      
      .list-content {
        padding: 32rpx 24rpx 20rpx;
        
        .mail-item {
          margin-bottom: 20rpx;
          border-radius: 12rpx;
        }
      }
    }
  }
}

// 暗色主题适配
@media (prefers-color-scheme: dark) {
  .contacts-container {
    background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
    
    .mail-list {
      background: #1a1a1a;
      
      .list-content {
        .mail-item {
          background: #2a2a2a;
          border-color: rgba(255, 255, 255, 0.1);
          box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.3);
        }
      }
    }
    
    .empty-state {
      .empty-text {
        color: #ffffff;
      }
      
      .empty-hint {
        color: #cccccc;
      }
    }
    
    .loading-more {
      .loading-text {
        color: #cccccc;
      }
    }
  }
}
</style>