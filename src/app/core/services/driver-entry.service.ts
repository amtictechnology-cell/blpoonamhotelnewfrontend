import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';
import {
  CreateEntryPayload,
  DriverEntry,
  DriverEntryQuery,
  QuickEntryResponse,
  UpdateEntryPayload,
} from '../models/driver-entry.model';

@Injectable({
  providedIn: 'root',
})
export class DriverEntryService {
  private readonly api = inject(ApiService);

  createEntry(payload: CreateEntryPayload): Observable<ApiResponse<DriverEntry>> {
    return this.api.post<ApiResponse<DriverEntry>>('/driver-entries', payload);
  }

  createQuickEntry(
    driverId: string,
    idempotencyKey?: string,
    notes?: string
  ): Observable<ApiResponse<QuickEntryResponse>> {
    return this.api.post<ApiResponse<QuickEntryResponse>>('/driver-entries/quick', {
      driverId,
      idempotencyKey,
      notes,
    });
  }

  getEntries(query: DriverEntryQuery = {}): Observable<ApiResponse<DriverEntry[]>> {
    return this.api.get<ApiResponse<DriverEntry[]>>('/driver-entries', query);
  }

  getEntriesByDriver(
    driverId: string,
    query: DriverEntryQuery = {}
  ): Observable<ApiResponse<DriverEntry[]>> {
    return this.api.get<ApiResponse<DriverEntry[]>>(`/driver-entries/driver/${driverId}`, query);
  }

  exportDriverEntriesExcel(driverId: string, query: DriverEntryQuery = {}): Observable<Blob> {
    return this.api.getBlob(`/driver-entries/driver/${driverId}`, {
      ...query,
      export: 'excel',
    });
  }

  updateEntry(id: string, payload: UpdateEntryPayload): Observable<ApiResponse<DriverEntry>> {
    return this.api.put<ApiResponse<DriverEntry>>(`/driver-entries/${id}`, payload);
  }

  deleteEntry(id: string): Observable<ApiResponse<{ _id: string; entrySerialNumber: number }>> {
    return this.api.delete<ApiResponse<{ _id: string; entrySerialNumber: number }>>(
      `/driver-entries/${id}`
    );
  }
}
