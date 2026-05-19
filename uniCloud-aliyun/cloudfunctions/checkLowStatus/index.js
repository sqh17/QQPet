'use strict';

const db = uniCloud.database();
const dbCmd = db.command;

// 订阅消息模板ID
const SUBSCRIBE_MESSAGE_TEMPLATE_ID = 'NBPrjziQ-Nhq8-XzpFfMmNTYFfZrdhZQHeYHYnqzs1A';

exports.main = async (event, context) => {
  console.log('[INFO] checkLowStatus 云函数开始执行');

  try {
    // 查询满足条件的宠物数据：饥饿<30 或 心情<20，且有剩余订阅次数
    const { data: lowStatusPets } = await db.collection('pets').where(
      dbCmd.or([
        { hunger: dbCmd.lt(30) },
        { happy: dbCmd.lt(20) }
      ]).and(
        { subscribeCount: dbCmd.gt(0) }
      )
    ).get();

    if (lowStatusPets.length === 0) {
      console.log('[INFO] 没有发现需要发送订阅消息的宠物');
      return { code: 0, msg: '无需要处理的宠物' };
    }

    console.log(`[INFO] 发现 ${lowStatusPets.length} 只低状态宠物`);

    const sendResults = [];

    for (const pet of lowStatusPets) {
      const { _id, _openid, nickname, hunger, happy } = pet;
      let statusText = '';

      if (hunger < 30) {
        statusText = '有点饿了';
      } else if (happy < 20) {
        statusText = '不太开心';
      }

      const messageContent = `您的宠物 ${nickname} ${statusText}，快来和它互动吧！`;

      try {
        // 发送订阅消息
        const sendRes = await uniCloud.sendSms({
          // 注意：实际应使用 uniCloud.openapi.subscribeMessage.send
          // 这里先用日志模拟，实际部署时需要配置好微信开放能力
        });

        // 模拟发送成功的日志
        console.log(`[INFO] 向 ${_openid} 发送订阅消息: ${messageContent}`);
        
        // 实际发送订阅消息的代码（需要在uniCloud控制台配置好微信开放能力后启用）
        /*
        const sendRes = await uniCloud.openapi.subscribeMessage.send({
          touser: _openid,
          templateId: SUBSCRIBE_MESSAGE_TEMPLATE_ID,
          page: 'pages/index/index',
          data: {
            thing1: { value: nickname },
            thing2: { value: statusText },
          },
        });
        */

        sendResults.push({ _openid, status: 'success', message: messageContent });

        // 扣除订阅次数
        await db.collection('pets').doc(_id).update({
          subscribeCount: dbCmd.inc(-1),
        });
        console.log(`[INFO] 宠物 ${_id} 订阅次数已扣除`);

      } catch (sendError) {
        console.error(`[ERROR] 向 ${_openid} 发送订阅消息失败:`, sendError);
        sendResults.push({ _openid, status: 'error', errMsg: sendError.message });
      }
    }

    console.log('[INFO] checkLowStatus 云函数执行完毕');
    return { code: 0, msg: '订阅消息发送任务完成', sendResults };

  } catch (e) {
    console.error('[ERROR] checkLowStatus 云函数异常:', e);
    return { code: 1, msg: '云函数执行异常', error: e.message };
  }
};
