'use strict';

const db = uniCloud.database();
const dbCmd = db.command;

// 衰减率配置 (每分钟)
const DECAY_RATES = {
  hunger: 1.0,
  clean: 0.5,
  happy: 0.3,
};

// 统一错误码
const ErrorCode = {
  SUCCESS: 0,
  USER_NOT_LOGIN: 1001,
  PET_NOT_FOUND: 2001,
  INVALID_PARAMS: 3001,
  DB_ERROR: 4001,
};

exports.main = async (event, context) => {
  const { OPENID } = context;
  
  if (!OPENID) {
    return { code: ErrorCode.USER_NOT_LOGIN, msg: '用户未登录' };
  }

  const serverNow = Date.now();
  const { action, data } = event;

  console.log(`[INFO] savePet: action=${action}, OPENID=${OPENID}, data=`, data);

  try {
    switch (action) {
      case 'get':
        return await getPet(OPENID, serverNow);
      case 'create':
        return await createPet(OPENID, data, serverNow);
      case 'update':
        return await updatePet(OPENID, data, serverNow);
      default:
        return { code: ErrorCode.INVALID_PARAMS, msg: '无效的操作类型' };
    }
  } catch (e) {
    console.error('[ERROR] savePet:', e);
    return { code: ErrorCode.DB_ERROR, msg: '数据库操作失败', error: e.message };
  }
};

// 获取宠物数据（含离线衰减计算）
async function getPet(openid, serverNow) {
  const { data: petRecords } = await db.collection('pets').where({ _openid: openid }).get();
  
  if (!petRecords || petRecords.length === 0) {
    return { code: ErrorCode.PET_NOT_FOUND, msg: '宠物数据不存在', needCreate: true };
  }

  const petData = petRecords[0];
  const dbLastUpdateTime = petData.lastUpdateTime || serverNow;
  const timeDiffMinutes = Math.floor((serverNow - dbLastUpdateTime) / 60000);

  // 计算离线衰减
  if (timeDiffMinutes > 0) {
    const newHunger = Math.max(0, petData.hunger - (timeDiffMinutes * DECAY_RATES.hunger));
    const newClean = Math.max(0, petData.clean - (timeDiffMinutes * DECAY_RATES.clean));
    const newHappy = Math.max(0, petData.happy - (timeDiffMinutes * DECAY_RATES.happy));

    // 更新数据库
    await db.collection('pets').doc(petData._id).update({
      hunger: newHunger,
      clean: newClean,
      happy: newHappy,
      lastUpdateTime: serverNow,
    });

    console.log(`[INFO] 离线衰减: ${timeDiffMinutes}分钟, hunger: ${petData.hunger}->${newHunger}`);

    return {
      code: ErrorCode.SUCCESS,
      msg: '获取成功',
      data: {
        ...petData,
        hunger: newHunger,
        clean: newClean,
        happy: newHappy,
        lastUpdateTime: serverNow,
      },
      serverTime: serverNow,
    };
  }

  return {
    code: ErrorCode.SUCCESS,
    msg: '获取成功',
    data: petData,
    serverTime: serverNow,
  };
}

// 创建新宠物
async function createPet(openid, data, serverNow) {
  const { nickname } = data || {};
  
  if (!nickname || nickname.length < 1 || nickname.length > 10) {
    return { code: ErrorCode.INVALID_PARAMS, msg: '宠物昵称需要1-10个字符' };
  }

  // 检查是否已存在
  const { data: existing } = await db.collection('pets').where({ _openid: openid }).get();
  if (existing && existing.length > 0) {
    return { code: ErrorCode.INVALID_PARAMS, msg: '已存在宠物数据' };
  }

  const newPet = {
    _openid: openid,
    nickname: nickname,
    hunger: 100,
    clean: 100,
    happy: 100,
    level: 1,
    exp: 0,
    coins: 100,
    lastUpdateTime: serverNow,
    subscribeCount: 0,
    status: 'alive',
  };

  const result = await db.collection('pets').add(newPet);
  console.log(`[INFO] 创建宠物成功: ${result.id}`);

  return {
    code: ErrorCode.SUCCESS,
    msg: '创建成功',
    data: { ...newPet, _id: result.id },
    serverTime: serverNow,
  };
}

// 更新宠物数据
async function updatePet(openid, data, serverNow) {
  const { data: petRecords } = await db.collection('pets').where({ _openid: openid }).get();
  
  if (!petRecords || petRecords.length === 0) {
    return { code: ErrorCode.PET_NOT_FOUND, msg: '宠物数据不存在' };
  }

  const petData = petRecords[0];
  const updateFields = {};

  // 只允许更新特定字段
  const allowedFields = ['nickname', 'hunger', 'clean', 'happy', 'level', 'exp', 'coins', 'subscribeCount', 'status'];
  
  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      if (field === 'nickname') {
        if (typeof data[field] === 'string' && data[field].length >= 1 && data[field].length <= 10) {
          updateFields[field] = data[field];
        }
      } else if (['hunger', 'clean', 'happy'].includes(field)) {
        updateFields[field] = Math.min(100, Math.max(0, Number(data[field]) || 0));
      } else if (field === 'status' && ['alive', 'sick', 'sleeping'].includes(data[field])) {
        updateFields[field] = data[field];
      } else if (['level', 'exp', 'coins', 'subscribeCount'].includes(field)) {
        updateFields[field] = Math.max(0, Number(data[field]) || 0);
      }
    }
  }

  updateFields.lastUpdateTime = serverNow;

  await db.collection('pets').doc(petData._id).update(updateFields);
  console.log(`[INFO] 更新宠物成功:`, updateFields);

  return {
    code: ErrorCode.SUCCESS,
    msg: '更新成功',
    data: { ...petData, ...updateFields },
    serverTime: serverNow,
  };
}
