<template>
	<view class="searchLayout">
		<view class="search">
			<uni-search-bar @confirm="onSearch" @cancel="onClear" @clear="onClear" focus placeholder="请输入发件人邮箱"
				v-model="queryParams.email">
			</uni-search-bar>
		</view>

		<!-- 最近搜索和热门搜索 -->
		<view v-if="!searching && !queryParams.email">
			<view class="history" v-if="historySearch.length">
				<view class="topTitle">
					<view class="text">最近搜索</view>
					<view class="icon" @click="removeHistory">
						<uni-icons type="trash" size="22" color="#999"></uni-icons>
					</view>
				</view>
				<view class="tabs">
					<view class="tab" v-for="tab in historySearch" :key="tab" @click="clickTab(tab)">
						{{tab}}
					</view>
				</view>
			</view>

			<view class="recommend">
				<view class="topTitle">
					<view class="text">亲密联系人</view>
				</view>
				<view class="tabs">
					<view class="tab contact-tab" v-for="tab in recommendList" :key="tab" @click="clickTabContacts(tab)">
						<view class="contact-info">
							<view class="contact-avatar" :style="{ background: getAvatarColor(getContactName(tab)) }">{{ getContactName(tab).charAt(0) }}</view>
							<view class="contact-details">
								<view class="contact-name">{{ getContactName(tab) }}</view>
								<view class="contact-email">{{ getContactEmail(tab) }}</view>
							</view>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 搜索结果列表 -->
		<view v-if="searchResults.length && searching" class="results">
			<view class="result-item" v-for="item in searchResults" :key="item._id" @click="onResultClick(item)">
				<view class="result-header">
					<view class="sender-info">
						<view class="sender-avatar" :style="{ background: getAvatarColor(item.from.name) }">{{ item.from.name.charAt(0) }}</view>
						<view class="sender-details">
							<view class="sender-name">{{ item.from.name }}</view>
							<view class="sender-email">{{ item.from.email }}</view>
						</view>
					</view>
					<view class="send-date">{{ new Date(item.updatedAt).toISOString().split('T')[0] }}</view>
				</view>
				<view class="subject">{{ item.subject }}</view>
			</view>
		</view>

		<view class="noSearch" v-if="noSearch">
			<o-empty img="search" text="没有找到相关邮件" imgSize="300" />
		</view>

		<view v-if="loading" class="loadingLayout">
			<uni-load-more :status="'loading'" />
		</view>
	</view>
</template>

<script>
	import {
		store
	} from '@/uni_modules/uni-id-pages/common/store.js'
	const db = uniCloud.database();
	const dbCmd = db.command;
	export default {
		data() {
			return {
				queryParams: {
					email: ""
				},
				searching: false,
				noSearch: false,
				loading: false,
				historySearch: uni.getStorageSync("emailSearchHistory") || [],
				recommendList: [],
				searchResults: []
			}
		},
		onLoad() {
			this.updateRecommendList()
		},
		methods: {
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
			async onSearch() {
				const inputEmail = this.queryParams.email.trim();
				if (!inputEmail) {
					this.noSearch = true;
					this.searching = false;
					this.searchResults = [];
					return;
				}

				// 更新历史记录
				this.historySearch = [
					inputEmail,
					...this.historySearch.filter(item => item !== inputEmail)
				].slice(0, 10);
				uni.setStorageSync("emailSearchHistory", this.historySearch);

				this.loading = true;
				this.searching = true;
				this.noSearch = false;
				this.searchResults = [];

				const currentUser = store.userInfo.username;

				try {
					const res = await db.collection("email")
						.where({
							"from.email": inputEmail,
							to: dbCmd.elemMatch(dbCmd.eq(currentUser))
						})
						.get();

					if (res.result.data.length > 0) {
						this.searchResults = res.result.data;
					} else {
						this.noSearch = true;
					}
				} catch (error) {
					console.error("搜索失败", error);
					this.noSearch = true;
				} finally {
					this.loading = false;
				}
			},
			async updateRecommendList() {
				try {
					const res = await db.collection('email')
						.where({
							'from.email': store.userInfo.username
						})
						.field({
							to: true
						})
						.get()

					const allEmails = res.result.data || []

					const allRecipients = allEmails.flatMap(email => email.to || [])

					const uniqueRecipients = [...new Set(allRecipients)].filter(Boolean)

					const userRes = await db.collection('uni-id-users')
						.where({
							username: db.command.in(uniqueRecipients)
						})
						.field({
							username: true,
							nickname: true,
							register_date: true
						})
						.orderBy('register_date', 'desc') // 按注册时间排序
						.limit(10)
						.get()

					const contactList = userRes.result.data.map(user =>
						`${user.nickname || '还没有昵称哦'}${'【'+user.username+'】'}`
					)

					// console.log('最近联系人:', contactList)
					this.recommendList = contactList
				} catch (err) {
					console.error('获取联系人失败:', err)
					this.loadStatus = 'error'
				} finally {
					this.loading = false
				}
			},
			getContactName(tab) {
				return tab.split('【')[0] || '';
			},
			getContactEmail(tab) {
				const match = tab.match(/【(.*?)】/);
				return match ? match[1] : '';
			},
			clickTab(tab) {
				this.queryParams.email = String(tab);
				this.onSearch();
			},
			clickTabContacts(tab){
				const email = this.getContactEmail(tab);
				uni.navigateTo({
					url: `/pages/edit/edit?username=${email}`
				});
			},
			removeHistory() {
				uni.showModal({
					title: "是否清空历史搜索？",
					success: res => {
						if (res.confirm) {
							this.historySearch = [];
							uni.removeStorageSync("emailSearchHistory");
						}
					}
				});
			},
			onClear() {
				this.queryParams.email = "";
				this.searching = false;
				this.noSearch = false;
				this.searchResults = [];
			},
			onResultClick(item) {
				console.log("点击的邮件ID：", item._id);
				uni.navigateTo({
					url: `/pages/emaildetail1/emaildetail1?id_=${item._id}`
				})
			}
		}
	}
</script>

<style lang="scss" scoped>
	.searchLayout {
		background: #f8f9fa;
		min-height: 100vh;

		.search {
			padding: 20rpx;
			background: #fff;
			border-bottom: 1rpx solid #e9ecef;
		}

		.noSearch {
			padding: 60rpx 30rpx;
			text-align: center;
		}

		.loadingLayout {
			padding: 60rpx 30rpx;
		}

		.history,
		.recommend {
			background: #fff;
			margin: 20rpx;
			padding: 30rpx;
			border-radius: 16rpx;
			box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);

			.topTitle {
				display: flex;
				justify-content: space-between;
				align-items: center;
				font-size: 32rpx;
				font-weight: 600;
				color: #333;
				margin-bottom: 24rpx;

				.text {
					color: #2c3e50;
				}

				.icon {
					padding: 8rpx;
					border-radius: 50%;
					transition: all 0.3s ease;

					&:hover {
						background: #f8f9fa;
					}
				}
			}

			.tabs {
				display: flex;
				flex-wrap: wrap;
				gap: 16rpx;

				.tab {
					background: linear-gradient(135deg, #8fd3f4 0%, #84fab0 100%); // 青粉渐变
					color: #fff;
					font-size: 28rpx;
					padding: 12rpx 24rpx;
					border-radius: 50rpx;
					transition: all 0.3s ease;
					box-shadow: 0 4rpx 12rpx rgba(102, 126, 234, 0.3);

					&:hover {
						transform: translateY(-2rpx);
						box-shadow: 0 6rpx 16rpx rgba(102, 126, 234, 0.4);
					}
				}

				.contact-tab {
					background: #fff;
					color: #333;
					border: 2rpx solid #e9ecef;
					padding: 20rpx;
					border-radius: 12rpx;
					width: 100%;
					margin-bottom: 12rpx;
					box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.05);
					transition: all 0.3s ease;

					&:hover {
						border-color: #667eea;
						transform: translateY(-2rpx);
						box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.1);
					}

					.contact-info {
						display: flex;
						align-items: center;
						gap: 24rpx;

						.contact-avatar {
							width: 80rpx;
							height: 80rpx;
							border-radius: 50%;
							
							color: #fff;
							display: flex;
							align-items: center;
							justify-content: center;
							font-size: 32rpx;
							font-weight: 600;
						}

						.contact-details {
							flex: 1;

							.contact-name {
								font-size: 32rpx;
								font-weight: 600;
								color: #2c3e50;
								margin-bottom: 4rpx;
							}

							.contact-email {
								font-size: 26rpx;
								color: #7f8c8d;
							}
						}
					}
				}
			}
		}

		.results {
			padding: 20rpx;

			.result-item {
				background: #fff;
				padding: 32rpx;
				margin-bottom: 20rpx;
				border-radius: 16rpx;
				box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.08);
				border: 1rpx solid #e9ecef;
				transition: all 0.3s ease;

				&:hover {
					transform: translateY(-4rpx);
					box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.12);
					border-color: #667eea;
				}

				.result-header {
					display: flex;
					justify-content: space-between;
					align-items: center;
					margin-bottom: 16rpx;

					.sender-info {
						display: flex;
						align-items: center;
						gap: 20rpx;

						.sender-avatar {
							width: 64rpx;
							height: 64rpx;
							border-radius: 50%;
							background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
							color: #fff;
							display: flex;
							align-items: center;
							justify-content: center;
							font-size: 28rpx;
							font-weight: 600;
						}

						.sender-details {
							.sender-name {
								font-size: 30rpx;
								font-weight: 600;
								color: #2c3e50;
								margin-bottom: 4rpx;
							}

							.sender-email {
								font-size: 24rpx;
								color: #7f8c8d;
							}
						}
					}

					.send-date {
						font-size: 24rpx;
						color: #95a5a6;
						background: #f8f9fa;
						padding: 8rpx 16rpx;
						border-radius: 20rpx;
					}
				}

				.subject {
					font-size: 28rpx;
					color: #34495e;
					font-weight: 500;
					padding: 16rpx 20rpx;
					background: #f8f9fa;
					border-radius: 8rpx;
					border-left: 4rpx solid #667eea;
				}
			}
		}
	}
</style>