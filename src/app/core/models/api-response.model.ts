export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
  cached?: boolean;
  count?: number;
  minutes?: number;
  serverTime?: string;
  cutoffTime?: string;
  idempotentReplay?: boolean;
  summary?: {
    totalPartyAmount: number;
    totalCommissionAmount: number;
    totalCash: number;
    totalOnline: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: ApiMeta;
}
