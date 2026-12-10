export type EntryType = 'NORMAL' | 'QUICK';

export interface DriverSummaryRef {
  _id: string;
  serialNumber: number;
  name: string;
  mobile: string;
  carNumber?: string;
}

export interface DriverEntry {
  _id: string;
  entrySerialNumber: number;
  driverId: DriverSummaryRef | string;
  branchId: string;
  branchName: string;
  entryType: EntryType;
  partyAmount: number;
  commissionAmount: number;
  cashAmount: number;
  onlineAmount: number;
  entryDate: string;
  businessDate: string;
  notes?: string;
  createdBy: string;
  createdByName: string;
  updatedByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateEntryPayload {
  driverId: string;
  partyAmount: number;
  commissionAmount: number;
  cashAmount: number;
  onlineAmount: number;
  entryDate: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface UpdateEntryPayload {
  partyAmount?: number;
  commissionAmount?: number;
  cashAmount?: number;
  onlineAmount?: number;
  entryDate?: string;
  notes?: string;
}

export interface QuickEntryResponse {
  entry: DriverEntry;
  alreadyExists: boolean;
}

export interface DriverEntryQuery {
  page?: number;
  limit?: number;
  branchId?: string;
  driverId?: string;
  entryType?: EntryType | '';
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  export?: 'excel';
}
