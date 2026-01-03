<template>
	<view class="mail-item" @click="goOtherPage">
		<view class="avatar-box" :style="{ background: getAvatarColor(mailData.fromname) }">
			<text class="avatar-text">{{ getAvatarText(mailData.fromname) }}</text>
		</view>
		<view class="info-box">
			<view class="top-row">
				<text class="from">{{ mailData.fromname }}</text>
				<text class="date">{{ formattedDate }}</text>
			</view>
			<view class="subject">
				{{ shortSubject }}
			</view>
		</view>
	</view>
</template>

<script>
	export default {
		name: "MailItem",
		props: {
			mail: {
				type: Array,
				required: true,
				validator: value => {
					return Array.isArray(value) && value.length >= 3 &&
						typeof value[0] === 'number' &&
						typeof value[1] === 'string'
				}
			}
		},
		computed: {
			// 提取邮件数据对象以便于访问
			mailData() {
				return this.mail[2] || {}
			},
			formattedDate() {
				if (!this.mailData.date) return '';
				const mailDate = new Date(this.mailData.date);
				const now = new Date();

				const isSameDay =
					mailDate.getFullYear() === now.getFullYear() &&
					mailDate.getMonth() === now.getMonth() &&
					mailDate.getDate() === now.getDate();

				const diffTime = now - mailDate;
				const diffDays = diffTime / (1000 * 60 * 60 * 24);
				const diffYears = now.getFullYear() - mailDate.getFullYear();

				if (isSameDay) {
					const hour = String(mailDate.getHours()).padStart(2, '0');
					const minute = String(mailDate.getMinutes()).padStart(2, '0');
					return `${hour}:${minute}`;
				} else if (diffYears >= 2) {
					return `${diffYears}年前`;
				} else {
					const month = String(mailDate.getMonth() + 1).padStart(2, '0');
					const day = String(mailDate.getDate()).padStart(2, '0');
					return `${month}-${day}`;
				}
			},
			shortSubject() {
				const maxLength = 17;
				const subject = this.mailData.subject || '';
				return subject.length > maxLength ?
					subject.slice(0, maxLength) + '...' :
					subject;
			}
		},
		methods: {
			getAvatarText(name) {
				if (!name) return '?';
				return name.charAt(0).toUpperCase();
			},

			getAvatarColor(name) {
				if (!name) return 'linear-gradient(135deg, #999 0%, #666 100%)';

				const colorSchemes = [
					'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
					'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
					'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
					'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
					'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
					'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
					'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
					'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
					'linear-gradient(135deg, #fad0c4 0%, #ffd1ff 100%)',
					'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
					'linear-gradient(135deg, #ff8a80 0%, #ea4c89 100%)',
					'linear-gradient(135deg, #8fd3f4 0%, #84fab0 100%)',
					'linear-gradient(135deg, #ceb3ff 0%, #a8c8ec 100%)',
					'linear-gradient(135deg, #fdbb2d 0%, #22c1c3 100%)',
					'linear-gradient(135deg, #ee9ca7 0%, #ffdde1 100%)',
					'linear-gradient(135deg, #ff6b6b 0%, #feca57 100%)',
					'linear-gradient(135deg, #74b9ff 0%, #0984e3 100%)',
					'linear-gradient(135deg, #fd79a8 0%, #fdcb6e 100%)',
					'linear-gradient(135deg, #6c5ce7 0%, #a29bfe 100%)',
					'linear-gradient(135deg, #55efc4 0%, #81ecec 100%)',
				];

				let hash = 0;
				for (let i = 0; i < name.length; i++) {
					const char = name.charCodeAt(i);
					hash = ((hash << 5) - hash) + char;
					hash = hash & hash;
				}

				const index = Math.abs(hash) % colorSchemes.length;
				return colorSchemes[index];
			},

			goOtherPage() {
				const id = this.mail[1]; // 获取元组中的ID
				if (this.mail[0] == 1) {
					//草稿箱使用组件
					uni.navigateTo({
						url: `/pages/edit/edit?id=${id}`
					});
				} else if (this.mail[0] == 2) {
					//郑彦翔方面复用组件
					const mailData = encodeURIComponent(JSON.stringify(this.mail));
					uni.navigateTo({
						url: `/pages/emaildetail/emaildetail?mail=${mailData}`
					});
				}else if (this.mail[0] == 3){
					//联系人使用组件
					uni.navigateTo({
						url: `/pages/edit/edit?username=${id}`
					});
				}
				else if (this.mail[0] == 4){
					console.log(id)
					uni.navigateTo({
						url: `/pages/emaildetail1/emaildetail1?_id=${id}`
					});
				}
			}
		}
	};
</script>

<style scoped>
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
	}

	.avatar-text {
		color: #ffffff;
		font-size: 32rpx;
		font-weight: 600;
		text-shadow: 0 1rpx 2rpx rgba(0, 0, 0, 0.1);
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