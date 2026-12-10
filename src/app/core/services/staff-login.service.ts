import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';
import {
  StaffLoginFilterStatus,
  StaffLoginRecord,
  StaffLoginsResponse,
} from '../models/staff-login.model';

@Injectable({
  providedIn: 'root',
})
export class StaffLoginService {
  private readonly api = inject(ApiService);

  getStaffLogins(params?: {
    search?: string;
    status?: StaffLoginFilterStatus;
    branchId?: string;
  }): Observable<ApiResponse<StaffLoginsResponse>> {
    return this.api.get<ApiResponse<StaffLoginsResponse>>('/staff-logins', params);
  }

  blockStaff(id: string, reason = ''): Observable<ApiResponse<StaffLoginRecord>> {
    return this.api.patch<ApiResponse<StaffLoginRecord>>(`/staff-logins/${id}/block`, {
      reason,
    });
  }

  unblockStaff(id: string): Observable<ApiResponse<StaffLoginRecord>> {
    return this.api.patch<ApiResponse<StaffLoginRecord>>(`/staff-logins/${id}/unblock`, {});
  }
}
