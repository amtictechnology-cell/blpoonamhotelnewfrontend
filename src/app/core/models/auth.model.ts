export type UserRole = 'OWNER' | 'STAFF';

export interface LoginRequest {
  mobile: string;
  password: string;
  role: UserRole;
  branchId?: string;
  branchName?: string;
  staffName?: string;
  staffMobile?: string;
}

export interface AuthUser {
  userId: string;
  mobile: string;
  role: UserRole;
  staffName: string;
  staffMobile?: string;
  branchId: string;
  branchName: string;
  branchCode?: string;
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  expiresAt: string | null;
  user: AuthUser;
}
