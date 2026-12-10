import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';
import { Branch } from '../models/branch.model';

@Injectable({
  providedIn: 'root',
})
export class BranchService {
  private readonly api = inject(ApiService);

  getBranches(): Observable<ApiResponse<Branch[]>> {
    return this.api.get<ApiResponse<Branch[]>>('/branches');
  }
}
