import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { PetData, PetUIStatus } from '@/types/pet';
import { PetStatus } from '@/types/pet';

// 本地存储 key
const STORAGE_KEY = 'myqqpet_data';

// 衰减率配置 (每分钟)
const DECAY_RATES = {
  hunger: 1.0,
  clean: 0.5,
  happy: 0.3,
};

// 从本地存储读取数据
function loadFromStorage(): PetData | null {
  try {
    const data = uni.getStorageSync(STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error('loadFromStorage error:', e);
    return null;
  }
}

// 保存到本地存储
function saveToStorage(data: PetData): void {
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('saveToStorage error:', e);
  }
}

export const usePetStore = defineStore('pet', () => {
  // 状态
  const petData = ref<PetData | null>(null);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  // 计算属性
  const isHungry = computed(() => petData.value ? petData.value.hunger < 30 : false);
  const isSad = computed(() => petData.value ? petData.value.happy < 20 : false);
  const isDirty = computed(() => petData.value ? petData.value.clean < 30 : false);

  // 计算宠物UI状态
  const currentUIStatus = computed<PetUIStatus>(() => {
    if (!petData.value) return 'normal';
    
    // 优先级：饥饿 > 难过 > 生病 > 睡觉 > 正常
    if (petData.value.hunger < 30) return 'hungry';
    if (petData.value.happy < 20) return 'sad';
    if (petData.value.status === PetStatus.SICK) return 'sick';
    if (petData.value.status === PetStatus.SLEEPING) return 'sleeping';
    return 'normal';
  });

  // 获取宠物数据（本地存储模式）
  async function fetchPetData(): Promise<boolean> {
    isLoading.value = true;
    error.value = null;
    
    try {
      const data = loadFromStorage();
      
      if (data) {
        // 应用离线衰减
        const now = Date.now();
        const timeDiffMinutes = Math.floor((now - data.lastUpdateTime) / 60000);
        
        if (timeDiffMinutes > 0) {
          data.hunger = Math.max(0, Math.round(data.hunger - (timeDiffMinutes * DECAY_RATES.hunger)));
          data.clean = Math.max(0, Math.round(data.clean - (timeDiffMinutes * DECAY_RATES.clean)));
          data.happy = Math.max(0, Math.round(data.happy - (timeDiffMinutes * DECAY_RATES.happy)));
          data.lastUpdateTime = now;
          saveToStorage(data);
        }
        
        petData.value = data;
        return true;
      }
      
      // 没有数据，需要创建
      return false;
    } catch (e: any) {
      console.error('fetchPetData error:', e);
      error.value = e.message || '读取数据失败';
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  // 创建新宠物（本地存储模式）
  async function createPet(nickname: string): Promise<boolean> {
    isLoading.value = true;
    error.value = null;
    
    try {
      if (!nickname || nickname.length < 1 || nickname.length > 10) {
        error.value = '宠物昵称需要1-10个字符';
        return false;
      }

      const newPet: PetData = {
        _id: 'local_' + Date.now(),
        _openid: 'local_user',
        nickname: nickname,
        hunger: 100,
        clean: 100,
        happy: 100,
        level: 1,
        exp: 0,
        coins: 100,
        lastUpdateTime: Date.now(),
        subscribeCount: 0,
        status: PetStatus.ALIVE,
      };

      saveToStorage(newPet);
      petData.value = newPet;
      return true;
    } catch (e: any) {
      console.error('createPet error:', e);
      error.value = e.message || '创建宠物失败';
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  // 更新宠物状态（本地存储模式）
  async function updatePetStatus(data: Partial<PetData>): Promise<boolean> {
    if (!petData.value) return false;
    
    try {
      // 更新数据
      Object.assign(petData.value, data, { lastUpdateTime: Date.now() });
      saveToStorage(petData.value);
      return true;
    } catch (e: any) {
      console.error('updatePetStatus error:', e);
      error.value = e.message || '更新失败';
      return false;
    }
  }

  // 喂食
  async function feedPet(): Promise<boolean> {
    if (!petData.value) return false;
    const newHunger = Math.min(100, petData.value.hunger + 30);
    petData.value.hunger = newHunger;
    return await updatePetStatus({ hunger: newHunger });
  }

  // 清洁
  async function cleanPet(): Promise<boolean> {
    if (!petData.value) return false;
    const newClean = Math.min(100, petData.value.clean + 30);
    petData.value.clean = newClean;
    return await updatePetStatus({ clean: newClean });
  }

  // 玩耍
  async function playWithPet(): Promise<boolean> {
    if (!petData.value) return false;
    const newHappy = Math.min(100, petData.value.happy + 20);
    petData.value.happy = newHappy;
    return await updatePetStatus({ happy: newHappy });
  }

  // 本地离线衰减计算（用于UI即时反馈）
  function applyLocalDecay() {
    if (!petData.value || !petData.value.lastUpdateTime) return;
    
    const now = Date.now();
    const timeDiffMinutes = Math.floor((now - petData.value.lastUpdateTime) / 60000);
    
    if (timeDiffMinutes <= 0) return;

    petData.value.hunger = Math.max(0, Math.round(petData.value.hunger - (timeDiffMinutes * DECAY_RATES.hunger)));
    petData.value.clean = Math.max(0, Math.round(petData.value.clean - (timeDiffMinutes * DECAY_RATES.clean)));
    petData.value.happy = Math.max(0, Math.round(petData.value.happy - (timeDiffMinutes * DECAY_RATES.happy)));
    petData.value.lastUpdateTime = now;
    saveToStorage(petData.value);
  }

  return {
    petData,
    isLoading,
    error,
    isHungry,
    isSad,
    isDirty,
    currentUIStatus,
    fetchPetData,
    createPet,
    updatePetStatus,
    feedPet,
    cleanPet,
    playWithPet,
    applyLocalDecay,
  };
});
