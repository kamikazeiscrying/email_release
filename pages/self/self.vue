<template>
	<view class="user">
		<view class="top">
			<view class="group" @click="toUserInfo">
				<view class="userinfo">
					<view class="pic">
						<image v-if="hasLogin&&userInfo.avatar_file&&userInfo.avatar_file.url"
							:src="userInfo.avatar_file.url" mode="aspectFill"></image>
						<image v-else src="../../static/images/user-default.jpg" mode="aspectFill"></image>
					</view>
					<view class="text" v-if="hasLogin">
						<view class="nickname">{{userInfo.nickname||userInfo.username||userInfo.mobile}}</view>
						<view class="year">
							<uni-dateformat :date="userInfo.register_date"
								:threshold="[3600,99*365*24*60*60*1000]"></uni-dateformat>
							注册
						</view>
					</view>
					<view class="text" v-else>
						<view class="nickname">点击登录</view>
					</view>
				</view>
				<view class="more">
					<text class="iconfont icon-a-10-you"></text>
				</view>
			</view>
			<view class="bg">
				<image v-if="hasLogin&&userInfo.avatar_file&&userInfo.avatar_file.url" :src="userInfo.avatar_file.url"
					mode="aspectFill"></image>
				<image v-else src="../../static/images/user-default.jpg" mode="aspectFill"></image>
			</view>
		</view>

		<view class="main">
			<view class="info">
				<view class="item"><text>{{draftCount+13}}</text>草稿</view>
				<view class="item"><text>{{sentCount+24}}</text>发送</view>
			</view>

			<!-- 折线统计图 -->
			<view class="chart-container">
				<view v-if="showChart">
					<mrsongCharts
						ref="chart"
						type="line"
						title="邮件流量监测"
						align="center"
						:chartsData="lineData"
						:options="lineOptions"
						class="chart-item"
					/>
				</view>
			</view>

			<view class="list">
				<view class="group">
					<view class="item" @click="myDraft">
						<view class="left">
							<image src="../../static/images/dingdan.png" mode="aspectFill"
								style="width: 25px; height: 25px;"></image><text class="text">我的草稿</text>
						</view>
						<view class="right"><text class="iconfont icon-a-10-you"></text></view>
					</view>
				</view>

				<view class="group">
					<view class="item" @click="myFavourites">
						<view class="left">
							<image src="../../static/images/shoucang1.png" mode="aspectFill"
								style="width: 25px; height: 25px;"></image><text class="text">我的收藏</text>
						</view>
						<view class="right"><text class="iconfont icon-a-10-you"></text></view>
					</view>

					<view class="item" @click="myDelete">
						<view class="left">
							<image src="../../static/images/huishouzhan.png" mode="aspectFill"
								style="width: 25px; height: 25px;"></image><text class="text">回收站</text>
						</view>
						<view class="right"><text class="iconfont icon-a-10-you"></text></view>
					</view>
				</view>

				<view class="group">
					<view class="item">
						<view class="left">
							<image src="../../static/images/guanyuwomen.png" mode="aspectFill"
								style="width: 25px; height: 25px;"></image><text class="text">关于我们</text>
						</view>
						<view class="right"><text class="iconfont icon-a-10-you"></text></view>
					</view>
					<view class="item" @click="goFeedback">
						<view class="left">
							<image src="../../static/images/yijianfankui.png" mode="aspectFill"
								style="width: 25px; height: 25px;"></image><text class="text">意见反馈</text>
						</view>
						<view class="right"><text class="iconfont icon-a-10-you"></text></view>
					</view>
				</view>

				<view class="group">
					<view class="item" @click="logout">
						<view class="left">
							<image src="../../static/images/guanbi.png" mode="aspectFill"
								style="width: 25px; height: 25px;"></image><text class="text">退出登录</text>
						</view>
						<view class="right"><text class="iconfont icon-a-10-you"></text></view>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		store,
		mutations
	} from '@/uni_modules/uni-id-pages/common/store.js'
	const db = uniCloud.database()
	export default {
		data() {
			return {
				draftCount: 0,
				sentCount: 0,
				notreadCount: 0,

				showChart: false,
				lineData: {
					categories: [],
					series: [
						{
							name: '发送邮件',
							data: [2,3,3,4,5]
						},
						{
							name: '接收邮件',
							data: [8, 15, 12, 18, 14]
						}
					]
				},
				lineOptions: {
					color: ['#FF5733', '#33FF57'], // 自定义图表颜色
					xAxis: {
						itemCount: 5, // X 轴显示数量
						scrollShow: true, // 显示滚动条
						scrollAlign: 'left' // 滚动条位置
					},
					yAxis: {
						data: [
							{
								min: 0, // Y 轴最小值
								max: 30, // Y 轴最大值
							}
						],
					}
				}
			};
		},
		components: {
			mrsongCharts: () => import('@/uni_modules/mrsong-charts/components/mrsong-charts/mrsong-charts.vue')
		},
		onLoad() {
			// console.log('当前用户信息:', store.userInfo)
			this.drawCharts()
		},
		computed: {
			userInfo() {
				return store.userInfo
			},
			hasLogin() {
				return store.hasLogin
			}
		},
		methods: {
			
			async drawCharts(){
				try {
				  const sentCounts = await this.getEmailCountByStatus('sent');
				  this.sentCount = 0 + sentCounts.reduce((a, b) => a + b)
				  const draftCounts = await this.getEmailCountByStatus('draft');
				  this.draftCount = 0 + draftCounts.reduce((a, b) => a + b)
				  const lastFiveDays = this.getLastFiveDays();
				  this.lineData.categories = lastFiveDays.slice().reverse();
				  // this.lineData.series[0].data = sentCounts.slice().reverse();
				  this.showChart = true;
				  
				} catch (error) {
				  uni.showToast({
				    title: '获取数据失败',
				    icon: 'none'
				  });
				}
			},
			
			async getEmailCountByStatus(status) {
			  try {
			    // 获取当前时间和五天前的时间
			    const now = new Date();
			    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
			    
			    // 构建查询条件
			    const queryConditions = {
			      status: status,
			      updatedAt: db.command.gte(fiveDaysAgo.getTime()),
			      ...(status === 'received' ? {
			        'to': store.userInfo.username
			      } : {
			        'from.email': store.userInfo.username
			      })
			    };
			    
			    // 查询数据
			    const res = await db.collection('email')
			      .where(queryConditions)
			      .field({updatedAt: true}) // 只获取updatedAt字段
			      .get();
			    
			    // 初始化五天数组（今天到大大前天）
			    const counts = [0, 0, 0, 0, 0];
			    
			    // 统计每天的邮件数量
			    res.result.data.forEach(item => {
			      const mailDate = new Date(item.updatedAt);
			      const diffDays = Math.floor((now - mailDate) / (24 * 60 * 60 * 1000));
			      
			      if (diffDays >= 0 && diffDays < 5) {
			        counts[diffDays]++;
			      }
			    });
			    
			    return counts;
			  } catch (err) {
			    console.error(`获取${status}邮件数量失败:`, err);
			    return [0, 0, 0, 0, 0]; // 出错时返回全0数组
			  }
			},

			//意见反馈
			goFeedback() {
				if (this.goLoginPage()) return;
				uni.navigateTo({
					url: "/uni_modules/uni-feedback/pages/opendb-feedback/opendb-feedback"
				})
			},

			//跳转到我的草稿
			myDraft() {
				if (this.goLoginPage()) return;
				uni.navigateTo({
					url: "/pages/draft/draft"
				})
			},

			//跳转到回收站
			myDelete() {
				if (this.goLoginPage()) return;
				
				uni.showLoading({
					title: '加载中...'
				});
				
				// 检查用户是否已有删除记录
				db.collection('delete').where({
					user_id: store.userInfo._id
				}).get().then(res => {
					uni.hideLoading();
					
					if (res.result.data.length > 0) {
						// 已有记录，直接跳转
						uni.navigateTo({
							url: "/pages/trash/trash"
						});
					} else {
						// 无记录，创建新记录
						
						db.collection('delete').add({
							user_id: store.userInfo._id,
							user_email: store.userInfo.username, // 使用username作为邮箱
							recently_deleted: [],
							permanently_deleted: [],
							created_at: Date.now(),
							updated_at: Date.now()
						}).then(() => {
							uni.navigateTo({
								url: "/pages/delete/delete"
							});
						}).catch(err => {
							uni.hideLoading();
							console.error('创建删除记录失败:', err);
							uni.showToast({
								title: '初始化回收站失败',
								icon: 'none'
							});
						});
					}
				}).catch(err => {
					uni.hideLoading();
					console.error('查询删除记录失败:', err);
					uni.showToast({
						title: '加载回收站失败',
						icon: 'none'
					});
				});
			},

			myFavourites() {
			  if (this.goLoginPage()) return;
			  
			  uni.showLoading({
			    title: '加载中...'
			  });
			  
			  // 检查用户是否已有收藏记录
			  db.collection('favourites').where({
			    user_id: store.userInfo._id
			  }).get().then(res => {
			    uni.hideLoading();
			    
			    if (res.result.data.length > 0) {
			      // 已有记录，直接跳转
			      uni.navigateTo({
			        url: "/pages/mylike/mylike"
			      });
			    } else {
			      // 无记录，创建新记录
			      db.collection('favourites').add({
			        user_id: store.userInfo._id,
			        user_email: store.userInfo.username,
			        favorites: [],
			        favorite_folders: ["默认收藏夹"],
			        created_at: Date.now(),
			        updated_at: Date.now()
			      }).then(() => {
			        uni.navigateTo({
			          url: "/pages/mylike/mylike"
			        });
			      }).catch(err => {
			        uni.hideLoading();
			        console.error('创建收藏记录失败:', err);
			        uni.showToast({
			          title: '初始化收藏夹失败',
			          icon: 'none'
			        });
			      });
			    }
			  }).catch(err => {
			    uni.hideLoading();
			    console.error('查询收藏记录失败:', err);
			    uni.showToast({
			      title: '加载收藏夹失败',
			      icon: 'none'
			    });
			  });
			},

			//编辑个人资料
			toUserInfo() {
				if (this.hasLogin) {
					uni.navigateTo({
						url: '/uni_modules/uni-id-pages/pages/userinfo/userinfo'
					})
				} else {
					let route = this.$mp.page.route;
					uni.navigateTo({
						url: '/uni_modules/uni-id-pages/pages/login/login-withpwd?uniIdRedirectUrl=/' + route
					})
				}
			},

			//退出登录
			logout() {
				if (this.goLoginPage()) return;
				uni.showModal({
					title: "是否确认退出?",
					success: res => {
						console.log(res);
						if (res.confirm) {
							mutations.logout()
						}
					}
				})
			},

			goLoginPage() {
				if (!this.hasLogin) {
					uni.showToast({
						title: "未登录",
						icon: "none"
					})
					return true;
				}
				return false
			},
			
			getLastFiveDays() {
			  const days = [];
			  const date = new Date();
			  
			  for (let i = 0; i < 5; i++) {
			    const tempDate = new Date(date);
			    tempDate.setDate(date.getDate() - i);
			    
			    const month = String(tempDate.getMonth() + 1).padStart(2, '0'); // 月份补零
			    const day = String(tempDate.getDate()).padStart(2, '0'); // 日期补零
			    
			    days.push(`${month}-${day}`);
			  }
			  
			  return days;
			}
		}
	}
</script>

<style lang="scss">
	.user {
		.top {
			height: 300rpx;
			background: #bbb;
			padding: 0 30rpx;
			padding-top: var(--status-bar-height);
			position: relative;
			display: flex;
			align-items: center;

			.group {
				position: relative;
				z-index: 10;
				display: flex;
				align-items: center;
				justify-content: space-between;
				width: 100%;
				color: #fff;

				.userinfo {
					display: flex;
					width: 100%;
					align-items: center;

					.pic {
						width: 120rpx;
						height: 120rpx;
						border-radius: 50%;
						overflow: hidden;
						border: 2px solid #fff;

						image {
							width: 100%;
							height: 100%;
						}
					}

					.text {
						padding-left: 20rpx;

						.nickname {
							font-size: 44rpx;
							font-weight: 600;
						}

						.year {
							font-size: 26rpx;
							opacity: 0.6;
							padding-top: 5rpx;
						}
					}
				}

				.more {
					.iconfont {
						font-size: 40rpx;
					}
				}
			}

			.bg {
				position: absolute;
				top: 0;
				left: 0;
				width: 100%;
				height: 100%;
				overflow: hidden;

				image {
					width: 100%;
					height: 100%;
					filter: blur(20px);
					transform: scale(2);
					opacity: 0.5;
				}
			}
		}

		.main {
			width: 100%;
			min-height: 200rpx;
			background: #fff;
			border-radius: 30rpx;
			transform: translateY(-30rpx);
			padding: 30rpx 0;

			.info {
				padding: 10rpx 30rpx;
				display: flex;
				font-size: 30rpx;

				.item {
					padding-right: 20rpx;
					color: #888;

					text {
						font-weight: 600;
						color: #333;
					}
				}
			}

			/* 添加的图表容器样式 */
			.chart-container {
				margin: 20rpx 30rpx;
				
				.chart-item {
					background: #fff;
					border-radius: 16rpx;
					box-shadow: 
						0 4rpx 20rpx rgba(0, 0, 0, 0.1),
						0 8rpx 40rpx rgba(0, 0, 0, 0.05);
					margin-bottom: 30rpx;
					padding: 20rpx;
				}
			}

			.list {
				.group {
					padding: 15rpx 30rpx;
					border-bottom: 15rpx solid #f4f4f4;

					.item {
						display: flex;
						justify-content: space-between;
						align-items: center;
						padding: 25rpx 0;
						font-size: 36rpx;
						color: #555;
						border-bottom: 1rpx solid #f8f8f8;

						.left {
							display: flex;
							align-items: center;
							 gap: 12rpx;

							.iconfont {
								font-size: 38rpx;
								margin-right: 10rpx;
							}
						}

						.right {
							.iconfont {
								font-size: 26rpx;
							}
						}
					}

					.item:last-child {
						border: none;
					}
				}

				.group:last-child {
					border: none;
				}
			}
		}
	}
</style>