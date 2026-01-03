<template>
  <view class="trash-container">
    <!-- 邮件列表 -->
    <scroll-view 
      class="mail-list" 
      scroll-y 
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <MailItem 
        v-for="item in trashList" 
        :key="item._id" 
        :mail="item"
        :mailType="'trash'"
        :deleteDocId="deleteDocId"
        @mail-deleted="handleMailDeleted"
      />
      
      <!-- 空状态提示 -->
      <u-empty 
        v-if="!loading && trashList.length === 0" 
        mode="list" 
        icon="http://cdn.uviewui.com/uview/empty/list.png"
        text="暂无已删除邮件"
      />
      
      <!-- 加载更多提示 -->
      <u-loadmore 
        v-if="trashList.length > 0" 
        :status="loadStatus" 
        :load-text="{
          loadmore: '上拉加载更多',
          loading: '正在加载...',
          nomore: '没有更多了'
        }"
      />
    </scroll-view>
    
    <!-- 加载中提示 -->
    <u-loading-page :loading="loading" loadingText="正在加载回收站..."/>
  </view>
</template>

<script>
import MailItem from '@/components/MailItem.vue';
import { store } from '@/uni_modules/uni-id-pages/common/store.js';

const db = uniCloud.database();

export default {
  components: {
    MailItem
  },
  data() {
    return {
      trashList: [],       // 回收站列表数据
      loading: false,      // 加载状态
      refreshing: false,   // 下拉刷新状态
      loadStatus: 'loadmore', // 加载更多状态
      pageSize: 10,        // 每页数量
      currentPage: 1,      // 当前页码
      deleteDocId: null    // 回收站文档 _id
    };
  },
  onLoad() {
    if (!store.hasLogin) {
      uni.redirectTo({
        url: '/uni_modules/uni-id-pages/pages/login/login-withpwd'
      });
      return;
    }
    this.loadTrashMails();
  },
  onReachBottom() {
    this.loadMore();
  },
  methods: {
    // 加载回收站邮件列表
    async loadTrashMails() {
      if (this.loadStatus === 'nomore') return;
      
      this.loading = true;
      this.loadStatus = 'loading';
      
      try {
        const dbCmd = db.command;
        const userEmail = store.userInfo.username;
        
        // 1. 获取用户回收站记录
        const delRes = await db.collection('delete')
          .where({ user_email: userEmail })
          .get();
          
        const delDoc = delRes.result.data[0];
        if (!delDoc || !delDoc.recently_deleted.length) {
          this.trashList = [];
          this.loadStatus = 'nomore';
          return;
        }
        
        this.deleteDocId = delDoc._id;
        const mailIds = delDoc.recently_deleted;
        
        // 2. 分页获取邮件内容
        const skipCount = (this.currentPage - 1) * this.pageSize;
        const paginatedIds = mailIds.slice(skipCount, skipCount + this.pageSize);
        
        if (paginatedIds.length === 0) {
          this.loadStatus = 'nomore';
          return;
        }
        
        // 3. 查询邮件详情
        const mailRes = await db.collection('email')
          .where({ _id: dbCmd.in(paginatedIds) })
          .orderBy('updatedAt', 'desc')
          .get();
          
        // 处理数据格式，确保与MailItem组件兼容
        const formattedData = mailRes.result.data.map(item => ({
          ...item,
          date: item.updatedAt || item.createdAt,
          subject: item.subject || '无主题'
        }));
          
        this.trashList = this.currentPage === 1 
          ? formattedData 
          : [...this.trashList, ...formattedData];
          
        // 判断是否还有更多数据
        const hasMore = skipCount + this.pageSize < mailIds.length;
        this.loadStatus = hasMore ? 'loadmore' : 'nomore';
        
      } catch (err) {
        console.error('加载回收站失败:', err);
        uni.showToast({
          title: '加载失败',
          icon: 'none'
        });
        this.loadStatus = 'loadmore';
      } finally {
        this.loading = false;
        this.refreshing = false;
      }
    },
    
    // 下拉刷新
    onRefresh() {
      this.refreshing = true;
      this.currentPage = 1;
      this.loadTrashMails();
    },
    
    // 上拉加载更多
    loadMore() {
      if (this.loadStatus !== 'loadmore') return;
      this.currentPage++;
      this.loadTrashMails();
    },
    
    // 处理邮件被删除的事件
    handleMailDeleted(mailId) {
      this.trashList = this.trashList.filter(mail => mail._id !== mailId);
      
      // 如果当前页面没有数据了，尝试加载更多
      if (this.trashList.length === 0 && this.loadStatus === 'loadmore') {
        this.loadMore();
      }
    }
  }
};
</script>

<style lang="scss">
.trash-container {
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