import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';
import { BranchReportRow, DriverReportRow } from '../models/dashboard.model';
import { DriverEntry, DriverEntryQuery } from '../models/driver-entry.model';

@Injectable({
  providedIn: 'root',
})
export class ReportService {
  private readonly api = inject(ApiService);

  getDriverReport(query: DriverEntryQuery = {}): Observable<ApiResponse<DriverReportRow[]>> {
    return this.api.get<ApiResponse<DriverReportRow[]>>('/reports/driver', query);
  }

  getBranchReport(query: DriverEntryQuery = {}): Observable<ApiResponse<BranchReportRow[]>> {
    return this.api.get<ApiResponse<BranchReportRow[]>>('/reports/branch', query);
  }

  getEntriesReport(query: DriverEntryQuery = {}): Observable<ApiResponse<DriverEntry[]>> {
    return this.api.get<ApiResponse<DriverEntry[]>>('/reports/entries', {
      ...query,
      format: 'json',
    });
  }

  exportEntriesExcel(query: DriverEntryQuery = {}): Observable<Blob> {
    return this.api.getBlob('/reports/entries', {
      ...query,
      format: 'excel',
    });
  }
}
