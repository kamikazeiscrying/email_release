<template>
	<view class="container pageBg">
		<view class="top-section">
			<view class="edit" @click="goEdit">
				<text class="iconfont icon-a-21-xiugai"></text>
			</view>
			<!-- 搜索栏 -->
			<view class="search-wrapper">
				<text class="search-label">邮箱</text>
				<view class="search-bar" @tap="onSearchTap">
					<image src="/static/images/search.png" class="search-icon"></image>
					<text class="placeholder">搜索</text>
				</view>
			</view>

			<!-- 海报轮播 -->
			<swiper class="banner-swiper" autoplay circular interval="4000" duration="600">
				<swiper-item v-for="(banner, index) in banners" :key="index">
					<image :src="banner" mode="aspectFill" class="banner-image"></image>
				</swiper-item>
			</swiper>

			<!-- 公告栏 -->
			<view class="notice-bar-a">
				<uni-icons type="sound" size="20" color="#ff9900" class="notice-icon-a"></uni-icons>
				<text class="notice-title-a">公告</text>

				<swiper class="notice-swiper" vertical autoplay circular interval="3000" duration="500">
					<swiper-item v-for="(msg, index) in notices" :key="index">
						<text class="notice-text-a">{{ msg }}</text>
					</swiper-item>
				</swiper>

				<uni-icons type="right" size="18" color="#888" class="notice-arrow-a"></uni-icons>
			</view>
		</view>
		<!-- 收件箱 / 已发送 -->
		<view class="topnavWrapper">
			<view class="topnav">
				<u-tabs :list="navlist" :activeStyle="{
                  color: '#333',
                  fontWeight: 'bold',
                  transform: 'scale(1.08)'
                }" :inactiveStyle="{
                  color: '#888',
                  transform: 'scale(1)'
                }" @click="clickNav"></u-tabs>
			</view>
			<view class="date">
				<uni-icons type="calendar" size="18" color="#28B389"></uni-icons>
				<view class="text">
					<uni-dateformat :date="Date.now()" format="dd日"></uni-dateformat>
				</view>
			</view>
		</view>

		<!-- 骨架屏 -->
		<view v-if="isLoading" class="skeleton-wrapper">
			<view class="skeleton-item" v-for="n in 5" :key="n">
				<view class="skeleton-avatar"></view>
				<view class="skeleton-content">
					<view class="skeleton-line short"></view>
					<view class="skeleton-line"></view>
					<view class="skeleton-line"></view>
				</view>
			</view>
		</view>

		<view v-else>
			<view v-if="filteredMails.length">
				<MailItem v-for="(mail, index) in filteredMails" :key="index" :mail="mail"
					:mailType="activeTab === 0 ? 'inbox' : 'sent'" :recipientDisplayName="mail.recipientDisplayName"
					clickAction="detail" />
			</view>
			<view v-else class="no-data">
				<text>{{ activeTab === 0 ? '暂无收件箱邮件' : '暂无已发送邮件' }}</text>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		fetchEmailsFromQQ
	} from '@/utils/api.js';
	import MailItem from '@/components/MailItem.vue';
	import {
		store
	} from '@/uni_modules/uni-id-pages/common/store.js';

	const db = uniCloud.database();

	export default {
		components: {
			MailItem
		},
		data() {
			return {
				notices: [
					'欢迎使用智能邮箱系统，请及时查看新邮件！',
					'系统已升级，支持附件预览功能。',
					'绑定QQ邮箱可自动同步收件数据。',
					'记得定期清理垃圾邮件，节省空间。'
				],
				deletedEmails: [],
				mails: {
					inbox: [],
					sent: []
				},
				isLoading: true,
				activeTab: 0,
				navlist: [{
						name: '收件箱'
					},
					{
						name: '已发送'
					}
				],
				banners: [
					'/static/images/poster1.png',
					'/static/images/poster2.png',
					'/static/images/poster3.png'
				]
			};
		},
		computed: {
			filteredMails() {
				const mails = this.activeTab === 0 ? this.mails.inbox : this.mails.sent;
				return mails.filter(mail => {
					if (this.activeTab === 0) {
						// 收件箱邮件：如果有_id则用_id，否则用删除标识
						const deleteId = mail._id || this.generateDeleteId(mail);
						return !this.deletedEmails.includes(deleteId);
					} else {
						// 已发送邮件：直接使用 _id
						return !this.deletedEmails.includes(mail._id);
					}
				});
			}
		},
		onReady() {
			this.loadInboxEmails();
		},
		onPullDownRefresh() {
			if (this.activeTab === 0) {
				this.loadInboxEmails().finally(() => uni.stopPullDownRefresh());
			} else {
				this.loadSentEmails().finally(() => uni.stopPullDownRefresh());
			}
		},
		methods: {
			generateDeleteId(mail) {
				return `inbox_${store.userInfo?.username}_${new Date(mail.date).getTime()}_${mail.subject || 'no_subject'}`;
			},

			async loadDeletedEmails() {
				try {
					if (!store.hasLogin || !store.userInfo?.username) {
						return;
					}

					const userEmail = store.userInfo.username;
					const deleteRes = await db.collection('delete')
						.where({
							'user_email': userEmail
						})
						.field({
							'recently_deleted': true,
							'permanently_deleted': true,
						})
						.get();

					if (deleteRes.result.data.length > 0) {
						this.deletedEmails = deleteRes.result.data[0].recently_deleted + deleteRes.result.data[0]
							.permanently_deleted || [];
					} else {
						this.deletedEmails = [];
					}
				} catch (error) {
					console.error('加载已删除邮件列表失败:', error);
					this.deletedEmails = [];
				}
			},

			// 匹配收件箱邮件与数据库中的邮件记录
			async matchInboxEmailsWithDatabase(inboxMails) {
				try {
					if (!store.userInfo?.username || !inboxMails.length) {
						return inboxMails;
					}

					// 查询数据库中发送给当前用户的邮件
					const dbEmailsRes = await db.collection('email')
						.where({
							'to': store.userInfo.username,
							'status': db.command.neq('draft')
						})
						.field({
							'_id': true,
							'subject': true,
							'createdAt': true,
							'from': true,
							'to': true
						})
						.get();

					const dbEmails = dbEmailsRes.result.data;

					// 为每个收件箱邮件匹配数据库记录
					const matchedMails = inboxMails.map(inboxMail => {
						// 尝试根据主题和时间匹配邮件
						const matchedDbMail = dbEmails.find(dbMail => {
							const subjectMatch = (dbMail.subject || '').trim() === (inboxMail
								.subject || '').trim();

							const inboxTime = new Date(inboxMail.date).getTime();
							const dbTime = new Date(dbMail.createdAt).getTime();
							const timeDiff = Math.abs(inboxTime - dbTime);
							const timeMatch = timeDiff <= 5 * 60 * 1000; // 5分钟内

							return subjectMatch && timeMatch;
						});

						// 如果找到匹配的数据库记录，添加_id
						if (matchedDbMail) {
							return {
								...inboxMail,
								_id: matchedDbMail._id,
								matchedFromDb: true
							};
						}

						return {
							...inboxMail,
							matchedFromDb: false
						};
					});

					return matchedMails;
				} catch (error) {
					console.error('匹配收件箱邮件失败:', error);
					return inboxMails;
				}
			},

			// 加载收件箱邮件
			async loadInboxEmails() {
				this.isLoading = true;

				if (!store.userInfo || !store.userInfo.username) {
					uni.showToast({
						title: '用户信息加载中',
						icon: 'none'
					});
					return;
				}

				const mail = store.userInfo.username;
				const pwd = store.userInfo.my_invite_code;

				try {
					// 加载删除列表
					await this.loadDeletedEmails();

					// 获取收件箱邮件
					const res = await fetchEmailsFromQQ(mail, pwd);
					console.log('收件箱原始数据:', res.data);

					if (res.code === 200) {
						let mailList = res.data.data || [];
						mailList.sort((a, b) => new Date(b.date) - new Date(a.date));

						// 匹配数据库中的邮件记录
						mailList = await this.matchInboxEmailsWithDatabase(mailList);

						this.mails.inbox = mailList;
						console.log('匹配后的收件箱邮件:', mailList);
					} else {
						uni.showToast({
							title: '获取收件箱失败',
							icon: 'none'
						});
					}
				} catch (e) {
					uni.showToast({
						title: '请求收件箱出错',
						icon: 'none'
					});
					console.error(e);
				} finally {
					setTimeout(() => {
						this.isLoading = false;
					}, 400);
				}
			},

			// 加载已发送邮件
			async loadSentEmails() {
				this.isLoading = true;

				try {
					if (!store.hasLogin || !store.userInfo?.username) {
						uni.showToast({
							title: '请先登录',
							icon: 'none'
						});
						return;
					}

					// 加载删除列表
					await this.loadDeletedEmails();

					const res = await db.collection('email')
						.where({
							'from.email': store.userInfo.username,
							'status': db.command.neq('draft')
						})
						.field({
							'_id': true,
							'from': true,
							'to': true,
							'subject': true,
							'createdAt': true,
							'status': true,
							'content': true
						})
						.orderBy('createdAt', 'desc')
						.limit(50)
						.get();

					console.log('已发送邮件:', res.result.data);

					// 转换数据格式
					const sentMails = res.result.data.map(item => {
						let emailContent = '';

						if (item.content) {
							if (typeof item.content === 'object') {
								emailContent = item.content.html || item.content.text || item.content.plain ||
									'';
							} else if (typeof item.content === 'string') {
								emailContent = item.content;
							}
						}

						return {
							_id: item._id,
							fromname: item.from?.name || '我',
							date: item.createdAt,
							subject: item.subject || '无主题',
							to: item.to,
							status: item.status,
							content: emailContent,
							...item
						};
					});

					// 批量查询收件人昵称
					const sentMailsWithRecipients = await this.batchQueryRecipientNames(sentMails);

					this.mails.sent = sentMailsWithRecipients;
				} catch (err) {
					console.error('加载已发送邮件失败:', err);
					uni.showToast({
						title: '获取已发送邮件失败',
						icon: 'none'
					});
				} finally {
					setTimeout(() => {
						this.isLoading = false;
					}, 400);
				}
			},

			// 批量查询收件人昵称
			async batchQueryRecipientNames(sentMails) {
				try {
					// 提取所有收件人邮箱地址
					const recipientEmails = sentMails.map(mail => {
						if (!mail.to) return null;

						if (Array.isArray(mail.to)) {
							return mail.to[0]?.email || mail.to[0] || null;
						} else if (typeof mail.to === 'object') {
							return mail.to.email || null;
						} else if (typeof mail.to === 'string') {
							return mail.to;
						}

						return null;
					}).filter(email => email);

					// 去重
					const uniqueEmails = [...new Set(recipientEmails)];

					// 批量查询用户信息
					const userInfoMap = new Map();

					if (uniqueEmails.length > 0) {
						const userRes = await db.collection('uni-id-users')
							.where({
								username: db.command.in(uniqueEmails)
							})
							.field({
								username: true,
								nickname: true
							})
							.get();

						userRes.result.data.forEach(user => {
							userInfoMap.set(user.username, user.nickname || user.username);
						});
					}

					// 为每个邮件添加收件人显示名称
					return sentMails.map(mail => {
						let recipientEmail = null;

						if (mail.to) {
							if (Array.isArray(mail.to)) {
								recipientEmail = mail.to[0]?.email || mail.to[0];
							} else if (typeof mail.to === 'object') {
								recipientEmail = mail.to.email;
							} else if (typeof mail.to === 'string') {
								recipientEmail = mail.to;
							}
						}

						if (recipientEmail) {
							mail.recipientDisplayName = userInfoMap.get(recipientEmail) || recipientEmail;
						} else {
							mail.recipientDisplayName = '未知收件人';
						}

						return mail;
					});
				} catch (error) {
					console.error('批量查询收件人信息失败:', error);
					return sentMails.map(mail => {
						let recipientEmail = '未知收件人';

						if (mail.to) {
							if (Array.isArray(mail.to)) {
								recipientEmail = mail.to[0]?.email || mail.to[0] || '未知收件人';
							} else if (typeof mail.to === 'object') {
								recipientEmail = mail.to.email || '未知收件人';
							} else if (typeof mail.to === 'string') {
								recipientEmail = mail.to;
							}
						}

						mail.recipientDisplayName = recipientEmail;
						return mail;
					});
				}
			},

			// 切换标签页
			switchTab(index) {
				if (this.activeTab !== index) {
					this.activeTab = index;
					if (index === 1 && this.mails.sent.length === 0) {
						this.loadSentEmails();
					}
				}
			},

			// 点击导航
			clickNav(item) {
				const index = this.navlist.findIndex(nav => nav.name === item.name);
				this.switchTab(index);
			},

			// 搜索点击
			onSearchTap() {
				uni.navigateTo({
					url: "/pages/search/search"
				});
			},

			// 编辑邮件
			goEdit() {
				uni.navigateTo({
					url: "/pages/edit/edit"
				});
			}
		}
	};
</script>

<style scoped>
	.container {
		padding: 24rpx;

		min-height: 100vh;
	}

	.edit {
		width: 120rpx;
		height: 120rpx;
		background: linear-gradient(135deg, #0199FE, #0077CC);
		border-radius: 50%;
		color: #fff;
		position: fixed;
		z-index: 100;
		bottom: 150rpx;
		right: 50rpx;
		display: flex;
		justify-content: center;
		align-items: center;
		box-shadow: 0 8rpx 24rpx rgba(1, 153, 254, 0.3);
		transition: all 0.3s ease;

		.iconfont {
			font-size: 50rpx;
		}
	}

	.edit:active {
		transform: scale(0.95);
	}

	/* 搜索栏 */
	.search-wrapper {
		display: flex;
		align-items: center;
		margin-bottom: 24rpx;
		padding: 0 30rpx;
	}

	.search-label {
		font-size: 32rpx;
		font-weight: bold;
		color: #000;
		margin-right: 20rpx;
	}

	.search-bar {
		display: flex;
		align-items: center;
		width: 500rpx;
		height: 50rpx;
		border-radius: 60rpx;
		background: rgba(255, 255, 255, 0.4);
		border: 1px solid #fff;
		color: #999;
		font-size: 28rpx;
		padding-left: 20rpx;
		box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.04);
		transition: all 0.3s ease;
	}

	.search-bar:active {
		transform: scale(0.98);
		box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
	}

	.search-icon {
		width: 28rpx;
		height: 28rpx;
		margin-right: 10rpx;
		opacity: 0.7;
	}

	.placeholder {
		color: #999;
		font-size: 28rpx;
	}


	/* 海报轮播 */
	.banner-swiper {
		width: 100%;
		height: 300rpx;
		border-radius: 20rpx;
		overflow: hidden;
		margin-bottom: 24rpx;
		box-shadow: 0 6rpx 20rpx rgba(0, 0, 0, 0.06);
	}

	.banner-image {
		width: 100%;
		height: 100%;
		border-radius: 20rpx;
		transition: transform 0.4s ease;
	}

	.banner-image:active {
		transform: scale(0.98);
	}

	/* 公告栏 */
	.notice-bar-a {
		display: flex;
		align-items: center;
		padding: 0 30rpx;
		height: 60rpx;
		border-radius: 60rpx;
		background: rgba(255, 255, 255, 0.4);
		border: 1px solid #fff;
		margin-bottom: 24rpx;
		overflow: hidden;
		box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.04);
	}

	.notice-icon-a {
		margin-right: 10rpx;
	}

	.notice-title-a {
		font-size: 28rpx;
		color: #333;
		font-weight: bold;
		margin-right: 20rpx;
	}

	.notice-swiper {
		flex: 1;
		height: 60rpx;
		display: flex;
		align-items: center;
	}

	.notice-text-a {
		font-size: 26rpx;
		color: #666;
		line-height: 60rpx;
	}

	.notice-arrow-a {
		margin-left: 10rpx;
	}


	/* 新的导航栏样式 */
	.topnavWrapper {
		display: flex;
		justify-content: space-between;
		align-items: center;
		background: rgba(255, 255, 255, 0.95);
		backdrop-filter: blur(10rpx);
		border-radius: 16rpx;
		padding: 20rpx;
		margin-bottom: 20rpx;
		box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.8);
	}

	.topnav {
		flex: 1;
	}

	.date {
		display: flex;
		align-items: center;
		gap: 8rpx;
		background: rgba(40, 179, 137, 0.08);
		border-radius: 20rpx;
		padding: 12rpx 16rpx;
	}

	.date .text {
		font-size: 26rpx;
		color: #28B389;
		font-weight: 500;
	}

	.tab-bar {
		display: none;
	}

	.tab-item {
		display: none;
	}

	.tab-item.active {
		display: none;
	}

	/* 骨架屏和邮件列表样式 */
	.skeleton-wrapper {
		display: flex;
		flex-direction: column;
		gap: 24rpx;
		animation: fadeIn 0.3s ease;
	}

	.skeleton-item {
		display: flex;
		align-items: center;
		gap: 20rpx;
		background: rgba(255, 255, 255, 0.95);
		backdrop-filter: blur(10rpx);
		border-radius: 16rpx;
		padding: 24rpx;
		box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.8);
		overflow: hidden;
	}

	.skeleton-avatar {
		width: 80rpx;
		height: 80rpx;
		border-radius: 50%;
		background: linear-gradient(90deg, #f8f9fa 25%, #e9ecef 50%, #f8f9fa 75%);
		background-size: 200% 100%;
		animation: shimmer 1.5s infinite linear;
	}

	.skeleton-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 12rpx;
	}

	.skeleton-line {
		height: 20rpx;
		border-radius: 8rpx;
		background: linear-gradient(90deg, #f8f9fa 25%, #e9ecef 50%, #f8f9fa 75%);
		background-size: 200% 100%;
		animation: shimmer 1.5s infinite linear;
	}

	.skeleton-line.short {
		width: 50%;
	}

	.no-data {
		text-align: center;
		color: #999;
		font-size: 28rpx;
		margin-top: 100rpx;
	}

	@keyframes shimmer {
		0% {
			background-position: -200% 0;
		}

		100% {
			background-position: 200% 0;
		}
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
			transform: translateY(30rpx);
		}

		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
</style>