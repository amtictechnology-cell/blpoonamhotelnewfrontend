import { Injectable, OnDestroy, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { Driver } from '../models/driver.model';
import { DriverEntry } from '../models/driver-entry.model';

export interface DriverDeletedEvent {
  _id: string;
  serialNumber: number;
}

export interface EntryDeletedEvent {
  _id: string;
  driverId: string;
  branchId: string;
  entrySerialNumber: number;
}

export interface DashboardUpdatedEvent {
  timestamp: string;
  type: string;
  branchId?: string;
  driverId?: string;
}

export interface StaffLoginUpdatedEvent {
  timestamp: string;
  type: string;
  staffId?: string;
  staffName?: string;
  staffMobile?: string;
  isBlocked?: boolean;
}

export interface StaffBlockedEvent {
  staffMobile: string;
  message: string;
  timestamp: string;
}

@Injectable({
  providedIn: 'root',
})
export class SocketService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private socket: Socket | null = null;
  private activeToken: string | null = null;

  readonly connected = signal(false);

  private readonly driverCreatedSubject = new Subject<Driver>();
  private readonly driverUpdatedSubject = new Subject<Driver>();
  private readonly driverDeletedSubject = new Subject<DriverDeletedEvent>();
  private readonly driverRecentSubject = new Subject<Driver>();
  private readonly entryCreatedSubject = new Subject<DriverEntry>();
  private readonly entryUpdatedSubject = new Subject<DriverEntry>();
  private readonly entryDeletedSubject = new Subject<EntryDeletedEvent>();
  private readonly dashboardUpdatedSubject = new Subject<DashboardUpdatedEvent>();
  private readonly staffLoginUpdatedSubject = new Subject<StaffLoginUpdatedEvent>();
  private readonly staffBlockedSubject = new Subject<StaffBlockedEvent>();

  readonly driverCreated$ = this.driverCreatedSubject.asObservable();
  readonly driverUpdated$ = this.driverUpdatedSubject.asObservable();
  readonly driverDeleted$ = this.driverDeletedSubject.asObservable();
  readonly driverRecent$ = this.driverRecentSubject.asObservable();
  readonly entryCreated$ = this.entryCreatedSubject.asObservable();
  readonly entryUpdated$ = this.entryUpdatedSubject.asObservable();
  readonly entryDeleted$ = this.entryDeletedSubject.asObservable();
  readonly dashboardUpdated$ = this.dashboardUpdatedSubject.asObservable();
  readonly staffLoginUpdated$ = this.staffLoginUpdatedSubject.asObservable();
  readonly staffBlocked$ = this.staffBlockedSubject.asObservable();

  connect(token: string): void {
    if (!isPlatformBrowser(this.platformId) || !token) {
      return;
    }

    if (this.socket && this.activeToken === token && this.socket.connected) {
      return;
    }

    this.disconnect();
    this.activeToken = token;

    this.socket = io(environment.socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
    });

    this.socket.on('connect', () => {
      this.connected.set(true);
    });

    this.socket.on('disconnect', () => {
      this.connected.set(false);
    });

    this.socket.on('connect_error', () => {
      this.connected.set(false);
    });

    // Register each backend event once on the singleton socket
    this.socket.on('driver:created', (driver: Driver) => this.driverCreatedSubject.next(driver));
    this.socket.on('driver:updated', (driver: Driver) => this.driverUpdatedSubject.next(driver));
    this.socket.on('driver:deleted', (evt: DriverDeletedEvent) =>
      this.driverDeletedSubject.next(evt)
    );
    this.socket.on('driver:recent', (driver: Driver) => this.driverRecentSubject.next(driver));
    this.socket.on('driver-entry:created', (entry: DriverEntry) =>
      this.entryCreatedSubject.next(entry)
    );
    this.socket.on('driver-entry:updated', (entry: DriverEntry) =>
      this.entryUpdatedSubject.next(entry)
    );
    this.socket.on('driver-entry:deleted', (evt: EntryDeletedEvent) =>
      this.entryDeletedSubject.next(evt)
    );
    this.socket.on('dashboard:updated', (evt: DashboardUpdatedEvent) =>
      this.dashboardUpdatedSubject.next(evt)
    );
    this.socket.on('staff-login:updated', (evt: StaffLoginUpdatedEvent) =>
      this.staffLoginUpdatedSubject.next(evt)
    );
    this.socket.on('staff:blocked', (evt: StaffBlockedEvent) =>
      this.staffBlockedSubject.next(evt)
    );
  }

  joinDriverProfileRoom(driverId: string): void {
    if (this.socket?.connected && driverId) {
      this.socket.emit('driver-profile:join', driverId);
    }
  }

  leaveDriverProfileRoom(driverId: string): void {
    if (this.socket?.connected && driverId) {
      this.socket.emit('driver-profile:leave', driverId);
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.activeToken = null;
    this.connected.set(false);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
