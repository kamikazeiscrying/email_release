'use strict';
const nodemailer = require('nodemailer');

exports.main = async (event, context) => {
  console.log('Function started. Received event:', JSON.stringify(event, null, 2));
  console.log('Context:', JSON.stringify(context, null, 2));

  // 必需参数校验
  const requiredParams = ['smtpConfig', 'fromEmail', 'fromName', 'to', 'subject', 'content'];
  for (const param of requiredParams) {
    if (!event[param]) {

      return {
        code: 400,
        msg: `缺少必要参数: ${param}`,
        requiredParams: {
          smtpConfig: 'SMTP服务器配置对象',
          fromEmail: '发件人邮箱',
          fromName: '发件人名称',
          to: '收件人邮箱',
          subject: '邮件主题',
          content: '邮件内容'
        }
      };
    }
  }

  const {
    smtpConfig,
    fromEmail,
    fromName,
    to,
    subject,
    content,
    contentType = 'text',
    attachments = [] // 附件数组，默认空
  } = event;

  // 邮箱格式基础校验
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(fromEmail) || !emailRegex.test(to)) {
    console.log('Email format validation failed');
    return { code: 401, msg: '邮箱格式不正确' };
  }

  // 创建 SMTP 邮件传输器
  let transporter;
  try {
  
    transporter = nodemailer.createTransport(smtpConfig);
   
  } catch (err) {
   
    return {
      code: 500,
      msg: 'SMTP配置错误',
      error: err.message
    };
  }

  let formattedAttachments = [];
  if (attachments.length > 0) {
    try {
     
      // 提取 fileID 列表
      const fileIds = attachments.map(file => file.url);
     
      // 获取临时访问链接
      const tempRes = await uniCloud.getTempFileURL({
        fileList: fileIds
      });

      // 检查 tempRes 是否有效
      if (!tempRes.fileList || tempRes.fileList.length === 0) {
        return { code: 500, msg: '临时文件链接获取失败，无有效响应' };
      }

      // 构建 fileID => tempURL 映射
      const urlMap = {};
      tempRes.fileList.forEach(item => {
        urlMap[item.fileID] = item.tempFileURL;
      });

      // 转换为 nodemailer 附件格式
      formattedAttachments = attachments.map(file => {
        const attachment = {
          filename: file.name,
          path: urlMap[file.url], // 使用临时可访问 URL
          contentType: file.type || undefined
        };
        return attachment;
      });
    } catch (e) {
      return {
        code: 500,
        msg: '获取附件临时链接失败',
        error: e.message
      };
    }
  } 

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject,
    [contentType]: content,
    attachments: formattedAttachments.length > 0 ? formattedAttachments : undefined
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    return {
      code: 200,
      msg: '邮件发送成功',
      messageId: info.messageId
    };
  } catch (error) {
    return {
      code: 500,
      msg: '邮件发送失败',
      error: error.message,
      stack: error.stack
    };
  }
};