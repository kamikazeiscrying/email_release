export async function fetchEmailsFromQQ(mail,pwd){
	const res = await uni.request({
		url: 'https://cn.apihz.cn/api/mail/getmaillist.php',
		method: 'POST',
		header: {
			'Content-Type': 'application/x-www-form-urlencoded'
		},
		data: {
			id: '10005759', // 接口盒子ID
			key: '417d2c87cc7f5e4868553d36c4b36971', // 接口盒子KEY
			mail: mail,
			pwd: pwd, // 16位授权码
			popimap: 'imap', // 使用IMAP协议
			ip: 'imap.qq.com', // QQ邮箱服务器
			port: 993, // SSL端口
			ssl: 'ssl', // 加密方式
			num: 10
		}
	});

	return res.data;
}