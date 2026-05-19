<template>
  <view class="container">
    <!-- 加载状态 -->
    <view v-if="petStore.isLoading" class="loading-overlay">
      <view class="loading-egg">🥚</view>
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 创建宠物界面 -->
    <view v-else-if="showCreatePage" class="create-page">
      <view class="create-icon">🐣</view>
      <text class="create-title">欢迎来到 MyQQPet!</text>
      <text class="create-subtitle">给你的宠物起个名字吧</text>
      <input 
        class="nickname-input" 
        v-model="newNickname" 
        placeholder="请输入宠物昵称（1-10字）"
        maxlength="10"
      />
      <button class="create-btn" @tap="handleCreatePet">领养宠物</button>
    </view>

    <!-- 主界面 -->
    <view v-else class="main-page">
      <!-- 状态栏 -->
      <view class="status-bar">
        <view class="status-item">
          <text class="status-icon">🍗</text>
          <view class="progress-bar">
            <view class="progress-fill hunger" :style="{ width: hungerPercent + '%' }"></view>
          </view>
          <text class="status-value">{{ petStore.petData?.hunger || 0 }}</text>
        </view>
        <view class="status-item">
          <text class="status-icon">🚿</text>
          <view class="progress-bar">
            <view class="progress-fill clean" :style="{ width: cleanPercent + '%' }"></view>
          </view>
          <text class="status-value">{{ petStore.petData?.clean || 0 }}</text>
        </view>
        <view class="status-item">
          <text class="status-icon">😊</text>
          <view class="progress-bar">
            <view class="progress-fill happy" :style="{ width: happyPercent + '%' }"></view>
          </view>
          <text class="status-value">{{ petStore.petData?.happy || 0 }}</text>
        </view>
      </view>

      <!-- 金币和等级 -->
      <view class="info-bar">
        <text class="info-item">💰 {{ petStore.petData?.coins || 0 }}</text>
        <text class="info-item">⭐ Lv.{{ petStore.petData?.level || 1 }}</text>
      </view>

      <!-- 2.5D 宠物活动区域 -->
      <view class="pet-world">
        <!-- 地面/草地 -->
        <view class="ground"></view>
        
        <!-- 装饰物 -->
        <view class="decoration tree" style="left: 10%; bottom: 45%;">🌳</view>
        <view class="decoration tree" style="right: 15%; bottom: 50%;">🌲</view>
        <view class="decoration flower" style="left: 20%; bottom: 25%;">🌸</view>
        <view class="decoration flower" style="right: 25%; bottom: 30%;">🌼</view>
        
        <!-- 宠物容器 -->
        <view class="pet-container" :style="petPosition" @tap="handlePetClick">
          <!-- 气泡吐槽 -->
          <view v-if="currentBubbleText" class="bubble-chat">
            {{ currentBubbleText }}
          </view>
          
          <!-- 阴影 -->
          <view class="pet-shadow"></view>
          
          <!-- 2D 动画宠物 -->
          <view class="pet-sprite" :class="[currentAction, petStore.currentUIStatus]">
            <image 
              class="pet-image" 
              :src="petImageSrc" 
              mode="aspectFit"
            />
          </view>
          
          <!-- 动作特效 -->
          <view v-if="currentAction === 'eating'" class="action-effect eating-effect">🍖</view>
          <view v-if="currentAction === 'cleaning'" class="action-effect cleaning-effect">✨</view>
          <view v-if="currentAction === 'playing'" class="action-effect playing-effect">🎉</view>
          
          <!-- 宠物名字 -->
          <text class="pet-name">{{ petStore.petData?.nickname || '我的宠物' }}</text>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="action-bar">
        <view class="action-btn" @tap="handleFeed">
          <text class="action-icon">🍗</text>
          <text class="action-text">喂食</text>
        </view>
        <view class="action-btn" @tap="handleClean">
          <text class="action-icon">🚿</text>
          <text class="action-text">清洁</text>
        </view>
        <view class="action-btn" @tap="handlePlay">
          <text class="action-icon">🎮</text>
          <text class="action-text">玩耍</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { usePetStore } from '@/stores/pet';

const petStore = usePetStore();
const showCreatePage = ref(false);
const newNickname = ref('');
const currentBubbleText = ref('');

// 话术库
const lowStatusPhrases = [
  '肚皮贴后背了...', '想洗白白', '主人，我有点不开心...',
  '呜呜，好饿啊...', '身上有点痒...', '好无聊啊...'
];
const highStatusPhrases = [
  '主人最好了！', '今天天气不错', '好想出去玩呀！',
  '元气满满！', '感觉棒棒哒！', '嘿嘿，开心！'
];

// 计算属性
const hungerPercent = computed(() => petStore.petData?.hunger || 0);
const cleanPercent = computed(() => petStore.petData?.clean || 0);
const happyPercent = computed(() => petStore.petData?.happy || 0);

const petEmoji = computed(() => {
  switch (petStore.currentUIStatus) {
    case 'hungry': return '😫';
    case 'sad': return '😢';
    case 'sick': return '🤒';
    case 'sleeping': return '😴';
    default: return '🐧';
  }
});

// 2D 宠物图片
const petImageSrc = computed(() => {
  return '/static/pet/pet-idle.svg';
});

// 气泡定时器
let bubbleTimer: number | null = null;

// 动作状态
const currentAction = ref<'idle'|'eating'|'cleaning'|'playing'>('idle');

// 宠物位置 (2.5D 场景中随机移动)
const petX = ref(50); // 百分比
const petY = ref(60); // 百分比
let moveTimer: number | null = null;

const petPosition = computed(() => ({
  left: `calc(${petX.value}% - 140rpx)`,
  top: `calc(${petY.value}% - 140rpx)`
}));

function randomMove() {
  // 在场景中随机移动，限制在合理范围内
  petX.value = 20 + Math.random() * 60; // 20% - 80%
  petY.value = 45 + Math.random() * 40; // 45% - 85% (主要在草地上)
}

function startRandomMovement() {
  // 每 4-8 秒随机移动一次
  const interval = 4000 + Math.random() * 4000;
  moveTimer = setTimeout(() => {
    if (currentAction.value === 'idle') {
      randomMove();
    }
    startRandomMovement();
  }, interval) as unknown as number;
}

function playAction(action: 'eating'|'cleaning'|'playing', duration = 1500) {
  if (currentAction.value !== 'idle') return;
  currentAction.value = action;
  setTimeout(() => {
    currentAction.value = 'idle';
  }, duration);
}

function showRandomBubble() {
  const isLowStatus = petStore.currentUIStatus === 'hungry' || petStore.currentUIStatus === 'sad';
  const phrases = isLowStatus ? lowStatusPhrases : highStatusPhrases;
  const randomIndex = Math.floor(Math.random() * phrases.length);
  currentBubbleText.value = phrases[randomIndex];
  
  setTimeout(() => {
    currentBubbleText.value = '';
  }, 3000);
}

// 点击宠物
function handlePetClick() {
  uni.vibrateShort({ type: 'medium' });
  showRandomBubble();
}

// 喂食
async function handleFeed() {
  uni.vibrateShort({ type: 'light' });
  playAction('eating');
  const success = await petStore.feedPet();
  if (success) {
    uni.showToast({ title: '喂食成功！', icon: 'none' });
  }
}

// 清洁
async function handleClean() {
  uni.vibrateShort({ type: 'light' });
  playAction('cleaning');
  const success = await petStore.cleanPet();
  if (success) {
    uni.showToast({ title: '清洁完成！', icon: 'none' });
  }
}

// 玩耍
async function handlePlay() {
  uni.vibrateShort({ type: 'light' });
  playAction('playing');
  const success = await petStore.playWithPet();
  if (success) {
    uni.showToast({ title: '玩耍愉快！', icon: 'none' });
  }
}

// 创建宠物
async function handleCreatePet() {
  if (!newNickname.value || newNickname.value.length < 1) {
    uni.showToast({ title: '请输入宠物昵称', icon: 'none' });
    return;
  }
  
  const success = await petStore.createPet(newNickname.value);
  if (success) {
    showCreatePage.value = false;
    uni.showToast({ title: '领养成功！', icon: 'success' });
  } else {
    uni.showToast({ title: petStore.error || '创建失败', icon: 'none' });
  }
}

// 初始化
onMounted(async () => {
  const hasData = await petStore.fetchPetData();
  if (!hasData) {
    showCreatePage.value = true;
  }
  
  // 启动气泡定时器
  bubbleTimer = setInterval(showRandomBubble, 10000) as unknown as number;
  
  // 启动随机移动
  startRandomMovement();
});

onUnmounted(() => {
  if (bubbleTimer) {
    clearInterval(bubbleTimer);
  }
  if (moveTimer) {
    clearTimeout(moveTimer);
  }
});

// 页面显示时触发离线衰减
onShow(() => {
  petStore.applyLocalDecay();
  petStore.fetchPetData();
});
</script>

<style>
.container {
  min-height: 100vh;
  background: linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%);
  padding: 30rpx;
  font-family: 'PingFang SC', 'Helvetica Neue', Helvetica, Arial, sans-serif;
}

/* 加载状态 */
.loading-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(255, 255, 255, 0.95);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 9999;
}

.loading-egg {
  font-size: 140rpx;
  animation: bounce 1s infinite alternate cubic-bezier(0.5, 0.05, 1, 0.5);
}

@keyframes bounce {
  0% { transform: translateY(0); }
  100% { transform: translateY(-40rpx); }
}

.loading-text {
  margin-top: 40rpx;
  font-size: 32rpx;
  color: #888;
  letter-spacing: 4rpx;
}

/* 创建宠物页面 */
.create-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 150rpx;
}

.create-icon {
  font-size: 180rpx;
  animation: float 3s ease-in-out infinite;
}

.create-title {
  font-size: 52rpx;
  font-weight: 800;
  color: #2c3e50;
  margin-top: 60rpx;
  text-shadow: 0 4rpx 8rpx rgba(0,0,0,0.05);
}

.create-subtitle {
  font-size: 30rpx;
  color: #7f8c8d;
  margin-top: 20rpx;
}

.nickname-input {
  width: 75%;
  height: 100rpx;
  background: white;
  border: 4rpx solid #e0e6ed;
  border-radius: 50rpx;
  padding: 0 40rpx;
  margin-top: 80rpx;
  font-size: 34rpx;
  text-align: center;
  box-shadow: inset 0 4rpx 10rpx rgba(0,0,0,0.02);
  transition: border-color 0.3s ease;
}

.nickname-input:focus {
  border-color: #3498db;
}

.create-btn {
  width: 65%;
  height: 100rpx;
  background: linear-gradient(135deg, #6dd5ed 0%, #2193b0 100%);
  color: white;
  border-radius: 50rpx;
  margin-top: 60rpx;
  font-size: 36rpx;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10rpx 20rpx rgba(33, 147, 176, 0.3);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.create-btn:active {
  transform: translateY(4rpx) scale(0.98);
  box-shadow: 0 4rpx 10rpx rgba(33, 147, 176, 0.2);
}

/* 主界面 */
.main-page {
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* 状态栏 */
.status-bar {
  width: 100%;
  background: rgba(255, 255, 255, 0.8);
  border-radius: 40rpx;
  padding: 30rpx 40rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 38, 135, 0.05);
  backdrop-filter: blur(10px);
  box-sizing: border-box;
}

.status-item {
  display: flex;
  align-items: center;
  margin-bottom: 24rpx;
}

.status-item:last-child {
  margin-bottom: 0;
}

.status-icon {
  font-size: 44rpx;
  width: 70rpx;
  text-align: center;
}

.progress-bar {
  flex: 1;
  height: 28rpx;
  background: #edf2f7;
  border-radius: 14rpx;
  margin: 0 20rpx;
  overflow: hidden;
  box-shadow: inset 0 2rpx 6rpx rgba(0,0,0,0.05);
}

.progress-fill {
  height: 100%;
  border-radius: 14rpx;
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.progress-fill.hunger {
  background: linear-gradient(90deg, #f6d365 0%, #fda085 100%);
}

.progress-fill.clean {
  background: linear-gradient(90deg, #84fab0 0%, #8fd3f4 100%);
}

.progress-fill.happy {
  background: linear-gradient(90deg, #fccb90 0%, #d57eeb 100%);
}

.status-value {
  width: 70rpx;
  font-size: 28rpx;
  font-weight: bold;
  color: #555;
  text-align: right;
}

/* 信息栏 */
.info-bar {
  width: 100%;
  display: flex;
  justify-content: center;
  gap: 40rpx;
  margin-top: 30rpx;
}

.info-item {
  font-size: 30rpx;
  font-weight: bold;
  color: #2c3e50;
  background: rgba(255, 255, 255, 0.9);
  padding: 16rpx 40rpx;
  border-radius: 40rpx;
  box-shadow: 0 6rpx 16rpx rgba(0,0,0,0.04);
}

/* 2.5D 宠物世界 */
.pet-world {
  position: relative;
  width: 100%;
  height: 500rpx;
  margin-top: 40rpx;
  overflow: hidden;
  border-radius: 30rpx;
  background: linear-gradient(180deg, #87CEEB 0%, #98D8C8 50%, #7CB342 100%);
}

.ground {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 60%;
  background: linear-gradient(180deg, #8BC34A 0%, #689F38 100%);
  border-radius: 100% 100% 0 0 / 30% 30% 0 0;
}

.decoration {
  position: absolute;
  font-size: 60rpx;
  z-index: 1;
  filter: drop-shadow(0 4rpx 8rpx rgba(0,0,0,0.2));
}

.decoration.tree {
  font-size: 80rpx;
}

.pet-container {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 10;
  transition: left 0.8s ease-out, top 0.8s ease-out;
}

.pet-shadow {
  width: 120rpx;
  height: 30rpx;
  background: rgba(0,0,0,0.15);
  border-radius: 50%;
  position: absolute;
  bottom: -10rpx;
  filter: blur(8rpx);
}

/* 2D 宠物精灵 */
.pet-sprite {
  width: 200rpx;
  height: 200rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: pet-idle 2s ease-in-out infinite;
  transition: transform 0.3s ease;
}

.pet-sprite:active {
  transform: scale(0.9);
}

.pet-image {
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 8rpx 16rpx rgba(0,0,0,0.2));
}

/* 宠物状态动画 */
.pet-sprite.idle {
  animation: pet-idle 2s ease-in-out infinite;
}

.pet-sprite.eating {
  animation: pet-eat 0.4s ease-in-out infinite;
}

.pet-sprite.cleaning {
  animation: pet-clean 0.3s ease-in-out infinite;
}

.pet-sprite.playing {
  animation: pet-play 0.5s ease-in-out infinite;
}

.pet-sprite.hungry {
  filter: saturate(0.7);
}

.pet-sprite.sad {
  filter: saturate(0.5) brightness(0.9);
}

.pet-sprite.sick {
  filter: hue-rotate(30deg) saturate(0.6);
}

@keyframes pet-idle {
  0%, 100% { transform: translateY(0) rotate(0); }
  25% { transform: translateY(-8rpx) rotate(-2deg); }
  75% { transform: translateY(-8rpx) rotate(2deg); }
}

@keyframes pet-eat {
  0%, 100% { transform: scale(1) rotate(0); }
  25% { transform: scale(1.1, 0.9) rotate(-5deg); }
  50% { transform: scale(0.9, 1.1) rotate(0); }
  75% { transform: scale(1.1, 0.9) rotate(5deg); }
}

@keyframes pet-clean {
  0%, 100% { transform: translateX(0) rotate(0); }
  25% { transform: translateX(-10rpx) rotate(-8deg); }
  75% { transform: translateX(10rpx) rotate(8deg); }
}

@keyframes pet-play {
  0% { transform: translateY(0) rotate(0) scale(1); }
  25% { transform: translateY(-30rpx) rotate(-10deg) scale(1.1); }
  50% { transform: translateY(-50rpx) rotate(0) scale(1.05); }
  75% { transform: translateY(-30rpx) rotate(10deg) scale(1.1); }
  100% { transform: translateY(0) rotate(0) scale(1); }
}

/* 动作特效 */
.action-effect {
  position: absolute;
  font-size: 60rpx;
  z-index: 15;
  pointer-events: none;
}

.eating-effect {
  top: -20rpx;
  right: -20rpx;
  animation: effect-bounce 0.5s ease-out infinite;
}

.cleaning-effect {
  top: -30rpx;
  animation: effect-sparkle 0.6s ease-out infinite;
}

.playing-effect {
  top: -40rpx;
  animation: effect-pop 0.4s ease-out infinite;
}

@keyframes effect-bounce {
  0%, 100% { transform: translateY(0) scale(1); opacity: 1; }
  50% { transform: translateY(-20rpx) scale(1.2); opacity: 0.8; }
}

@keyframes effect-sparkle {
  0% { transform: scale(0.5) rotate(0); opacity: 0; }
  50% { transform: scale(1.2) rotate(180deg); opacity: 1; }
  100% { transform: scale(0.8) rotate(360deg); opacity: 0; }
}

@keyframes effect-pop {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.5); opacity: 0.6; }
}

.bubble-chat {
  position: absolute;
  top: -80rpx;
  left: 50%;
  transform: translateX(-50%);
  background: #ffffff;
  padding: 16rpx 28rpx;
  border-radius: 24rpx;
  box-shadow: 0 8rpx 20rpx rgba(0,0,0,0.15);
  font-size: 26rpx;
  font-weight: 500;
  color: #2c3e50;
  animation: bubble-pop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  z-index: 20;
  white-space: nowrap;
}

.bubble-chat::after {
  content: '';
  position: absolute;
  bottom: -14rpx;
  left: 50%;
  transform: translateX(-50%);
  border: 10rpx solid transparent;
  border-top-color: #ffffff;
}

@keyframes bubble-pop {
  0% { opacity: 0; transform: translateY(40rpx) scale(0.8); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}


.xr-canvas {
  width: 100%;
  height: 100%;
}

.pet-emoji {
  font-size: 180rpx;
  animation: breathe 3s infinite ease-in-out;
  transition: all 0.3s ease;
}

.pet-emoji.eating {
  animation: eat-anim 0.4s infinite;
}

.pet-emoji.cleaning {
  animation: clean-anim 0.2s infinite;
}

.pet-emoji.playing {
  animation: play-anim 0.8s infinite;
}

@keyframes eat-anim {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2, 0.9); }
}

@keyframes clean-anim {
  0%, 100% { transform: translateX(0) rotate(0); }
  25% { transform: translateX(-15rpx) rotate(-10deg); }
  75% { transform: translateX(15rpx) rotate(10deg); }
}

@keyframes play-anim {
  0% { transform: translateY(0) rotate(0); }
  50% { transform: translateY(-80rpx) rotate(180deg); }
  100% { transform: translateY(0) rotate(360deg); }
}

.particle {
  position: absolute;
  font-size: 80rpx;
  z-index: 5;
  opacity: 0;
  pointer-events: none;
}

.eating-particle {
  animation: particle-float-right 1s ease-out forwards;
}

.cleaning-particle {
  animation: particle-float-up 1.2s ease-out forwards;
}

.playing-particle {
  animation: particle-scatter 1s ease-out forwards;
}

@keyframes particle-float-right {
  0% { transform: translate(-40rpx, 0) scale(0.5) rotate(-20deg); opacity: 1; }
  100% { transform: translate(60rpx, -60rpx) scale(1.2) rotate(20deg); opacity: 0; }
}

@keyframes particle-float-up {
  0% { transform: translateY(20rpx) scale(0.5); opacity: 1; }
  100% { transform: translateY(-100rpx) scale(1.5); opacity: 0; }
}

@keyframes particle-scatter {
  0% { transform: translateY(0) scale(0.5); opacity: 1; }
  50% { transform: translateY(-60rpx) scale(1.5); opacity: 1; }
  100% { transform: translateY(-100rpx) scale(0); opacity: 0; }
}

@keyframes breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}

.pet-name {
  margin-top: 10rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 2rpx 8rpx rgba(0,0,0,0.3);
  background: rgba(0,0,0,0.25);
  padding: 6rpx 20rpx;
  border-radius: 20rpx;
}

/* 操作按钮 */
.action-bar {
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-top: 60rpx;
  padding: 0 20rpx;
  box-sizing: border-box;
}

.action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  width: 180rpx;
  height: 180rpx;
  border-radius: 40rpx;
  box-shadow: 0 12rpx 24rpx rgba(0,0,0,0.06);
  transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.action-btn:active {
  transform: translateY(8rpx) scale(0.95);
  box-shadow: 0 4rpx 10rpx rgba(0,0,0,0.04);
}

.action-icon {
  font-size: 64rpx;
  margin-bottom: 12rpx;
}

.action-text {
  font-size: 28rpx;
  font-weight: bold;
  color: #555;
}
</style>
