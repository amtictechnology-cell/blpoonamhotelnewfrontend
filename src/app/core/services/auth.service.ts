import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Observable, catchError, of, tap } from 'rxjs';
import { ApiService } from './api.service';
import { SocketService } from './socket.service';
import { ApiResponse } from '../models/api-response.model';
import { AuthUser, LoginRequest, LoginResponse } from '../models/auth.model';

const TOKEN_STORAGE_KEY = 'bl_poonam_token';
const USER_STORAGE_KEY = 'bl_poonam_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly socketService = inject(SocketService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly _token = signal<string | null>(null);
  private readonly _user = signal<AuthUser | null>(null);

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() && this._user()));
  readonly isOwner = computed(() => this._user()?.role === 'OWNER');
  readonly currentBranchName = computed(() => this._user()?.branchName ?? '');

  constructor() {
    this.restoreSession();
  }

  private restoreSession(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    const storedUserRaw = localStorage.getItem(USER_STORAGE_KEY);

    if (storedToken && storedUserRaw) {
      try {
        const parsedUser = JSON.parse(storedUserRaw) as AuthUser;
        this._token.set(storedToken);
        this._user.set(parsedUser);
        this.socketService.connect(storedToken);
      } catch {
        this.clearLocalSession();
      }
    }
  }

  login(payload: LoginRequest): Observable<ApiResponse<LoginResponse>> {
    return this.api.post<ApiResponse<LoginResponse>>('/auth/login', payload).pipe(
      tap((res) => {
        if (res.success && res.data?.token) {
          this.setSession(res.data.token, res.data.user);
        }
      })
    );
  }

  refreshMe(): Observable<ApiResponse<AuthUser>> {
    return this.api.get<ApiResponse<AuthUser>>('/auth/me').pipe(
      tap((res) => {
        if (res.success && res.data) {
          this._user.set(res.data);
          if (isPlatformBrowser(this.platformId)) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.data));
          }
        }
      })
    );
  }

  logout(): void {
    const hasToken = Boolean(this._token());
    if (hasToken) {
      this.api
        .post('/auth/logout', {})
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
    this.clearLocalSession();
    this.router.navigate(['/login']);
  }

  forceLogout(): void {
    this.clearLocalSession();
    this.router.navigate(['/login']);
  }

  private setSession(token: string, user: AuthUser): void {
    this._token.set(token);
    this._user.set(user);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
    this.socketService.connect(token);
  }

  clearLocalSession(): void {
    this.socketService.disconnect();
    this._token.set(null);
    this._user.set(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  }
}
