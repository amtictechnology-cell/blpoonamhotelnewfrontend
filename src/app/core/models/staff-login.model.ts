export type StaffLoginFilterStatus = 'all' | 'active' | 'blocked';

export interface StaffLoginRecord {
  _id: string;
  staffName: string;
  staffMobile: string;
  lastBranchId: string | null;
  lastBranchName: string;
  loginCount: number;
  lastLoginAt: string;
  isBlocked: boolean;
  blockedAt?: string | null;
  blockedReason?: string;
  blockedByName?: string;
  unblockedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffLoginSummary {
  totalStaff: number;
  activeStaff: number;
  blockedStaff: number;
}

export interface StaffLoginsResponse {
  staffLogins: StaffLoginRecord[];
  summary: StaffLoginSummary;
}
