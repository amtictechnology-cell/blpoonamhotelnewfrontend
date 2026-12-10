import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';
import {
  Driver,
  DriverPayload,
  DriverProfileResponse,
  DriverQuery,
} from '../models/driver.model';

@Injectable({
  providedIn: 'root',
})
export class DriverService {
  private readonly api = inject(ApiService);

  getDrivers(query: DriverQuery = {}): Observable<ApiResponse<Driver[]>> {
    return this.api.get<ApiResponse<Driver[]>>('/drivers', query);
  }

  getNextSerialPreview(): Observable<ApiResponse<{ nextSerialNumber: number }>> {
    return this.api.get<ApiResponse<{ nextSerialNumber: number }>>('/drivers/next-serial');
  }

  getRecentDrivers(minutes = 60): Observable<ApiResponse<Driver[]>> {
    return this.api.get<ApiResponse<Driver[]>>('/drivers/recent', { minutes });
  }

  getDriverProfile(id: string): Observable<ApiResponse<DriverProfileResponse>> {
    return this.api.get<ApiResponse<DriverProfileResponse>>(`/drivers/${id}`);
  }

  createDriver(payload: DriverPayload): Observable<ApiResponse<Driver>> {
    return this.api.post<ApiResponse<Driver>>('/drivers', payload);
  }

  updateDriver(id: string, payload: Partial<DriverPayload>): Observable<ApiResponse<Driver>> {
    return this.api.put<ApiResponse<Driver>>(`/drivers/${id}`, payload);
  }

  deleteDriver(id: string): Observable<ApiResponse<{ _id: string; serialNumber: number }>> {
    return this.api.delete<ApiResponse<{ _id: string; serialNumber: number }>>(`/drivers/${id}`);
  }
}
