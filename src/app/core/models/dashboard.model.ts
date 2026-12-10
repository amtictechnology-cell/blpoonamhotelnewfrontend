import { UserRole } from './auth.model';

export interface BranchWiseStat {
  branchId: string;
  branchName: string;
  branchCode: string;
  totalEntries: number;
  todaysEntries: number;
  totalPartyAmount: number;
  totalCommissionAmount: number;
  totalCash: number;
  totalOnline: number;
}

export interface DashboardStats {
  scope: {
    role: UserRole;
    branchId: string | null;
    branchName: string;
    businessDate: string;
  };
  totalGlobalDrivers: number;
  todaysNewDrivers: number;
  todaysEntries: number;
  totalEntries: number;
  totalPartyAmount: number;
  totalCommissionAmount: number;
  totalCash: number;
  totalOnline: number;
  todayFinancials: {
    todaysEntries: number;
    partyAmount: number;
    commissionAmount: number;
    cash: number;
    online: number;
  };
  branchWiseStats?: BranchWiseStat[];
}

export interface DriverReportRow {
  driverId: string;
  serialNumber: number;
  driverName: string;
  mobile: string;
  carNumber?: string;
  totalEntries: number;
  normalEntries: number;
  quickEntries: number;
  totalPartyAmount: number;
  totalCommissionAmount: number;
  totalCash: number;
  totalOnline: number;
  branchesVisited: string[];
  lastEntryDate: string;
}

export interface BranchReportRow {
  branchId: string;
  branchName: string;
  branchCode: string;
  totalEntries: number;
  normalEntries: number;
  quickEntries: number;
  totalPartyAmount: number;
  totalCommissionAmount: number;
  totalCash: number;
  totalOnline: number;
  uniqueDriversCount: number;
}
