<template>
  <view class="favorite-container">
    <!-- 邮件列表 -->
    <scroll-view 
      class="mail-list" 
      scroll-y 
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <MailItem1
        v-for="item in favoriteList" 
        :key="item._id" 
        :mail="[
            4,  
            item._id,  
            {
              fromname: item.from ? item.from.name : '未知发件人',
              date: item.createdAt,
              subject: item.subject || '无主题',
              ...item
            }
          ]"
      />
      
      <!-- 空状态提示 -->
      <u-empty 
        v-if="!loading && favoriteList.length === 0" 
        mode="list" 
        icon="http://cdn.uviewui.com/uview/empty/list.png"
      />
      
      <!-- 加载更多提示 -->
      <u-loadmore 
        v-if="favoriteList.length > 0" 
        :status="loadStatus" 
        :load-text="{
          loadmore: '上拉加载更多',
          loading: '正在加载...',
          nomore: '没有更多了'
        }"
      />
    </scroll-view>
    
    <!-- 加载中提示 -->
    <u-loading-page :loading="loading" loadingText="正在加载收藏..."/>
  </view>
</template>

<script>
import { store } from '@/uni_modules/uni-id-pages/common/store.js'
import MailItem1 from '@/components/MailItem1.vue';
const db = uniCloud.database()
const dbCmd = db.command

export default {
	components: {
	  MailItem1
	},
  data() {
    return {
      favoriteList: [],    // 收藏列表数据
      loading: false,      // 加载状态
      refreshing: false,   // 下拉刷新状态
      loadStatus: 'loadmore', // 加载更多状态
      pageSize: 10,        // 每页数量
      currentPage: 1,      // 当前页码
      favoriteDocId: null  // 收藏文档ID
    }
  },
  onLoad() {
    if (!store.hasLogin) {
      uni.redirectTo({
        url: '/uni_modules/uni-id-pages/pages/login/login-withpwd'
      })
      return
    }
    this.loadFavorites()
  },
  onReachBottom() {
    this.loadMore()
  },
  methods: {
    // 加载收藏列表
    async loadFavorites() {
      if (this.loadStatus === 'nomore') return
    
      this.loading = true
      this.loadStatus = 'loading'
    
      try {
        // 1. 获取当前用户的收藏文档
        const favRes = await db.collection('favourites')
          .where({
            user_id: store.userInfo._id
          })
          .get()
    
        // 若不存在收藏文档，初始化一个空的
        if (favRes.result.data.length === 0) {
          const addRes = await db.collection('favourites').add({
            user_id: store.userInfo._id,
            user_email: store.userInfo.username,
            favorites: [],
            favorite_folders: ['默认收藏夹'],
            created_at: Date.now(),
            updated_at: Date.now()
          })
          this.favoriteDocId = addRes.result.id
          this.favoriteList = []
          this.loadStatus = 'nomore'
          return
        }
		
        const favoriteDoc = favRes.result.data[0]
        this.favoriteDocId = favoriteDoc._id
    
        const allFavoriteItems = favoriteDoc.favorites || []
		console.log(favoriteDoc)
		console.log(allFavoriteItems)
        // 所有收藏的邮件 ID
        const allFavoriteIds = allFavoriteItems.map(item => item.mail_id)
    
        // 当前页邮件 ID（分页）
        const pagedFavoriteIds = allFavoriteIds.slice(
          (this.currentPage - 1) * this.pageSize,
          this.currentPage * this.pageSize
        )
    
        console.log('分页收藏ID：', pagedFavoriteIds)
    
        if (pagedFavoriteIds.length === 0) {
          this.loadStatus = 'nomore'
          return
        }
    
        // 2. 查询邮件详情（注意有些可能已被删）
        const mailRes = await db.collection('email')
          .where({
            _id: dbCmd.in(pagedFavoriteIds)
          })
          .field({
            '_id': true,
            'from': true,
            'subject': true,
            'createdAt': true,
            'updatedAt': true
          })
          .get()
    
        // 3. 保持顺序一致，排除undefined
        const resultMap = new Map(mailRes.result.data.map(mail => [mail._id, mail]))
    
        const orderedList = pagedFavoriteIds
          .map(id => resultMap.get(id))
          .filter(mail => mail !== undefined)
    
        // 4. 合并进收藏列表
        this.favoriteList = this.currentPage === 1
          ? orderedList
          : [...this.favoriteList, ...orderedList]
    
        // 5. 更新加载状态
        this.loadStatus = pagedFavoriteIds.length < this.pageSize ? 'nomore' : 'loadmore'
    
      } catch (err) {
        console.error('加载收藏失败:', err)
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
      this.loadFavorites()
    },
    
    // 上拉加载更多
    loadMore() {
      if (this.loadStatus !== 'loadmore') return
      this.currentPage++
      this.loadFavorites()
    },
  }
}
</script>

<style lang="scss">
.favorite-container {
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