<template>
  <view class="draft-container">
    <!-- 邮件列表 -->
    <scroll-view 
      class="mail-list" 
      scroll-y 
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <MailItem 
        v-for="item in draftList" 
        :key="item._id" 
        :mail="item"
        :mailType="'draft'"
        :clickAction="'edit'"
      />
      
      <!-- 空状态提示 -->
      <u-empty 
        v-if="!loading && draftList.length === 0" 
        mode="list" 
        icon="http://cdn.uviewui.com/uview/empty/list.png"
      />
      
      <!-- 加载更多提示 -->
      <u-loadmore 
        v-if="draftList.length > 0" 
        :status="loadStatus" 
        :load-text="{
          loadmore: '上拉加载更多',
          loading: '正在加载...',
          nomore: '没有更多了'
        }"
      />
    </scroll-view>
    
    <!-- 加载中提示 -->
    <u-loading-page :loading="loading" loadingText="正在加载草稿..."/>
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
      draftList: [],       // 草稿列表数据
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
    this.loadDrafts()
  },
  onReachBottom() {
    this.loadMore()
  },
  methods: {
    // 加载草稿列表
    async loadDrafts() {
      if (this.loadStatus === 'nomore') return
      
      this.loading = true
      this.loadStatus = 'loading'
      
      try {
        const res = await db.collection('email')
          .where({
            'status': 'draft',
            'from.email': store.userInfo.username
          })
          .field({
            '_id': true,
            'from': true,
            'to': true,
            'subject': true,
            'createdAt': true,
            'updatedAt': true
          })
          .orderBy('updatedAt', 'desc')
          .skip((this.currentPage - 1) * this.pageSize)
          .limit(this.pageSize)
          .get()
          
        // 处理数据格式，确保与MailItem组件兼容
        const formattedData = res.result.data.map(item => ({
          ...item,
          date: item.updatedAt || item.createdAt,
          subject: item.subject || '无主题'
        }))
          
        this.draftList = this.currentPage === 1 
          ? formattedData 
          : [...this.draftList, ...formattedData]
          
        this.loadStatus = res.result.data.length < this.pageSize ? 'nomore' : 'loadmore'
      } catch (err) {
        console.error('加载草稿失败:', err)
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
      this.loadDrafts()
    },
    
    // 上拉加载更多
    loadMore() {
      if (this.loadStatus !== 'loadmore') return
      this.currentPage++
      this.loadDrafts()
    },
  }
}
</script>

<style lang="scss">
.draft-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #f8f8f8;
  
  .mail-list {
    flex: 1;
    height: 0;
    padding: 20rpx;
    box-sizing: border-box;
  }
}
</style>