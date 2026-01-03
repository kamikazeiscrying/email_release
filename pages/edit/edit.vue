<template>
	<view class="edit pageBg">
		<view class="header-bar">
		  <view class="header-left">
		    <image class="header-icon" src="/static/images/fanhui.png" @tap="goBack"></image>
		  </view>
		</view>
		<!-- 收件人 -->
		<view class="title">
			<view class="input-with-prefix">
				<text class="prefix">收件人：</text>
				<input v-model="Information.to" type="text" placeholder="ta的邮箱~" class="prefixed-input" />
			</view>
		</view>
		<!-- 邮件主题 -->
		<view class="title">
			<view class="input-with-prefix">
				<text class="prefix">主题：</text>
				<input v-model="Information.subject" type="text" placeholder="你想表达什么" class="prefixed-input" />
			</view>
		</view>
		<!-- 邮件正文（富文本编辑器） -->
		<view class="content">
			<editor class="myEdit" placeholder="写点什么吧~~" show-img-size show-img-toolbar show-img-resize
				@ready="onEditReady" @focus="onFocus" @statuschange="onStatuschange"></editor>
		</view>
		<!-- 附件上传区域 -->
		<view class="attachment-section">
		  <view class="upload-btn" @click="uploadFile">
			<text class="iconfont icon-shangchuanwenjian"></text>
			<text>添加附件（最多5个）</text>
		  </view>
		  <view class="file-list" v-if="Information.attachments && Information.attachments.length">
			<view class="file-item" v-for="(file, index) in Information.attachments" :key="index">
			  <text class="file-name">{{ file.name }}</text>
			  <text class="file-size">{{ formatFileSize(file.size) }}</text>
			  
			  <view style="display: flex; align-items: center;">
			    <uni-icons type="eye" size="18" color="#2a6fd6" @click="previewFile(file)"></uni-icons>
			    <uni-icons class="closeempty" type="closeempty" size="18" style="margin-left: 16rpx;" @click="removeFile(index)"></uni-icons>
			  </view>
			</view>
		  </view>
		</view>
		<!-- 提交按钮 -->
		<view class="btnGroup-horizontal" :style="{paddingBottom: toolShow ? '100rpx' : '30rpx'}">
		  <button
		    @click="saveToDraft"
		    :disabled="!Information.to || !Information.subject"
		    class="custom-btn draft-btn"
		  >
		    <text class="btn-text">保存草稿</text>
		  </button>
		  <button
		    @click="onSubmit"
		    :disabled="!Information.to || !Information.subject"
		    class="custom-btn send-btn"
		  >
		    <text class="btn-text">发送邮件</text>
		  </button>
		</view>
		<!-- 工具栏 -->
		<view class="tools" v-if="toolShow">
			<view class="item" @click="clickHead">
				<text class="iconfont icon-zitibiaoti" :class="headShow ? 'active' : ''"></text>
			</view>
			<view class="item" @click="clickBold">
				<text class="iconfont icon-zitijiacu" :class="boldShow ? 'active': ''"></text>
			</view>
			<view class="item" @click="clickItalic">
				<text class="iconfont icon-zitixieti" :class="italicShow ? 'active' : ''"></text>
			</view>
			<view class="item" @click="clickDivider"><text class="iconfont icon-fengexian"></text></view>
			<view class="item" @click="clickInsertImage"><text class="iconfont icon-charutupian"></text></view>
			<view class="item" @click="editOk"><text class="iconfont icon-duigou_kuai"></text></view>
		</view>
	</view>
</template>

<script>
	import {
		store
	} from '@/uni_modules/uni-id-pages/common/store.js'
	const db = uniCloud.database()
	export default {
		data() {
			return {
				toolShow: false,
				headShow: false,
				boldShow: false,
				italicShow: false,
				editorCtx: null,
				emailId: null,
				smtpConfig: {
					host: 'smtp.qq.com',
					port: 465,
					secure: true,
					auth: {
						user: '',
						pass: ''
					}
				},
				Information: {
				  fromEmail: '',
				  fromName: '',
				  to: '',
				  subject: '',
				  content: '',
				  state: '',
				  attachments: []
				}
			};
		},
		onLoad(options) {
		  if (!store.hasLogin) {
		    uni.redirectTo({
		      url: '/uni_modules/uni-id-pages/pages/login/login-withpwd'
		    })
		    return 
		  }
		  
		  // 提取id参数
		  if (options.id) {
		    this.emailId = options.id;
		  }
		  if(options.to || options.username){
			  this.Information.to = options.to || options.username
		  }
		  
		  console.log('当前用户信息:', store.userInfo)
		  this.smtpConfig.auth.user = store.userInfo.username;
		  this.smtpConfig.auth.pass = store.userInfo.my_invite_code;
		  this.Information.fromEmail = store.userInfo.username;
		  this.Information.fromName = store.userInfo.nickname;
		},
		methods: {
			triggerExitAnimation() {
			  const emailHeader = document.querySelector('.email-header');
			  const emailBody = document.querySelector('.email-body');
			  const headerBar = document.querySelector('.header-bar');
			  
			  if (emailHeader) emailHeader.classList.add('exit-animation');
			  if (emailBody) emailBody.classList.add('exit-animation');
			  if (headerBar) headerBar.classList.add('header-exit-animation');
			},
			goBack() {
			  this.triggerExitAnimation();
			  setTimeout(() => {
				  uni.navigateBack()
			  }, 200);
			},
			// 加载草稿数据
			async loadDraft() {
			  try {
			    uni.showLoading({ title: '加载草稿中...' });
			
			    const res = await db.collection('email').doc(this.emailId).get();
			    const draft = res.result.data[0];
			
			    console.log('原始草稿数据:', draft);
			
			    // 更新字段
			    this.Information.to = draft.to && draft.to.length > 0 ? draft.to[0] : '';
			    this.Information.subject = draft.subject || '';
			    this.Information.content = draft.content?.html || '';
			
			    console.log('更新后的Information:', this.Information);
			
			    if (this.editorCtx) {
			      this.editorCtx.setContents({
			        html: this.Information.content
			      });
			    }
			
			  } catch (err) {
			    console.error('加载草稿失败:', err);
			    uni.showToast({ title: '加载草稿失败', icon: 'none' });
			  } finally {
			    uni.hideLoading();
			  }
			},
			onSubmit() {
			  this.editorCtx.getContents({
			    success: async res => {
			      this.Information.content = res.html;
			      try {
			        await this.saveToDatabase();
			        await this.sendEmail();
			        
			        // 显示toast后延迟跳转
			        uni.showToast({
			          title: '发送成功',
			          icon: 'success',
			          duration: 1500,
			          complete: () => {
			            this.goBackIndex(500); // 500ms后跳转，确保toast显示完整
			          }
			        });
			      } catch (err) {
			        console.error('发送失败:', err);
			      }
			    }
			  });
			},
			// 保存邮件到数据库
			async saveToDatabase() {
			  try {
			    uni.showLoading({
			      title: '保存中...'
			    });
			
			    const mailData = {
			      from: {
			        email: this.Information.fromEmail,
			        name: this.Information.fromName
			      },
			      to: [this.Information.to],
			      subject: this.Information.subject,
			      content: {
			        html: this.Information.content
			      },
			      attachments: this.Information.attachments, 
			      status: "draft",
			      updatedAt: Date.now()
			    };
			
			    // 根据是否有id决定是更新还是新增
			    let res;
			    if (this.emailId) {
			      res = await db.collection('email').doc(this.emailId).update(mailData);
			    } else {
			      mailData.createdAt = Date.now();
			      mailData.isImportant = false;
			      mailData.isRead = false;
			      res = await db.collection('email').add(mailData);
			      this.emailId = res.result.id;
			    }
			
			    uni.hideLoading();
			    console.log('邮件保存成功:', res);
			
			    return res;
			  } catch (err) {
			    uni.hideLoading();
			    console.error('邮件保存失败:', err);
			    uni.showToast({
			      title: '保存失败: ' + err.message,
			      icon: 'none'
			    });
			    throw err;
			  }
			},
			async updateEmailStatus(newStatus) {
				try {
					if (!this.emailId) return;
					await db.collection('email').doc(this.emailId).update({
						status: newStatus,
						updatedAt: Date.now()
					});
				} catch (err) {
					console.error('状态更新失败:', err);
				}
			},
			async sendEmail() {
				uni.showLoading({
					title: '发送中...'
				});

				try {
					const attachments = this.Information.attachments.map(file => ({
						url: file.url,
						name: file.name,
						type: file.type || undefined
					}));
					console.log('邮件附件信息:', attachments);

					const res = await uniCloud.callFunction({
						name: 'sendMail',
						data: {
							smtpConfig: this.smtpConfig,
							fromEmail: this.Information.fromEmail,
							fromName: this.Information.fromName,
							to: this.Information.to,
							subject: this.Information.subject,
							content: this.Information.content,
							contentType: 'html',
							attachments: attachments
						}
					});

					if (res.result.code === 200 || res.result.code === 0) {
						uni.showToast({
							title: '发送成功',
							icon: 'success'
						});
						this.Information.state = 'sent';
						this.updateEmailStatus('sent');
					} else {
						// 发送失败更新状态
						this.Information.state = 'failed';
						uni.showToast({
							title: `发送失败: ${res.result.msg}`,
							icon: 'none'
						});
					}
				} catch (err) {
					// 异常情况处理
					this.Information.state = 'failed';
					uni.showToast({
						title: `调用失败: ${err.message}`,
						icon: 'none'
					});
					console.error('云函数调用异常:', err);
				} finally {
					uni.hideLoading();
				}
			},
			async saveToDraft() {
			  this.editorCtx.getContents({
			    success: async res => {
			      this.Information.content = res.html;
			      try {
			        await this.saveToDatabase();
			        uni.showToast({
			          title: '草稿保存成功',
			          icon: 'success',
			          duration: 1500,
			          complete: () => {
			            this.goBackIndex(500); // 500ms后跳转
			          }
			        });
			      } catch (err) {
			        console.error('草稿保存失败:', err);
			        uni.showToast({
			          title: '保存失败: ' + err.message,
			          icon: 'none'
			        });
			      }
			    }
			  });
			},
			uploadFile() {
			  if (this.Information.attachments.length >= 5) {
			    uni.showToast({ title: '最多上传5个文件', icon: 'none' });
			    return;
			  }
			
			  uni.chooseFile({
			    count: 5 - this.Information.attachments.length,
			    type: 'all',
			    success: async res => {
			      const files = res.tempFiles;
			      for (const file of files) {
			        if (file.size > 10485760) {
			          uni.showToast({ title: `${file.name}超过10MB限制`, icon: 'none' });
			          continue;
			        }
			
			        uni.showLoading({ title: '上传中...', mask: true });
			        try {
			          const uploadRes = await uniCloud.uploadFile({
			            filePath: file.path,
			            cloudPath: file.name || Date.now() + file.path.substr(file.path.lastIndexOf('.'))
			          });
			
			          this.Information.attachments.push({
			            url: uploadRes.fileID,
			            name: file.name,
			            size: file.size,
			            type: file.type
			          });
			        } catch (err) {
			          console.error('上传失败:', err);
			          uni.showToast({ title: '文件上传失败', icon: 'none' });
			        } finally {
			          uni.hideLoading();
			        }
			      }
			    }
			  });
			},
			removeFile(index) {
			  this.Information.attachments.splice(index, 1);
			  uni.showToast({
			    title: '文件已删除',
			    icon: 'none'
			  });
			},
			formatFileSize(size) {
			  if (size < 1024) return size + ' B';
			  if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB';
			  if (size < 1024 * 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + ' MB';
			  return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
			},
			previewFile(file) {
			  // 使用 file.url（fileID）获取临时链接
			  uniCloud.getTempFileURL({
				fileList: [file.url],
			  }).then(res => {
				const tempUrl = res.fileList[0]?.tempFileURL;
				if (!tempUrl) {
				  return uni.showToast({ title: '预览失败', icon: 'none' });
				}

				uni.downloadFile({
				  url: tempUrl,
				  success: (downloadRes) => {
					const filePath = downloadRes.tempFilePath;
					uni.openDocument({
					  filePath,
					  success: () => {
						console.log('文档打开成功');
					  },
					  fail: (err) => {
						console.error('打开失败', err);
						uni.showToast({
						  title: '不支持预览该文件类型',
						  icon: 'none'
						});
					  }
					});
				  },
				  fail: () => {
					uni.showToast({ title: '下载失败', icon: 'none' });
				  }
				});
			  }).catch(err => {
				console.error('获取临时链接失败:', err);
				uni.showToast({ title: '获取预览链接失败', icon: 'none' });
			  });
			},
			// 富文本初始化
			onEditReady() {
			  uni.createSelectorQuery().in(this).select('.myEdit').fields({
			    size: true,
			    context: true
			  }, res => {
			    this.editorCtx = res.context;
			    
			    if (this.emailId) {
			      this.loadDraft();
			    }
			  }).exec();
			},
			checkStatus(name, detail, obj) {
				this[obj] = detail.hasOwnProperty(name);
			},
			onStatuschange(e) {
				this.checkStatus("header", e.detail, "headShow");
				this.checkStatus("bold", e.detail, "boldShow");
				this.checkStatus("italic", e.detail, "italicShow");
			},
			clickInsertImage() {
				uni.chooseImage({
					success: async res => {
						uni.showLoading({
							title: "上传中...",
							mask: true
						});
						for (let item of res.tempFiles) {
							let suffix = item.path.substring(item.path.lastIndexOf("."));
							let randomName = Date.now() + "" + String(Math.random()).substr(3, 6) + suffix;

							let uploadRes = await uniCloud.uploadFile({
								filePath: item.path,
								cloudPath: item.name || randomName
							});
							this.editorCtx.insertImage({
								src: uploadRes.fileID
							});
						}
						uni.hideLoading();
					}
				});
			},
			editOk() {
				this.toolShow = false;
			},
			clickBold() {
				this.boldShow = !this.boldShow;
				this.editorCtx.format("bold");
			},
			clickItalic() {
				this.italicShow = !this.italicShow;
				this.editorCtx.format("italic");
			},
			clickHead() {
				this.headShow = !this.headShow;
				this.editorCtx.format("header", this.headShow ? 'H2' : false);
			},
			clickDivider() {
				this.editorCtx.insertDivider();
			},
			onFocus() {
				this.toolShow = true;
			},
			goBackIndex(delay = 1500) {
			  setTimeout(() => {
			    uni.switchTab({
			      url: '/pages/index/index' 
			    });
			  }, delay);
			}
		}
	}
</script>

<style lang="scss">
	::v-deep .ql-blank::before {
	  font-style: normal;
	  color: #bfbfbf;
	  font-size: 30rpx;
	}
	
	.edit {
	  min-height: 100vh;
	  padding: 32rpx 24rpx 24rpx 24rpx; // 增加顶部间距
	
	  .input-with-prefix {
	    display: flex;
	    align-items: center;
	    height: 88rpx; // 稍微减小高度
	    margin-bottom: 32rpx; // 增加底部间距
	    border-radius: 20rpx;
	    background: rgba(255, 255, 255, 0.95);
	    backdrop-filter: blur(10rpx);
	    box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.1);
	    padding: 0 28rpx; // 稍微增加内边距
	    border: 1rpx solid rgba(255, 255, 255, 0.2);
	    transition: all 0.3s ease;
	
	    &:hover {
	      transform: translateY(-2rpx);
	      box-shadow: 0 12rpx 40rpx rgba(0, 0, 0, 0.15);
	    }
	
	    .prefix {
	      color: #555;
	      font-size: 26rpx; // 稍微减小字体
	      font-weight: 500;
	      margin-right: 20rpx; // 增加右边距
	      min-width: 120rpx; // 稍微减小最小宽度
	    }
	
	    .prefixed-input {
	      flex: 1;
	      border: none;
	      background: transparent;
	      font-size: 28rpx; // 稍微减小字体
	      color: #333;
	    }
	  }
	
	  .content {
	    .myEdit {
	      background: rgba(255, 255, 255, 0.95);
	      backdrop-filter: blur(10rpx);
	      border-radius: 20rpx;
	      box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.1);
	      border: 1rpx solid rgba(255, 255, 255, 0.2);
	      height: calc(100vh - 560rpx); // 调整高度计算
	      padding: 28rpx; // 稍微增加内边距
	      margin-bottom: 32rpx; // 增加底部间距
	      transition: all 0.3s ease;
	
	      &:hover {
	        transform: translateY(-2rpx);
	        box-shadow: 0 12rpx 40rpx rgba(0, 0, 0, 0.15);
	      }
	    }
	  }
	
	  .attachment-section {
	    margin-top: 32rpx; // 增加顶部间距
	
	    .upload-btn {
	      display: flex;
	      align-items: center;
	      justify-content: center;
	      background: rgba(42, 111, 214, 0.1);
	      backdrop-filter: blur(10rpx);
	      border-radius: 16rpx;
	      color: #2a6fd6;
	      font-size: 26rpx; // 稍微减小字体
	      padding: 22rpx 28rpx; // 调整内边距
	      margin-bottom: 20rpx; // 增加底部间距
	      border: 1rpx solid rgba(42, 111, 214, 0.2);
	      transition: all 0.3s ease;
	
	      &:hover {
	        transform: translateY(-2rpx);
	        background: rgba(42, 111, 214, 0.15);
	      }
	
	      .iconfont {
	        font-size: 32rpx; // 稍微减小图标
	        margin-right: 16rpx; // 增加右边距
	      }
	    }
	
	    .file-list {
	      .file-item {
	        display: flex;
	        justify-content: space-between;
	        align-items: center;
	        background: rgba(255, 255, 255, 0.95);
	        backdrop-filter: blur(10rpx);
	        border-radius: 16rpx;
	        box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.08);
	        border: 1rpx solid rgba(255, 255, 255, 0.2);
	        padding: 22rpx 28rpx; // 调整内边距
	        margin-bottom: 16rpx; // 增加底部间距
	        transition: all 0.3s ease;
	
	        &:hover {
	          transform: translateY(-2rpx);
	          box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.12);
	        }
	
	        .file-name {
	          flex: 1;
	          color: #333;
	          font-size: 26rpx; // 稍微减小字体
	          font-weight: 500;
	        }
	
	        .file-size {
	          color: #999;
	          font-size: 22rpx; // 稍微减小字体
	          margin-left: 20rpx; // 增加左边距
	        }
	
	        .closeempty {
	          color: #ff4d4f;
	          font-size: 28rpx; // 稍微减小图标
	        }
	      }
	    }
	  }
	
	  .btnGroup-horizontal {
	    display: flex;
	    gap: 28rpx; // 稍微增加间距
	    margin-top: 48rpx; // 增加顶部间距
	    padding: 0 12rpx; // 稍微增加左右内边距
	
	    .custom-btn {
	      flex: 1;
	      height: 96rpx; // 稍微减小高度
	      border-radius: 24rpx;
	      border: none;
	      display: flex;
	      align-items: center;
	      justify-content: center;
	      font-size: 28rpx; // 稍微减小字体
	      font-weight: 600;
	      position: relative;
	      overflow: hidden;
	      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
	      cursor: pointer;
	
	      &::before {
	        content: '';
	        position: absolute;
	        top: 0;
	        left: -100%;
	        width: 100%;
	        height: 100%;
	        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
	        transition: left 0.5s;
	      }
	
	      &:active::before {
	        left: 100%;
	      }
	
	      &:active {
	        transform: scale(0.95);
	      }
	
	      &:disabled {
	        opacity: 0.6;
	        cursor: not-allowed;
	        transform: none;
	      }
	
	      .btn-icon {
	        font-size: 30rpx; // 稍微减小图标
	        margin-right: 12rpx;
	      }
	
	      .btn-text {
	        font-size: 28rpx; // 稍微减小字体
	        font-weight: 600;
	      }
	    }
	
	    .draft-btn {
	      background: linear-gradient(135deg, #e3f2fd 0%, #f8f9ff 100%);
	      color: #5c6bc0;
	      box-shadow: 0 8rpx 32rpx rgba(92, 107, 192, 0.15);
	      border: 1px solid rgba(92, 107, 192, 0.1);
	    
	      &:hover {
	        transform: translateY(-4rpx);
	        box-shadow: 0 12rpx 40rpx rgba(92, 107, 192, 0.2);
	        background: linear-gradient(135deg, #dbeafe 0%, #f0f4ff 100%);
	      }
	    }
	    
	    .send-btn {
	      background: linear-gradient(135deg, #fce4ec 0%, #fff0f3 100%);
	      color: #e91e63;
	      box-shadow: 0 8rpx 32rpx rgba(233, 30, 99, 0.15);
	      border: 1px solid rgba(233, 30, 99, 0.1);
	    
	      &:hover {
	        transform: translateY(-4rpx);
	        box-shadow: 0 12rpx 40rpx rgba(233, 30, 99, 0.2);
	        background: linear-gradient(135deg, #f8dde6 0%, #ffebf0 100%);
	      }
	    }
	  }
	
	  .tools {
	    position: fixed;
	    left: 0;
	    bottom: 0;
	    width: 100%;
	    height: 100rpx;
	    background: rgba(255, 255, 255, 0.95);
	    backdrop-filter: blur(20rpx);
	    box-shadow: 0 -4rpx 20rpx rgba(0, 0, 0, 0.1);
	    border-top-left-radius: 24rpx;
	    border-top-right-radius: 24rpx;
	    display: flex;
	    justify-content: space-around;
	    align-items: center;
	    z-index: 100;
	    border-top: 1rpx solid rgba(255, 255, 255, 0.2);
	
	    .item {
	      padding: 20rpx; // 稍微增加内边距
	      border-radius: 12rpx;
	      transition: all 0.3s ease;
	
	      &:hover {
	        background: rgba(42, 111, 214, 0.1);
	      }
	    }
	
	    .iconfont {
	      font-size: 34rpx; // 稍微减小图标
	      color: #666;
	      transition: all 0.3s ease;
	
	      &.active {
	        color: #2a6fd6;
	        transform: scale(1.1);
	      }
	    }
	  }
	}

// 优化头部布局
@media (max-width: 750rpx) {
  .header-bar {
    padding: 32rpx 24rpx 16rpx 24rpx; // 增加顶部间距，减少底部间距
  }
  .header-icon {
    width: 48rpx; // 稍微减小尺寸
    height: 48rpx;
  }
}

.header-bar {
  animation: slideInDown 0.5s ease-out;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  padding: 10rpx 20rpx 20rpx 9rpx; // 增加顶部间距，减少底部间距
  margin-bottom: 10rpx; // 增加与下方内容的间距
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16rpx; // 增加元素间距
}

.header-icon {
  width: 52rpx; // 稍微减小尺寸
  height: 52rpx;
  border-radius: 16rpx;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.1);
  padding: 10rpx; // 稍微减小内边距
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
</style>