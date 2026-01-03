<template>
  <view class="mail-item" @click="handleClick">
    <view class="avatar-box" :style="{ background: getAvatarColor(displayName) }">
      <text class="avatar-text">{{ getAvatarText(displayName) }}</text>
    </view>
    <view class="info-box">
      <view class="top-row">
        <text class="from">{{ displayName }}</text>
        <text class="date" v-if="mailType !== 'trash'">{{ formattedDate }}</text>
        <text class="delete-btn" v-if="mailType === 'trash'" @click.stop="handlePermanentDelete">彻底删除</text>
      </view>
      <view class="subject">
        {{ shortSubject }}
      </view>
    </view>
  </view>
</template>

<script>
const db = uniCloud.database();

export default {
  name: "MailItem",
  props: {
    mail: {
      type: Object,
      required: true
    },
    clickAction: {
      type: String,
      default: 'detail', // 'detail' 或 'edit'
      validator: value => ['detail', 'edit'].includes(value)
    },
    mailType: {
      type: String,
      default: 'inbox', 
      validator: value => ['inbox', 'sent', 'draft', 'contact', 'trash', 'mylike'].includes(value)
    },
    recipientDisplayName: {
      type: String,
      default: '' // 预先查询好的收件人显示名称
    },
    deleteDocId: {
      type: String,
      default: '' // 回收站文档ID，用于彻底删除
    }
  },
  data() {
    return {
      recipientName: '', // 存储查询到的收件人昵称
      senderName: '', // 存储查询到的发件人昵称
      isLoadingRecipient: false,
      isLoadingSender: false
    };
  },
  computed: {
    // 获取邮件的实际类型（用于 mylike 和 trash 的逻辑判断）
    actualMailType() {
      if (this.mailType === 'contact') {
        return 'contact';
      }
      if (this.mailType === 'draft') {
        return 'draft';
      }
      
      // 对于 mylike 和 trash，需要根据邮件内容判断实际类型
      if (this.mailType === 'mylike' || this.mailType === 'trash') {
        return this.isCurrentUserSender() ? 'sent' : 'inbox';
      }
      
      return this.mailType;
    },

    formattedDate() {
      if (!this.mail.date) return '';
      const mailDate = new Date(this.mail.date);
      const now = new Date();
  
      const isSameDay =
        mailDate.getFullYear() === now.getFullYear() &&
        mailDate.getMonth() === now.getMonth() &&
        mailDate.getDate() === now.getDate();
  
      const diffTime = now - mailDate;
      const diffDays = diffTime / (1000 * 60 * 60 * 24);
      const diffYears = now.getFullYear() - mailDate.getFullYear();
  
      if (isSameDay) {
        // 今天：显示小时和分钟
        const hour = String(mailDate.getHours()).padStart(2, '0');
        const minute = String(mailDate.getMinutes()).padStart(2, '0');
        return `${hour}:${minute}`;
      } else if (diffYears >= 2) {
        return `${diffYears}年前`;
      } else {
        // 今年：显示月-日
        const month = String(mailDate.getMonth() + 1).padStart(2, '0');
        const day = String(mailDate.getDate()).padStart(2, '0');
        return `${month}-${day}`;
      }
    },

    shortSubject() {
      const maxLength = 17;
      let subject = '';
      
      if (this.actualMailType === 'contact') {
        // 联系人页面显示用户名
        subject = this.mail.username || this.mail.subject || '';
      } else if (this.mailType === 'trash') {
        // 回收站显示主题
        subject = this.mail.subject || '无主题';
      } else {
        subject = this.mail.subject || '';
      }
      
      return subject.length > maxLength
        ? subject.slice(0, maxLength) + '...'
        : subject;
    },

    displayName() {
      switch (this.actualMailType) {
        case 'sent':
        case 'draft':
          // 已发送邮件和草稿都显示收件人信息
          if (this.recipientDisplayName) {
            return this.recipientDisplayName;
          }
          return this.recipientName || this.getRecipientEmail();
          
        case 'contact':
          // 联系人显示联系人昵称或用户名
          return this.mail.nickname || this.mail.username || this.mail.fromname || '未知联系人';
          
        case 'inbox':
        default:
          // 收件箱邮件显示发件人信息
          return this.senderName || this.getSenderEmail();
      }
    },

    // 是否需要查询收件人信息
    needRecipientInfo() {
      return this.actualMailType === 'sent' || this.actualMailType === 'draft';
    },

    // 是否需要查询发件人信息
    needSenderInfo() {
      return this.actualMailType === 'inbox';
    }
  },

  mounted() {
    // 根据实际邮件类型决定查询哪些信息
    if (this.needRecipientInfo && !this.recipientDisplayName) {
      this.loadRecipientName();
    }
    
    if (this.needSenderInfo) {
      this.loadSenderName();
    }
  },

  methods: {
    // 获取收件人邮箱地址
    getRecipientEmail() {
      if (!this.mail.to) return '未知收件人';
      
      // 处理不同格式的收件人数据
      if (Array.isArray(this.mail.to)) {
        return this.mail.to[0]?.email || this.mail.to[0] || '未知收件人';
      } else if (typeof this.mail.to === 'object') {
        return this.mail.to.email || '未知收件人';
      } else if (typeof this.mail.to === 'string') {
        return this.mail.to;
      }
      
      return '未知收件人';
    },

    // 获取发件人邮箱地址
    getSenderEmail() {
      if (!this.mail.from) return this.mail.fromname || '未知发件人';
      
      // 处理不同格式的发件人数据
      if (typeof this.mail.from === 'object') {
        return this.mail.from.email || this.mail.from.name || '未知发件人';
      } else if (typeof this.mail.from === 'string') {
        return this.mail.from;
      }
      
      return this.mail.fromname || '未知发件人';
    },

    // 判断当前用户是否为发件人
    isCurrentUserSender() {
      const currentUser = uni.getStorageSync('uni-id-pages-userInfo')?.username;
      if (!currentUser) return false;
      
      if (this.mail.from) {
        if (typeof this.mail.from === 'object') {
          return this.mail.from.email === currentUser;
        } else if (typeof this.mail.from === 'string') {
          return this.mail.from === currentUser;
        }
      }
      
      return false;
    },

    // 通用的用户信息查询方法
    async queryUserInfo(email) {
      if (!email || email.includes('未知')) {
        return email;
      }

      try {
        // 从邮箱地址中提取用户名（@符号前的部分）
        const username = email.split('@')[0];
        
        // 查询 uni-id-users 表
        const res = await db.collection('uni-id-users')
          .where({
            username: username
          })
          .field({
            nickname: true,
            username: true
          })
          .limit(1)
          .get();

        if (res.result.data && res.result.data.length > 0) {
          const userInfo = res.result.data[0];
          // 如果找到用户且有昵称，使用昵称；否则使用用户名
          return userInfo.nickname || userInfo.username || email;
        } else {
          // 如果没有找到匹配的用户，使用邮箱地址
          return email;
        }
      } catch (error) {
        console.error('查询用户信息失败:', error);
        // 查询失败时使用邮箱地址
        return email;
      }
    },

    // 查询发件人昵称
    async loadSenderName() {
      if (this.isLoadingSender) return;
      
      const senderEmail = this.getSenderEmail();
      this.isLoadingSender = true;
      
      try {
        this.senderName = await this.queryUserInfo(senderEmail);
      } finally {
        this.isLoadingSender = false;
      }
    },
    
    // 查询收件人昵称
    async loadRecipientName() {
      if (this.isLoadingRecipient) return;
      
      const recipientEmail = this.getRecipientEmail();
      this.isLoadingRecipient = true;
      
      try {
        this.recipientName = await this.queryUserInfo(recipientEmail);
      } finally {
        this.isLoadingRecipient = false;
      }
    },

    // 彻底删除邮件
    async handlePermanentDelete() {
      try {
        const res = await uni.showModal({
          title: '确认删除',
          content: '确定要彻底删除这封邮件吗？删除后无法恢复',
          confirmText: '删除',
          confirmColor: '#e74c3c',
          cancelText: '取消'
        });
        
        if (!res.confirm) {
          return; // 用户点击了取消
        }
        
        if (!this.deleteDocId) {
          uni.showToast({ title: '删除失败：缺少必要参数', icon: 'none' });
          return;
        }
        
        // 1. 获取当前 delete 文档
        const docRes = await db.collection('delete').doc(this.deleteDocId).get();
        const doc = docRes.result.data[0];
        
        if (!doc) throw new Error('回收站数据不存在');
        
        // 2. 修改两个字段
        const newRecentlyDeleted = (doc.recently_deleted || []).filter(id => id !== this.mail._id);
        const newPermanentlyDeleted = [...(doc.permanently_deleted || []), this.mail._id];
        
        // 3. 提交修改
        await db.collection('delete').doc(this.deleteDocId).update({
          recently_deleted: newRecentlyDeleted,
          permanently_deleted: newPermanentlyDeleted
        });
        
        // 4. 通知父组件更新列表
        this.$emit('mail-deleted', this.mail._id);
        
        uni.showToast({ title: '已彻底删除', icon: 'none' });
        
      } catch (err) {
        console.error('彻底删除失败:', err);
        uni.showToast({ title: '删除失败', icon: 'none' });
      }
    },

    // 统一的点击处理函数
    handleClick() {
      if (this.clickAction === 'edit') {
        this.goOtherPage();
      } else if (this.actualMailType === 'contact') {
        this.goToNewMail();
      } else if (this.mailType === 'trash') {
        // 回收站邮件点击跳转到详情页面
        this.goToDetail();
      } else {
        this.goToDetail();
      }
    },

    // 获取头像文字（取显示名称首字符）
    getAvatarText(name) {
      if (!name) return '?';
      return name.charAt(0).toUpperCase();
    },
    
    // 根据显示名称生成唯一的头像背景颜色
    getAvatarColor(name) {
      if (!name) return 'linear-gradient(135deg, #999 0%, #666 100%)';
      
      // 预定义的渐变色方案数组
      const colorSchemes = [
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', // 蓝紫渐变
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', // 粉红渐变
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', // 蓝青渐变
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', // 绿青渐变
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', // 粉黄渐变
        'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)', // 青粉渐变
        'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)', // 粉色渐变
        'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)', // 紫粉渐变
        'linear-gradient(135deg, #fad0c4 0%, #ffd1ff 100%)', // 橙粉渐变
        'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)', // 黄橙渐变
        'linear-gradient(135deg, #ff8a80 0%, #ea4c89 100%)', // 红粉渐变
        'linear-gradient(135deg, #8fd3f4 0%, #84fab0 100%)', // 蓝绿渐变
        'linear-gradient(135deg, #ceb3ff 0%, #a8c8ec 100%)', // 紫蓝渐变
        'linear-gradient(135deg, #fdbb2d 0%, #22c1c3 100%)', // 黄青渐变
        'linear-gradient(135deg, #ee9ca7 0%, #ffdde1 100%)', // 玫瑰渐变
        'linear-gradient(135deg, #ff6b6b 0%, #feca57 100%)', // 红黄渐变
        'linear-gradient(135deg, #74b9ff 0%, #0984e3 100%)', // 蓝色渐变
        'linear-gradient(135deg, #fd79a8 0%, #fdcb6e 100%)', // 粉橙渐变
        'linear-gradient(135deg, #6c5ce7 0%, #a29bfe 100%)', // 紫色渐变
        'linear-gradient(135deg, #55efc4 0%, #81ecec 100%)', // 绿青渐变
      ];
      
      // 使用显示名称生成一个哈希值
      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        const char = name.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // 转换为32位整数
      }
      
      // 将哈希值转换为正数，并取模来选择颜色方案
      const index = Math.abs(hash) % colorSchemes.length;
      return colorSchemes[index];
    },
    
    // 跳转到编辑页面
    goOtherPage() {
      uni.navigateTo({
        url: `/pages/edit/edit?id=${this.mail._id}`
      });
    },
    
    // 跳转到详情页面
    goToDetail() {
      const mailData = encodeURIComponent(JSON.stringify(this.mail));
      uni.navigateTo({
          url: `/pages/emaildetail/emaildetail?mail=${mailData}&mailType=${this.mailType}`
        });	
    },
    
    // 跳转到新邮件页面（联系人点击）
    goToNewMail() {
      uni.navigateTo({
        url: `/pages/edit/edit?to=${this.mail.username}`
      });
    }
  }
};
</script>

<style scoped>
	.delete-btn {
	  font-size: 14px;
	  color: #e74c3c;
	  padding: 5px 10px;
	  border: 1px solid #e74c3c;
	  border-radius: 4px;
	  background-color: #fff;
	}
.mail-item {
  display: flex;
  padding: 24rpx;
  margin: 20rpx;
  border-radius: 16rpx;
  background-color: #ffffff;
  box-shadow: 0 4rpx 8rpx rgba(0, 0, 0, 0.05);
  align-items: center;
  transition: transform 0.2s;
}
.mail-item:active {
  transform: scale(0.98);
}
.avatar-box {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 24rpx;
  flex-shrink: 0;
  /* 移除了固定的背景色，现在通过 :style 动态设置 */
}
.avatar-text {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  text-shadow: 0 1rpx 2rpx rgba(0, 0, 0, 0.1);
}
.icon {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
}
.info-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
}
.top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8rpx;
}
.from {
  font-weight: 600;
  font-size: 32rpx;
  color: #333;
}
.date {
  font-size: 26rpx;
  color: #aaa;
  flex-shrink: 0;
  margin-left: 16rpx;
}
.subject {
  font-size: 28rpx;
  color: #555;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>