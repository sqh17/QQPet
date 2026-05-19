/**
 * @interface PetData
 * @description 宠物核心数据模型
 */
export interface PetData {
  _id?: string;
  _openid: string;
  nickname: string;
  hunger: number;
  clean: number;
  happy: number;
  level: number;
  exp?: number;
  coins: number;
  lastUpdateTime: number;
  subscribeCount: number;
  status: PetStatus;
}

export enum PetStatus {
  ALIVE = 'alive',
  SICK = 'sick',
  SLEEPING = 'sleeping',
}

export interface PetUpdateData {
  nickname?: string;
  hunger?: number;
  clean?: number;
  happy?: number;
  level?: number;
  exp?: number;
  coins?: number;
  lastUpdateTime?: number;
  subscribeCount?: number;
  status?: PetStatus;
}

// 宠物UI状态
export type PetUIStatus = 'normal' | 'hungry' | 'sad' | 'sick' | 'sleeping';

// API响应结构
export interface ApiResponse<T = any> {
  code: number;
  msg: string;
  data?: T;
  serverTime?: number;
  needCreate?: boolean;
}
