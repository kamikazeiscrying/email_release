<template>
	<view class="email-detail pageBg">
		<!-- 顶部操作栏 -->
		<view class="header-bar">
			<view class="header-left">
				<image class="header-icon" src="/static/images/fanhui.png" @tap="goBack"></image>
			</view>
			<view class="header-right" v-if="mailType !== 'trash'">
				<image class="header-icon" :src="favoriteIcon" @tap="toggleFavorite"></image>
				<image class="header-icon delete-icon" src="/static/images/shanchu.png" @tap="deleteEmail"></image>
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
					<text class="send-date">时间：{{ formatFullDate(mail.date) }}</text>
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
			<!-- 附件展示区域 - 只在有附件时显示 -->
			<view class="attachment-section" v-if="attachments && attachments.length > 0">
				<view class="attachment-header">
					<text class="attachment-title">附件 ({{ attachments.length }})</text>
				</view>
				<view class="file-list">
					<view class="file-item" v-for="(file, index) in attachments" :key="index">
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
	import {
		store
	} from '@/uni_modules/uni-id-pages/common/store.js';
	export default {
		name: "EmailDetail",
		data() {
			return {
				mail: {},
				attachments: [], // 新增：附件数组
				processedNodes: '',
				processedHtmlContent: '',
				extractedImages: [],
				isFavorite: false,
				mailType: 'inbox',
				recipientName: '',
				recipientEmail: '',
				mailId: '' // 新增：存储邮件ID
			};
		},
		computed: {
			favoriteIcon() {
				return this.isFavorite ? '/static/images/shoucang-yishoucang.png' : '/static/images/shoucang.png';
			},
			displayName() {
				// 根据mailType判断显示发送人还是收件人信息
				if (this.mailType === 'sent') {
					// 已发送邮件：显示收件人信息
					return this.recipientName || this.recipientEmail || '未知收件人';
				} else if (this.mailType === 'mylike' || this.mailType === 'trash') {
					// 收藏和回收站：需要根据邮件来源判断
					// 检查邮件是否来自已发送（通过邮件字段判断）
					if (this.isFromSentMail()) {
						// 来自已发送：显示收件人信息
						return this.recipientName || this.recipientEmail || '未知收件人';
					} else {
						// 来自收件箱：显示发送人信息
						return this.mail.fromname || '未知发件人';
					}
				} else {
					// 收件箱邮件：显示发送人信息
					return this.mail.fromname || '未知发件人';
				}
			},
			displayEmail() {
				// 根据mailType判断显示发送人还是收件人邮箱
				if (this.mailType === 'sent') {
					// 已发送邮件：显示收件人邮箱
					return this.recipientEmail || '';
				} else if (this.mailType === 'mylike' || this.mailType === 'trash') {
					// 收藏和回收站：需要根据邮件来源判断
					if (this.isFromSentMail()) {
						// 来自已发送：显示收件人邮箱
						return this.recipientEmail || '';
					} else {
						// 来自收件箱：显示发送人邮箱
						return this.mail.frommail || '';
					}
				} else {
					// 收件箱邮件：显示发送人邮箱
					return this.mail.frommail || '';
				}
			}
		},
		async onLoad(options) {
			console.log('接收到的参数:', options);
			// 先设置mailType
			if (options.mailType) {
				this.mailType = options.mailType;
			}

			if (options.mail) {
				try {
					this.mail = JSON.parse(decodeURIComponent(options.mail));
					console.log('解析后的邮件数据:', this.mail);
					console.log('邮件来源:', this.mailType);

					// 检测邮件类型
					this.detectMailType();

					if (this.mail.originalContent) {
						this.mail.content = this.mail.originalContent;
					}

					// 根据邮件类型或来源解析收件人信息
					if (this.mailType === 'sent' || this.isFromSentMail()) {
						this.parseRecipientInfo();
					}

					// 获取邮件ID
					this.getMailId();

					// 检查收藏状态
					await this.checkFavoriteStatus();

					// 加载附件数据
					await this.loadAttachments();

					this.processEmailContent();
				} catch (error) {
					console.error('解析邮件数据失败:', error);
					uni.showToast({
						title: '邮件数据错误',
						icon: 'error'
					});
				}
			} else {
				console.error('未接收到邮件数据');
				uni.showToast({
					title: '未找到邮件数据',
					icon: 'error'
				});
			}
		},
		methods: {
			// 判断邮件是否来自已发送
			isFromSentMail() {
				// 通过多种方式判断邮件是否来自已发送
				// 1. 检查是否有已发送特有的字段
				if (this.mail.status || this.mail.recipientDisplayName) {
					return true;
				}

				// 2. 检查to字段（已发送邮件通常有to字段）
				if (this.mail.to && (Array.isArray(this.mail.to) || typeof this.mail.to === 'object' || typeof this.mail
						.to === 'string')) {
					return true;
				}

				// 3. 检查是否有from字段但没有fromname和frommail（可能是已发送邮件）
				if (this.mail.from && !this.mail.fromname && !this.mail.frommail) {
					return true;
				}

				// 4. 检查mailId是否包含sent标识
				if (this.mailId && this.mailId.includes('sent_')) {
					return true;
				}

				// 5. 检查邮件对象是否包含已发送相关标识
				if (this.mail.mailType === 'sent' || this.mail.type === 'sent') {
					return true;
				}

				// 6. 检查发送人是否是当前用户（表示是已发送邮件）
				const store = this.$store || uni.getStorageSync('userInfo');
				if (store && store.userInfo && store.userInfo.username) {
					const currentUserEmail = store.userInfo.username;
					if (this.mail.from && this.mail.from.email === currentUserEmail) {
						return true;
					}
				}

				// 默认认为是收件箱邮件
				return false;
			},
			// 修改现有的detectMailType方法，增加对收藏和回收站的处理
			detectMailType() {
				// 如果已经明确指定了mailType，则优先使用
				if (this.mailType && (this.mailType === 'mylike' || this.mailType === 'trash')) {
					// 对于收藏和回收站，保持原有类型，但需要解析收件人信息
					if (this.isFromSentMail()) {
						this.parseRecipientInfo();
					}
					console.log('收藏/回收站邮件类型:', this.mailType, '是否来自已发送:', this.isFromSentMail());
					return;
				}

				// 原有的检测逻辑
				if (this.mail.status || this.mail.to || this.mail.recipientDisplayName) {
					this.mailType = 'sent';
				} else if (this.mail.fromname || this.mail.frommail) {
					this.mailType = 'inbox';
				} else {
					this.mailType = 'inbox';
				}
				console.log('检测到的邮件类型:', this.mailType);
			},
			// 新增：获取邮件ID
			getMailId() {
				const store = this.$store || uni.getStorageSync('userInfo');
				const userEmail = store?.userInfo?.username || '';

				if (this.mail._id) {
					this.mailId = this.mail._id;
				} else if (this.mailType === 'inbox' && this.mail.messageId) {
					this.mailId = `inbox_${userEmail}_${this.mail.messageId}`;
				} else if ((this.mailType === 'sent' || this.isFromSentMail()) && this.mail.subject && this.mail.date) {
					this.mailId =
						`sent_${userEmail}_${new Date(this.mail.date).getTime()}_${this.mail.subject || 'no_subject'}`;
				} else {
					// 生成一个临时ID
					this.mailId = `temp_${userEmail}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
				}
				console.log('生成的邮件ID:', this.mailId);
			},

			// 新增：检查收藏状态
			async checkFavoriteStatus() {
				try {
					if (!store.hasLogin || !store.userInfo?.username) {
						console.log('用户未登录，无法检查收藏状态');
						return;
					}

					const userEmail = store.userInfo.username;
					console.log(userEmail)
					const db = uniCloud.database();

					const favoritesRes = await db.collection('favourites')
						.where({
							'user_email': userEmail
						})
						.get();
					if (favoritesRes.result.data.length > 0) {
						const favoriteRecord = favoritesRes.result.data[0];
						const favorites = favoriteRecord.favorites || [];
						this.isFavorite = favorites.includes(this.mailId);
						console.log('收藏状态检查结果:', this.isFavorite);
					} else {
						this.isFavorite = false;
						console.log('未找到收藏记录，默认为未收藏');
					}
				} catch (error) {
					console.error('检查收藏状态失败:', error);
					this.isFavorite = false;
				}
			},

			// 修改 loadAttachments 方法，增加更完整的查询逻辑
			async loadAttachments() {
				try {
					// 如果邮件对象中已经有附件数据，直接使用
					if (this.mail.attachments && Array.isArray(this.mail.attachments)) {
						this.attachments = this.mail.attachments;
						console.log('从邮件对象获取附件:', this.attachments);
						return;
					}

					// 根据邮件类型和ID查询数据库
					const db = uniCloud.database();
					let queryResult = null;

					if (this.mail._id) {
						// 有明确的邮件ID，直接查询
						queryResult = await db.collection('email').doc(this.mail._id).get();
					} else if (this.mailType === 'inbox' && this.mail.messageId) {
						// 收件箱邮件，通过messageId查询
						queryResult = await db.collection('email')
							.where({
								'messageId': this.mail.messageId
							})
							.get();
					} else if (this.mailType === 'sent' && this.mail.subject && this.mail.date) {
						// 发件箱邮件，通过主题和时间查询
						const store = this.$store || (await import('@/uni_modules/uni-id-pages/common/store.js'))
							.store;
						if (store.hasLogin && store.userInfo?.username) {
							queryResult = await db.collection('email')
								.where({
									'from.email': store.userInfo.username,
									'subject': this.mail.subject,
									'createdAt': db.command.gte(new Date(this.mail.date).getTime() -
										60000), // 前后1分钟内
									'createdAt': db.command.lte(new Date(this.mail.date).getTime() + 60000)
								})
								.get();
						}
					}

					if (queryResult && queryResult.result.data && queryResult.result.data.length > 0) {
						const emailData = queryResult.result.data[0];
						this.attachments = emailData.attachments || [];
						console.log('从数据库获取附件:', this.attachments);
					} else {
						this.attachments = [];
					}

				} catch (error) {
					console.error('加载附件失败:', error);
					this.attachments = [];
				}
			},

			// 新增：格式化文件大小
			formatFileSize(size) {
				if (!size || size === 0) return '未知大小';
				if (size < 1024) return size + ' B';
				if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB';
				if (size < 1024 * 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + ' MB';
				return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
			},

			// 新增：下载附件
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
												console.log('文件保存成功:', saveRes
													.savedFilePath);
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

			// 解析收件人信息
			parseRecipientInfo() {
				if (this.mail.recipientDisplayName) {
					this.recipientName = this.mail.recipientDisplayName;
				}

				if (this.mail.to) {
					if (Array.isArray(this.mail.to)) {
						this.recipientEmail = this.mail.to[0]?.email || this.mail.to[0] || '';
					} else if (typeof this.mail.to === 'object') {
						this.recipientEmail = this.mail.to.email || '';
					} else if (typeof this.mail.to === 'string') {
						this.recipientEmail = this.mail.to;
					}
				}

				if (!this.recipientName && this.recipientEmail) {
					if (this.recipientEmail.includes('@')) {
						this.recipientName = this.recipientEmail.split('@')[0];
					} else {
						this.recipientName = this.recipientEmail;
					}
				}

				console.log('解析到的收件人信息:', {
					recipientName: this.recipientName,
					recipientEmail: this.recipientEmail
				});
			},

			// 处理邮件内容
			processEmailContent() {
				let content = '';

				if (!this.mail.content) {
					content = '邮件内容为空';
				} else if (typeof this.mail.content === 'string') {
					content = this.mail.content;
				} else if (typeof this.mail.content === 'object') {
					content = this.mail.content.html ||
						this.mail.content.text ||
						this.mail.content.plain ||
						this.mail.content.body ||
						JSON.stringify(this.mail.content);
				} else {
					content = '邮件内容格式错误';
				}

				console.log('原始邮件内容:', this.mail.content);
				console.log('处理后的邮件内容:', content);

				if (!content || content.trim() === '') {
					this.processedNodes = '邮件内容为空';
					this.processedHtmlContent = '邮件内容为空';
					return;
				}

				if (this.isValidHtml(content)) {
					console.log('检测到HTML内容，进行HTML处理');
					this.extractedImages = this.extractImages(content);
					content = this.sanitizeHtml(content);
					this.processedHtmlContent = this.processHtmlForH5(content);
					this.processedNodes = this.processHtmlForRichText(content);
				} else {
					console.log('检测到纯文本内容，进行文本处理');
					const textContent = this.convertTextToHtml(content);
					this.processedHtmlContent = textContent;
					this.processedNodes = textContent;
					this.extractedImages = [];
				}
			},

			// 检查是否为有效的HTML内容
			isValidHtml(str) {
				const htmlPattern = /<[^>]+>/;
				return htmlPattern.test(str);
			},

			// 将纯文本转换为HTML格式
			convertTextToHtml(text) {
				return text
					.replace(/&/g, '&amp;')
					.replace(/</g, '&lt;')
					.replace(/>/g, '&gt;')
					.replace(/"/g, '&quot;')
					.replace(/'/g, '&#39;')
					.replace(/\n/g, '<br>')
					.replace(/\r/g, '');
			},

			goBack() {
				this.triggerExitAnimation();
				setTimeout(() => {
					uni.navigateBack()
				}, 200);
			},

			// 修改：收藏功能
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

					// 更新本地状态
					this.isFavorite = !currentlyFavorited;

					// 显示动画效果
					const favoriteIcon = document.querySelector('.header-right .header-icon:first-child');
					if (favoriteIcon) {
						favoriteIcon.classList.add('favorite-animation');
						setTimeout(() => {
							favoriteIcon.classList.remove('favorite-animation');
						}, 600);
					}

					// 显示提示
					const message = this.isFavorite ? '已收藏' : '已取消收藏';
					uni.showToast({
						title: message,
						icon: 'success',
						duration: 1500
					});

					console.log('收藏状态更新成功:', {
						mailId: this.mailId,
						isFavorite: this.isFavorite,
						totalFavorites: favorites.length
					});

				} catch (error) {
					console.error('收藏操作失败:', error);
					uni.showToast({
						title: '操作失败',
						icon: 'error',
						duration: 1500
					});
				}
			},

			async deleteEmail() {
				uni.showModal({
					title: '确认删除',
					content: '确定要删除这封邮件吗？',
					success: async (res) => {
						if (res.confirm) {
							this.triggerDeleteAnimation();

							try {
								await this.performDeleteEmail();

								uni.showToast({
									title: '删除成功',
									icon: 'success',
									duration: 1500
								});

								setTimeout(() => {
									this.goBack();
								}, 800);
							} catch (error) {
								console.error('删除邮件失败:', error);
								uni.showToast({
									title: '删除失败',
									icon: 'error',
									duration: 1500
								});
							}
						}
					}
				});
			},

			async performDeleteEmail() {
				const db = uniCloud.database();
				const store = this.$store || (await import('@/uni_modules/uni-id-pages/common/store.js')).store;

				if (!store.hasLogin || !store.userInfo?.username) {
					throw new Error('用户未登录');
				}

				const userEmail = store.userInfo.username;
				let deleteId = null;

				if (this.mailType === 'sent') {
					deleteId = this.mail._id;
				} else {
					if (this.mail._id && this.mail.matchedFromDb) {
						deleteId = this.mail._id;
					} else {
						deleteId =
							`inbox_${userEmail}_${new Date(this.mail.date).getTime()}_${this.mail.subject || 'no_subject'}`;
					}
				}

				if (!deleteId) {
					throw new Error('无法确定要删除的邮件');
				}

				console.log('准备删除邮件，deleteId:', deleteId);

				const deleteRes = await db.collection('delete')
					.where({
						'user_email': userEmail
					})
					.get();

				if (deleteRes.result.data.length > 0) {
					const deleteRecord = deleteRes.result.data[0];
					const recentlyDeleted = deleteRecord.recently_deleted || [];

					if (!recentlyDeleted.includes(deleteId)) {
						recentlyDeleted.push(deleteId);

						await db.collection('delete')
							.doc(deleteRecord._id)
							.update({
								'recently_deleted': recentlyDeleted
							});

						console.log('邮件删除成功，更新删除记录:', deleteId);
					} else {
						console.log('邮件已经被删除过了:', deleteId);
					}
				} else {
					await db.collection('delete')
						.add({
							'user_email': userEmail,
							'recently_deleted': [deleteId]
						});

					console.log('邮件删除成功，创建新删除记录:', deleteId);
				}
			},

			triggerExitAnimation() {
				const emailHeader = document.querySelector('.email-header');
				const emailBody = document.querySelector('.email-body');
				const headerBar = document.querySelector('.header-bar');

				if (emailHeader) emailHeader.classList.add('exit-animation');
				if (emailBody) emailBody.classList.add('exit-animation');
				if (headerBar) headerBar.classList.add('header-exit-animation');
			},

			triggerDeleteAnimation() {
				const emailHeader = document.querySelector('.email-header');
				const emailBody = document.querySelector('.email-body');

				if (emailHeader) emailHeader.classList.add('delete-animation');
				if (emailBody) emailBody.classList.add('delete-animation');
			},

			getAvatarText(name) {
				if (!name) return '?';
				return name.charAt(0).toUpperCase();
			},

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

			formatFullDate(dateStr) {
				if (!dateStr) return '未知时间';

				const date = new Date(dateStr);
				const year = date.getFullYear();
				const month = String(date.getMonth() + 1).padStart(2, '0');
				const day = String(date.getDate()).padStart(2, '0');
				const hour = String(date.getHours()).padStart(2, '0');
				const minute = String(date.getMinutes()).padStart(2, '0');

				return `${year}年${month}月${day}日 ${hour}:${minute}`;
			},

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

			stripHtmlTags(html) {
				return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
			},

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

	.delete-icon {
		background: rgba(255, 107, 107, 0.1);
		border: 1px solid rgba(255, 107, 107, 0.3);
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

	.html-content img,
	.rich-text-content img,
	.email-content-wrapper img {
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

		0%,
		100% {
			transform: scale(1);
		}

		50% {
			transform: scale(1.05);
		}
	}

	/* 文件项目入场动画 */
	.file-item {
		animation: fileItemSlide 0.4s ease-out;
		animation-fill-mode: both;
	}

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

	/* 微交互效果 */
	.attachment-header {
		transition: all 0.3s ease;
	}

	.attachment-header:hover {
		background: linear-gradient(135deg,
				rgba(82, 196, 26, 0.08) 0%,
				rgba(115, 209, 61, 0.08) 100%);
	}

	/* 加载状态动画 */
	.loading-shimmer {
		background: linear-gradient(90deg,
				rgba(255, 255, 255, 0.2) 0%,
				rgba(255, 255, 255, 0.4) 50%,
				rgba(255, 255, 255, 0.2) 100%);
		background-size: 200% 100%;
		animation: shimmer 1.5s infinite;
	}

	@keyframes shimmer {
		0% {
			background-position: -200% 0;
		}

		100% {
			background-position: 200% 0;
		}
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

		.file-actions .download-btn,
		.file-actions .preview-btn,
		.file-actions button,
		.file-actions .btn,
		.file-actions [class*="btn"] {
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

		.file-actions .download-btn:hover,
		.file-actions .preview-btn:hover,
		.file-actions button:hover,
		.file-actions .btn:hover,
		.file-actions [class*="btn"]:hover {
			background: rgba(255, 255, 255, 1);
			border-color: rgba(24, 144, 255, 0.3);
			box-shadow: 0 4rpx 16rpx rgba(24, 144, 255, 0.2);
			transform: translateY(-1rpx);
		}

		.file-actions .download-btn:active,
		.file-actions .preview-btn:active,
		.file-actions button:active,
		.file-actions .btn:active,
		.file-actions [class*="btn"]:active {
			transform: scale(0.95);
			box-shadow: 0 2rpx 8rpx rgba(24, 144, 255, 0.3);
		}

		.file-actions .iconfont {
			font-size: 32rpx;
			color: #1890ff;
			transition: color 0.3s ease;
		}

		.file-actions .download-btn:hover .iconfont,
		.file-actions .preview-btn:hover .iconfont {
			color: #40a9ff;
		}
	}
</style>