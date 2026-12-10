export interface Driver {
  _id: string;
  serialNumber: number;
  name: string;
  mobile: string;
  carNumber?: string;
  createdBy: string;
  createdByName: string;
  createdFromBranch: string;
  createdFromBranchName: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DriverPayload {
  name: string;
  mobile: string;
  carNumber?: string;
  idempotencyKey?: string;
}

export interface DriverProfileStats {
  totalPartyAmount: number;
  totalCommissionAmount: number;
  totalCash: number;
  totalOnline: number;
  totalEntries: number;
  normalEntries: number;
  quickEntries: number;
}

export interface DriverBranchBreakdown {
  branchId: string;
  branchName: string;
  totalPartyAmount: number;
  totalCommissionAmount: number;
  totalCash: number;
  totalOnline: number;
  totalEntries: number;
}

export interface DriverProfileResponse {
  driver: Driver;
  stats: DriverProfileStats;
  branchBreakdown: DriverBranchBreakdown[];
}

export interface DriverQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: 'serialNumber' | 'createdAt' | 'name';
  sortOrder?: 'asc' | 'desc';
}
