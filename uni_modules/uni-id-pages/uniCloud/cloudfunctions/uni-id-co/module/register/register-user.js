const {
  postRegister,
  preRegisterWithPassword
} = require('../../lib/utils/register')
const {
  verifyCaptcha
} = require('../../lib/utils/captcha')
const {
  CAPTCHA_SCENE
} = require('../../common/constants')

module.exports = async function (params = {}) {
  const schema = {
    username: 'username',
    password: 'password',
    captcha: 'string',
    nickname: {
      required: false,
      type: 'nickname'
    },
    inviteCode: {
      required: true,
      type: 'string'
    }
  }
  
  this.middleware.validate(params, schema)
  const {
    username,
    password,
    nickname,
    captcha,
    inviteCode
  } = params

  await verifyCaptcha.call(this, {
    captcha,
    scene: CAPTCHA_SCENE.REGISTER
  })

  // 绕过插件内置的邀请码验证
  params.inviteCode = undefined
  
  const {
    user,
    extraData
  } = await preRegisterWithPassword.call(this, {
    user: {
      username
    },
    password
  })
  
  // 使用自定义字段存储邀请码
  return postRegister.call(this, {
    user,
    extraData: {
      ...extraData,
      nickname,
      my_invite_code: inviteCode // 使用自定义字段名
    }
  })
}