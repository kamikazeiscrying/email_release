<template>
	<view class="email-detail pageBg">
		<!-- 顶部操作栏 -->
		<view class="header-bar">
			<view class="header-left">
				<image class="header-icon" src="/static/images/fanhui.png" @tap="goBack"></image>
			</view>
			<view class="header-right">
				<image class="header-icon" :src="favoriteIcon" @tap="toggleFavorite"></image>
			</view>
		</view>
		
		<!-- 邮件内容 -->
		<scroll-view scroll-y class="content-container">
			<!-- 邮件头部信息 -->
			<view class="email-header">
				<view class="subject-section">
					<text class="subject">{{ mail.subject || '无主题' }}</text>
				</view>
				<view class="sender-info">
					<view class="avatar-box" :style="{ background: getAvatarColor(displayName) }">
						<text class="avatar-text">{{ getAvatarText(displayName) }}</text>
					</view>
					<view class="sender-details">
						<text class="sender-name">{{ displayName }}</text>
						<text class="sender-email">{{ displayEmail }}</text>
					</view>
				</view>
				<view class="date-info">
					<text class="send-date">时间：{{ formatFullDate(mail.createdAt) }}</text>
				</view>
			</view>
			
			<!-- 邮件正文 -->
			<view class="email-body">
				<!-- 使用条件编译，在H5端使用v-html，在App端使用富文本处理 -->
				<!-- #ifdef H5 -->
				<view class="html-content" v-html="processedHtmlContent"></view>
				<!-- #endif -->
				<!-- #ifdef APP-PLUS -->
				<rich-text :nodes="processedNodes" class="rich-text-content"></rich-text>
				<!-- #endif -->
				<!-- #ifdef MP -->
				<rich-text :nodes="processedNodes" class="rich-text-content"></rich-text>
				<!-- #endif -->
			</view>
			
			<!-- 附件展示区域 -->
			<view class="attachment-section" v-if="mail.attachments && mail.attachments.length > 0">
				<view class="attachment-header">
					<text class="attachment-title">附件 ({{ mail.attachments.length }})</text>
				</view>
				<view class="file-list">
					<view class="file-item" v-for="(file, index) in mail.attachments" :key="index">
						
						<view class="file-info">
							<text class="file-name">{{ file.name || '未知文件' }}</text>
							<text class="file-size">{{ formatFileSize(file.size) }}</text>
						</view>
						<view class="file-actions">
							<uni-icons type="download" size="18" color="#52c41a" style="margin-left: 16rpx;"
								@tap="downloadFile(file)"></uni-icons>
						</view>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script>
	import { store } from '@/uni_modules/uni-id-pages/common/store.js';
	
	export default {
		name: "FavoriteEmailDetail",
		data() {
			return {
				mail: {},
				processedNodes: '',
				processedHtmlContent: '',
				extractedImages: [],
				isFavorite: true, // 收藏邮件默认为已收藏
				mailId: '',
				mailType: 'received' // 'received' 或 'sent'
			};
		},
		computed: {
			favoriteIcon() {
				return this.isFavorite ? '/static/images/shoucang-yishoucang.png' : '/static/images/shoucang.png';
			},
			displayName() {
				// 根据邮件类型显示不同的名称
				if (this.mailType === 'sent') {
					// 已发送邮件，显示收件人信息
					return this.mail.to && this.mail.to.length > 0 ? 
						(this.mail.to[0].name || this.mail.to[0]) : '未知收件人';
				} else {
					// 收件箱邮件，显示发件人信息
					return this.mail.from ? 
						(this.mail.from.name || this.mail.from.email) : '未知发件人';
				}
			},
			displayEmail() {
				// 根据邮件类型显示不同的邮箱地址
				if (this.mailType === 'sent') {
					// 已发送邮件，显示收件人邮箱
					return this.mail.to && this.mail.to.length > 0 ? 
						(typeof this.mail.to[0] === 'string' ? this.mail.to[0] : this.mail.to[0].email) : '';
				} else {
					// 收件箱邮件，显示发件人邮箱
					return this.mail.from ? this.mail.from.email : '';
				}
			}
		},
		async onLoad(options) {
			console.log('收藏邮件详情页加载参数:', options);
			if(options.id_){
				this.mailId = options.id_;
				this.isFavorite = false;
				await this.loadEmailDetail();
			}
			else if (options._id) {
				this.mailId = options._id;
				await this.loadEmailDetail();
			} else {
				uni.showToast({
					title: '邮件ID不存在',
					icon: 'error'
				});
				setTimeout(() => {
					uni.navigateBack();
				}, 1500);
			}
		},
		methods: {
			// 加载邮件详情
			async loadEmailDetail() {
				try {
					const db = uniCloud.database();
					const store = this.$store || (await import('@/uni_modules/uni-id-pages/common/store.js')).store;
					
					if (!store.hasLogin || !store.userInfo?.username) {
						uni.showToast({
							title: '请先登录',
							icon: 'error'
						});
						return;
					}
					
					const userEmail = store.userInfo.username;
					
					// 从email表中查询邮件
					const emailRes = await db.collection('email')
						.doc(this.mailId)
						.get();
					
					if (emailRes.result.data.length === 0) {
						uni.showToast({
							title: '邮件不存在',
							icon: 'error'
						});
						setTimeout(() => {
							uni.navigateBack();
						}, 1500);
						return;
					}
					
					this.mail = emailRes.result.data[0];
					
					// 判断邮件类型：对比to字段和当前用户邮箱
					this.determineMailType(userEmail);
					
					// 处理邮件内容
					this.processEmailContent();
					
					console.log('邮件详情加载成功:', this.mail);
					
				} catch (error) {
					console.error('加载邮件详情失败:', error);
					uni.showToast({
						title: '加载失败',
						icon: 'error'
					});
				}
			},
			
			// 判断邮件类型
			determineMailType(userEmail) {
				if (this.mail.to && this.mail.to.length > 0) {
					// 检查to字段中是否包含当前用户邮箱
					const isRecipient = this.mail.to.some(recipient => {
						if (typeof recipient === 'string') {
							return recipient === userEmail;
						} else if (typeof recipient === 'object' && recipient.email) {
							return recipient.email === userEmail;
						}
						return false;
					});
					
					this.mailType = isRecipient ? 'received' : 'sent';
				} else {
					// 默认为收件箱邮件
					this.mailType = 'received';
				}
				
				console.log('邮件类型判断:', this.mailType, '用户邮箱:', userEmail);
			},
			
			// 处理邮件内容
			processEmailContent() {
				if (!this.mail.content) return;
				
				let htmlContent = '';
				
				// 获取HTML内容
				if (this.mail.content.html) {
					htmlContent = this.mail.content.html;
				} else if (this.mail.content.text) {
					htmlContent = this.convertTextToHtml(this.mail.content.text);
				} else if (typeof this.mail.content === 'string') {
					htmlContent = this.isValidHtml(this.mail.content) ? 
						this.mail.content : this.convertTextToHtml(this.mail.content);
				}
				
				if (htmlContent) {
					// 清理HTML内容
					const cleanHtml = this.sanitizeHtml(htmlContent);
					
					// 提取图片
					this.extractedImages = this.extractImages(cleanHtml);
					
					// 根据平台处理内容
					// #ifdef H5
					this.processedHtmlContent = this.processHtmlForH5(cleanHtml);
					// #endif
					
					// #ifdef APP-PLUS || MP
					this.processedNodes = this.processHtmlForRichText(cleanHtml);
					// #endif
				}
			},
			
			// 检查是否为有效的HTML内容
			isValidHtml(str) {
				return /<[a-z][\s\S]*>/i.test(str);
			},
			
			// 将纯文本转换为HTML格式
			convertTextToHtml(text) {
				return text.replace(/\n/g, '<br>').replace(/\s/g, '&nbsp;');
			},
			
			// 格式化文件大小
			formatFileSize(size) {
				if (!size || size === 0) return '未知大小';
				if (size < 1024) return size + ' B';
				if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB';
				if (size < 1024 * 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + ' MB';
				return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
			},
			
			// 下载附件
			downloadFile(file) {
				console.log('下载文件:', file);
				
				if (!file.url) {
					uni.showToast({
						title: '文件链接不存在',
						icon: 'none'
					});
					return;
				}
				
				// 获取临时下载链接
				uniCloud.getTempFileURL({
					fileList: [file.url],
				}).then(res => {
					if (res.fileList && res.fileList.length > 0) {
						const tempUrl = res.fileList[0]?.tempFileURL;
						if (tempUrl) {
							// 在H5端打开下载链接
							// #ifdef H5
							const link = document.createElement('a');
							link.href = tempUrl;
							link.download = file.name || 'attachment';
							link.target = '_blank';
							document.body.appendChild(link);
							link.click();
							document.body.removeChild(link);
							
							uni.showToast({
								title: '开始下载',
								icon: 'success'
							});
							// #endif
							
							// 在App端使用downloadFile
							// #ifdef APP-PLUS
							uni.downloadFile({
								url: tempUrl,
								success: (downloadRes) => {
									if (downloadRes.statusCode === 200) {
										uni.showToast({
											title: '下载成功',
											icon: 'success'
										});
										
										// 可以选择保存到相册或文件管理器
										uni.saveFile({
											tempFilePath: downloadRes.tempFilePath,
											success: (saveRes) => {
												console.log('文件保存成功:', saveRes.savedFilePath);
											}
										});
									} else {
										uni.showToast({
											title: '下载失败',
											icon: 'none'
										});
									}
								},
								fail: (err) => {
									console.error('下载失败:', err);
									uni.showToast({
										title: '下载失败',
										icon: 'none'
									});
								}
							});
							// #endif
						} else {
							uni.showToast({
								title: '获取下载链接失败',
								icon: 'none'
							});
						}
					}
				}).catch(err => {
					console.error('获取临时链接失败:', err);
					uni.showToast({
						title: '获取下载链接失败',
						icon: 'none'
	});
				});
			},
			
			// 返回上一页
			goBack() {
				uni.navigateBack();
			},
			
			// 切换收藏状态
			async toggleFavorite() {
				try {
					const store = this.$store || (await import('@/uni_modules/uni-id-pages/common/store.js')).store;
					if (!store.hasLogin || !store.userInfo?.username) {
						uni.showToast({
							title: '请先登录',
							icon: 'none'
						});
						return;
					}
					
					const userEmail = store.userInfo.username;
					const db = uniCloud.database();
					
					// 查询用户的收藏记录
					const favoritesRes = await db.collection('favourites')
						.where({
							'user_email': userEmail
						})
						.get();
					
					let favorites = [];
					let recordId = null;
					
					if (favoritesRes.result.data.length > 0) {
						// 用户已有收藏记录
						const favoriteRecord = favoritesRes.result.data[0];
						favorites = favoriteRecord.favorites || [];
						recordId = favoriteRecord._id;
					}
					
					// 检查当前邮件是否已收藏
					const currentlyFavorited = favorites.some(item => item.mail_id === this.mailId);
					
					if (currentlyFavorited) {
						// 取消收藏 - 从数组中移除该邮件
						favorites = favorites.filter(item => item.mail_id !== this.mailId);
						this.isFavorite = false;
					} else {
						// 添加收藏 - 添加新的收藏对象
						const newFavorite = {
							mail_id: this.mailId,
							folder: "默认收藏夹",
							tags: [],
							starred: false,
							created_at: new Date()
						};
						favorites.push(newFavorite);
						this.isFavorite = true;
					}
					
					// 更新数据库
					if (recordId) {
						// 更新现有记录
						await db.collection('favourites')
							.doc(recordId)
							.update({
								'favorites': favorites
							});
					} else {
						// 创建新记录
						await db.collection('favourites')
							.add({
								'user_email': userEmail,
								'favorites': favorites
							});
					}
					
					// 显示提示
					const message = this.isFavorite ? '已收藏' : '已取消收藏';
					uni.showToast({
						title: message,
						icon: 'success',
						duration: 1500
					});
					
					// 如果取消收藏，延迟返回上一页
					if (!this.isFavorite) {
						setTimeout(() => {
							uni.navigateBack();
						}, 1500);
					}
					
				} catch (error) {
					console.error('收藏操作失败:', error);
					uni.showToast({
						title: '操作失败',
						icon: 'error',
						duration: 1500
					});
				}
			},
			
			// 获取头像文本
			getAvatarText(name) {
				if (!name) return '?';
				return name.charAt(0).toUpperCase();
			},
			
			// 获取头像颜色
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
			
			// 格式化完整日期
			formatFullDate(timestamp) {
				if (!timestamp) return '未知时间';
				
				const date = new Date(timestamp);
				const year = date.getFullYear();
				const month = String(date.getMonth() + 1).padStart(2, '0');
				const day = String(date.getDate()).padStart(2, '0');
				const hour = String(date.getHours()).padStart(2, '0');
				const minute = String(date.getMinutes()).padStart(2, '0');
				
				return `${year}年${month}月${day}日 ${hour}:${minute}`;
			},
			
			// 清理HTML内容
			sanitizeHtml(html) {
				let cleaned = html.replace(/<script[\s\S]*?<\/script>/gi, '');
				cleaned = cleaned.replace(
					/<(iframe|embed|object|applet|form|input|button|textarea|select|option)[\s\S]*?<\/\1>/gi, '');
				cleaned = cleaned.replace(
					/<(iframe|embed|object|applet|form|input|button|textarea|select|option)[^>]*\/?>/gi, '');
				cleaned = cleaned.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, '');
				cleaned = cleaned.replace(/\s+on\w+\s*=\s*[^>\s]+/gi, '');
				return cleaned;
			},
			
			// 处理HTML内容用于H5显示
			processHtmlForH5(html) {
				const that = this;
				const processedHtml = html.replace(/<img([^>]*?)src\s*=\s*['"]([^'"]+)['"]([^>]*?)>/gi, function(match,
					before, src, after) {
					let fullSrc = src;
					if (src.startsWith('//')) {
						fullSrc = 'https:' + src;
					} else if (!src.startsWith('http')) {
						return match;
					}
					return `<img${before}src="${fullSrc}"${after} onclick="window.previewEmailImage('${fullSrc}')" style="max-width: 100%; width: auto; height: auto; display: block; margin: 16px auto; border-radius: 8px; cursor: pointer; box-shadow: 0 4px 16px rgba(0,0,0,0.1);">`;
				});
				
				// #ifdef H5
				if (typeof window !== 'undefined') {
					window.previewEmailImage = function(src) {
						that.previewImage(src);
					};
				}
				// #endif
				
				return `<div class="email-content-wrapper">${processedHtml}</div>`;
			},
			
			// 处理HTML内容用于rich-text显示
			processHtmlForRichText(html) {
				try {
					let simplified = html;
					simplified = simplified.replace(/<(div|section|article|header|footer|nav|aside)[^>]*>/gi, '<p>');
					simplified = simplified.replace(/<\/(div|section|article|header|footer|nav|aside)>/gi, '</p>');
					simplified = simplified.replace(/<img([^>]*?)src\s*=\s*['"]([^'"]+)['"]([^>]*?)>/gi, function(match,
						before, src, after) {
						let fullSrc = src;
						if (src.startsWith('//')) {
							fullSrc = 'https:' + src;
						} else if (!src.startsWith('http')) {
							return '[图片]';
						}
						return `<img src="${fullSrc}" style="max-width: 100%; width: auto; height: auto; display: block; margin: 16px auto; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.1);">`;
					});
					simplified = simplified.replace(/style\s*=\s*["'][^"']*["']/gi, '');
					simplified = simplified.replace(/<(table|tr|td|th|thead|tbody)[^>]*>/gi, '');
					simplified = simplified.replace(/<\/(table|tr|td|th|thead|tbody)>/gi, ' ');
					simplified = simplified.replace(/<ul[^>]*>/gi, '');
					simplified = simplified.replace(/<\/ul>/gi, '');
					simplified = simplified.replace(/<ol[^>]*>/gi, '');
					simplified = simplified.replace(/<\/ol>/gi, '');
					simplified = simplified.replace(/<li[^>]*>/gi, '• ');
					simplified = simplified.replace(/<\/li>/gi, '\n');
					return simplified;
				} catch (error) {
					console.error('处理rich-text内容失败:', error);
					return this.stripHtmlTags(html);
				}
			},
			
			// 提取图片
			extractImages(htmlContent) {
				const images = [];
				const imgRegex = /<img[^>]+src\s*=\s*['"]([^'"]+)['"][^>]*>/gi;
				let match;
				
				while ((match = imgRegex.exec(htmlContent)) !== null) {
					let src = match[1];
					if (src) {
						if (src.startsWith('//')) {
							src = 'https:' + src;
						}
						if (src.startsWith('http') && !images.includes(src)) {
							images.push(src);
						}
					}
				}
				
				return images;
			},
			
			// 移除HTML标签
			stripHtmlTags(html) {
				return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
			},
			
			// 预览图片
			previewImage(currentImage) {
				let urls = this.extractedImages;
				let current = 0;
				
				if (typeof currentImage === 'string') {
					const index = urls.indexOf(currentImage);
					if (index !== -1) {
						current = index;
					}
				}
				
				if (urls.length === 0) {
					uni.showToast({
						title: '没有可预览的图片',
						icon: 'none'
					});
					return;
				}
				
				uni.previewImage({
					current: current,
					urls: urls,
					fail: (err) => {
						console.error('预览图片失败:', err);
						uni.showToast({
							title: '图片预览失败',
							icon: 'error'
						});
					}
				});
			}
		},
		onUnload() {
			// #ifdef H5
			if (typeof window !== 'undefined' && window.previewEmailImage) {
				delete window.previewEmailImage;
			}
			// #endif
		}
	};
</script>

<style scoped>
	.email-detail {
		min-height: 100vh;
		position: relative;
	}

	.email-detail::before {
		content: '';
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		pointer-events: none;
		z-index: -1;
	}

	/* 顶部操作栏样式 */
	.header-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 30rpx 40rpx 10rpx 40rpx;
		background: rgba(255, 255, 255, 0.1);
		position: sticky;
		top: 0;
		z-index: 999;
		backdrop-filter: blur(20px);
		-webkit-backdrop-filter: blur(20px);
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.header-left {
		display: flex;
		align-items: center;
	}

	.header-right {
		display: flex;
		align-items: center;
		gap: 32rpx;
	}

	.header-icon {
		width: 56rpx;
		height: 56rpx;
		border-radius: 16rpx;
		transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.1);
		padding: 12rpx;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.header-icon:hover {
		transform: translateY(-2rpx) scale(1.05);
		box-shadow: 0 8rpx 30rpx rgba(0, 0, 0, 0.2);
	}

	.header-icon:active {
		transform: scale(0.95);
		box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.2);
	}

	.content-container {
		height: calc(100vh - 120rpx);
		padding-bottom: 50rpx;
		overflow-x: hidden;
	}

	.email-header {
		backdrop-filter: blur(30px);
		-webkit-backdrop-filter: blur(30px);
		padding: 50rpx 40rpx 40rpx 40rpx;
		margin: 20rpx 30rpx 0 30rpx;
		border-radius: 28rpx;
		box-shadow: 0 8rpx 40rpx rgba(0, 0, 0, 0.1);
		border: 1px solid rgba(255, 255, 255, 0.3);
		position: relative;
		overflow: hidden;
	}

	.email-header::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 4rpx;
	}

	.subject-section {
		margin-bottom: 40rpx;
	}

	.subject {
		font-size: 40rpx;
		font-weight: 700;
		color: #1a1a1a;
		line-height: 1.4;
		word-wrap: break-word;
		text-shadow: 0 2rpx 4rpx rgba(0, 0, 0, 0.05);
	}

	.sender-info {
		display: flex;
		align-items: center;
		margin-bottom: 30rpx;
	}

	.avatar-box {
		width: 96rpx;
		height: 96rpx;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-right: 32rpx;
		flex-shrink: 0;
		box-shadow: 0 6rpx 24rpx rgba(0, 0, 0, 0.15);
		border: 3px solid rgba(255, 255, 255, 0.5);
		position: relative;
	}

	.avatar-box::after {
		content: '';
		position: absolute;
		top: -3px;
		left: -3px;
		right: -3px;
		bottom: -3px;
		border-radius: 50%;
		z-index: -1;
	}

	.avatar-text {
		color: #ffffff;
		font-size: 36rpx;
		font-weight: 700;
		text-shadow: 0 2rpx 4rpx rgba(0, 0, 0, 0.3);
	}

	.sender-details {
		flex: 1;
		display: flex;
		flex-direction: column;
	}

	.sender-name {
		font-size: 34rpx;
		font-weight: 600;
		color: #1a1a1a;
		margin-bottom: 12rpx;
	}

	.sender-email {
		font-size: 28rpx;
		color: #666;
		opacity: 0.9;
	}

	.date-info {
		padding-top: 24rpx;
		border-top: 1px solid rgba(0, 0, 0, 0.08);
		margin-top: 8rpx;
	}

	.send-date {
		font-size: 28rpx;
		color: #666;
		opacity: 0.9;
	}

	.email-body {
		backdrop-filter: blur(30px);
		-webkit-backdrop-filter: blur(30px);
		padding: 40rpx;
		margin: 30rpx 30rpx 0 30rpx;
		border-radius: 28rpx;
		box-shadow: 0 8rpx 40rpx rgba(0, 0, 0, 0.1);
		border: 1px solid rgba(255, 255, 255, 0.3);
		position: relative;
		overflow-x: hidden;
		word-wrap: break-word;
	}

	.html-content,
	.rich-text-content {
		line-height: 1.9;
		font-size: 32rpx;
		color: #333;
		word-wrap: break-word;
		overflow-x: hidden;
		max-width: 100%;
	}

	/* 附件区域样式 */
	.attachment-section {
		margin: 30rpx 30rpx 0 30rpx;
		backdrop-filter: blur(30px);
		-webkit-backdrop-filter: blur(30px);
		border-radius: 28rpx;
		box-shadow: 0 8rpx 40rpx rgba(0, 0, 0, 0.1);
		border: 1px solid rgba(255, 255, 255, 0.3);
		overflow: hidden;
		position: relative;
		pointer-events: auto;
	}

	.attachment-section::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 4rpx;
		pointer-events: none;
		z-index: 1;
	}

	.attachment-header {
		display: flex;
		align-items: center;
		padding: 36rpx 40rpx 32rpx 40rpx;
		border-bottom: 1px solid rgba(82, 196, 26, 0.1);
		position: relative;
		z-index: 2;
		transition: all 0.3s ease;
	}

	.attachment-header:hover {
		background: linear-gradient(135deg,
				rgba(82, 196, 26, 0.08) 0%,
				rgba(115, 209, 61, 0.08) 100%);
	}

	.attachment-title {
		font-size: 32rpx;
		font-weight: 600;
		color: #262626;
		flex: 1;
	}

	.file-list {
		padding: 24rpx;
		display: flex;
		flex-direction: column;
		gap: 20rpx;
		position: relative;
		z-index: 2;
	}

	.file-item {
		display: flex;
		align-items: center;
		padding: 28rpx;
		background: linear-gradient(135deg,
				rgba(255, 255, 255, 0.8) 0%,
				rgba(255, 255, 255, 0.6) 100%);
		border-radius: 20rpx;
		border: 1px solid rgba(0, 0, 0, 0.06);
		transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
		position: relative;
		overflow: hidden;
		pointer-events: auto;
		animation: fileItemSlide 0.4s ease-out;
		animation-fill-mode: both;
	}

	.file-item::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(135deg,
				rgba(82, 196, 26, 0.02) 0%,
				rgba(115, 209, 61, 0.02) 100%);
		opacity: 0;
		transition: all 0.3s ease;
		pointer-events: none;
		z-index: 1;
	}

	.file-item:hover::before {
		opacity: 1;
	}

	.file-item:hover {
		transform: translateY(-2rpx);
		box-shadow: 0 12rpx 40rpx rgba(82, 196, 26, 0.15);
		border-color: rgba(82, 196, 26, 0.2);
	}

	.file-item:active {
		transform: scale(0.98);
	}

	.file-icon {
		width: 56rpx;
		height: 56rpx;
		border-radius: 14rpx;
		background: linear-gradient(135deg, #1890ff 0%, #36cfc9 100%);
		display: flex;
		align-items: center;
		justify-content: center;
		margin-right: 24rpx;
		box-shadow: 0 4rpx 16rpx rgba(24, 144, 255, 0.3);
		flex-shrink: 0;
		position: relative;
		z-index: 2;
	}

	.file-icon .iconfont {
		color: #ffffff;
		font-size: 28rpx;
		font-weight: 600;
	}

	.file-info {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-width: 0;
		position: relative;
		z-index: 2;
	}

	.file-name {
		font-size: 30rpx;
		font-weight: 600;
		color: #262626;
		margin-bottom: 8rpx;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.file-size {
		font-size: 26rpx;
		color: #8c8c8c;
		font-weight: 500;
	}

	.file-actions {
		display: flex;
		align-items: center;
		gap: 20rpx;
		flex-shrink: 0;
		position: relative;
		z-index: 10;
		pointer-events: auto;
	}

	.download-btn {
		position: relative;
		z-index: 11;
		pointer-events: auto;
		min-width: 60rpx;
		min-height: 60rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 12rpx;
		transition: all 0.3s ease;
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
		background: rgba(255, 255, 255, 0.9);
		border: 1px solid rgba(0, 0, 0, 0.1);
	}

	.download-btn:hover {
		background: rgba(255, 255, 255, 1);
		border-color: rgba(24, 144, 255, 0.3);
		box-shadow: 0 4rpx 16rpx rgba(24, 144, 255, 0.2);
		transform: translateY(-1rpx);
	}

	.download-btn:active {
		transform: scale(0.95);
		box-shadow: 0 2rpx 8rpx rgba(24, 144, 255, 0.3);
	}

	/* 图片样式修复 */
	.html-content img,
	.rich-text-content img {
		max-width: 100% !important;
		width: auto !important;
		height: auto !important;
		display: block !important;
		margin: 24rpx auto !important;
		border-radius: 16rpx !important;
		box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.1) !important;
		object-fit: contain !important;
		min-width: 0 !important;
	}

	/* 响应式调整 */
	@media (max-width: 750rpx) {
		.header-bar {
			padding: 24rpx 24rpx 8rpx 24rpx;
		}

		.header-icon {
			width: 52rpx;
			height: 52rpx;
		}

		.header-right {
			gap: 26rpx;
		}

		.email-header {
			padding: 40rpx 30rpx 32rpx 30rpx;
			margin: 16rpx 24rpx 0 24rpx;
		}

		.email-body {
			padding: 32rpx;
			margin: 24rpx 24rpx 0 24rpx;
		}

		.attachment-section {
			margin: 24rpx 24rpx 0 24rpx;
		}

		.subject {
			font-size: 36rpx;
		}

		.avatar-box {
			width: 88rpx;
			height: 88rpx;
			margin-right: 28rpx;
		}

		.avatar-text {
			font-size: 32rpx;
		}

		.file-item {
			padding: 24rpx;
		}

		.file-icon {
			width: 52rpx;
			height: 52rpx;
			margin-right: 20rpx;
		}
	}

	/* 动画效果 */
	.email-header,
	.email-body,
	.attachment-section {
		animation: fadeInUp 0.6s ease-out;
		transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
	}

	.header-bar {
		animation: slideInDown 0.5s ease-out;
		transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
	}

	@keyframes fadeInUp {
		from {
			opacity: 0;
			transform: translateY(40rpx);
		}

		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@keyframes slideInDown {
		from {
			opacity: 0;
			transform: translateY(-40rpx);
		}

		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	/* 头像呼吸动画 */
	.avatar-box {
		animation: avatarPulse 4s ease-in-out infinite;
	}

	@keyframes avatarPulse {
		0%, 100% {
			transform: scale(1);
		}

		50% {
			transform: scale(1.05);
		}
	}

	/* 文件项目入场动画 */
	.file-item:nth-child(1) {
		animation-delay: 0.1s;
	}

	.file-item:nth-child(2) {
		animation-delay: 0.2s;
	}

	.file-item:nth-child(3) {
		animation-delay: 0.3s;
	}

	.file-item:nth-child(4) {
		animation-delay: 0.4s;
	}

	.file-item:nth-child(5) {
		animation-delay: 0.5s;
	}

	@keyframes fileItemSlide {
		from {
			opacity: 0;
			transform: translateX(-30rpx);
		}

		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	/* 滚动条样式优化 */
	.content-container::-webkit-scrollbar {
		width: 6rpx;
	}

	.content-container::-webkit-scrollbar-track {
		background: rgba(255, 255, 255, 0.1);
		border-radius: 3rpx;
	}

	.content-container::-webkit-scrollbar-thumb {
		background: rgba(255, 255, 255, 0.3);
		border-radius: 3rpx;
		transition: background 0.3s ease;
	}

	.content-container::-webkit-scrollbar-thumb:hover {
		background: rgba(255, 255, 255, 0.5);
	}

	/* 优化滚动性能 */
	.content-container {
		scroll-behavior: smooth;
		-webkit-overflow-scrolling: touch;
	}

	/* 深色模式适配 */
	@media (prefers-color-scheme: dark) {
		.email-detail {
			background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
		}

		.email-header,
		.email-body,
		.attachment-section {
			background: rgba(40, 44, 52, 0.95);
			border: 1px solid rgba(255, 255, 255, 0.1);
		}

		.subject,
		.sender-name {
			color: #ffffff;
		}

		.sender-email,
		.send-date,
		.file-size {
			color: #a8a8a8;
		}

		.file-name {
			color: #ffffff;
		}

		.file-item {
			background: linear-gradient(135deg,
					rgba(60, 60, 60, 0.8) 0%,
					rgba(50, 50, 50, 0.6) 100%);
			border: 1px solid rgba(255, 255, 255, 0.1);
		}
	}
</style>