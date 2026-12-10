import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { StaffLoginService } from '../../core/services/staff-login.service';
import { SocketService } from '../../core/services/socket.service';
import {
  StaffLoginFilterStatus,
  StaffLoginRecord,
  StaffLoginSummary,
} from '../../core/models/staff-login.model';

@Component({
  selector: 'app-staff-logins',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    MatTooltipModule,
    MatSnackBarModule,
  ],
  templateUrl: './staff-logins.component.html',
  styleUrl: './staff-logins.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffLoginsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly staffLoginService = inject(StaffLoginService);
  private readonly socketService = inject(SocketService);
  private readonly snackBar = inject(MatSnackBar);

  readonly branchId = input<string>('');

  readonly loading = signal(false);
  readonly staffLogins = signal<StaffLoginRecord[]>([]);
  readonly summary = signal<StaffLoginSummary>({
    totalStaff: 0,
    activeStaff: 0,
    blockedStaff: 0,
  });
  readonly searchText = signal('');
  readonly statusFilter = signal<StaffLoginFilterStatus>('all');
  readonly updatingId = signal<string | null>(null);
  readonly errorMessage = signal('');

  readonly displayedColumns = [
    'staffMember',
    'staffMobile',
    'lastBranchName',
    'lastLoginAt',
    'status',
    'actions',
  ];

  private initialized = false;

  constructor() {
    effect(() => {
      const selectedBranch = this.branchId();
      if (this.initialized) {
        void selectedBranch;
        this.loadStaffLogins(false);
      }
    });
  }

  ngOnInit(): void {
    this.initialized = true;
    this.loadStaffLogins();

    this.socketService.staffLoginUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadStaffLogins(false);
      });
  }

  onSearchChange(value: string): void {
    this.searchText.set(value);
    this.loadStaffLogins(false);
  }

  onStatusFilterChange(status: StaffLoginFilterStatus): void {
    this.statusFilter.set(status);
    this.loadStaffLogins(false);
  }

  loadStaffLogins(showProgress = true): void {
    if (showProgress) {
      this.loading.set(true);
    }
    this.errorMessage.set('');

    this.staffLoginService
      .getStaffLogins({
        search: this.searchText().trim() || undefined,
        status: this.statusFilter(),
        branchId: this.branchId() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.staffLogins.set(res.data?.staffLogins || []);
          this.summary.set(
            res.data?.summary || {
              totalStaff: 0,
              activeStaff: 0,
              blockedStaff: 0,
            }
          );
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(
            err?.error?.message || 'Failed to load staff login records.'
          );
        },
      });
  }

  toggleBlockStatus(row: StaffLoginRecord): void {
    if (this.updatingId()) return;
    this.updatingId.set(row._id);

    const request$ = row.isBlocked
      ? this.staffLoginService.unblockStaff(row._id)
      : this.staffLoginService.blockStaff(row._id);

    request$.subscribe({
      next: (res) => {
        this.updatingId.set(null);
        const updated = res.data;
        if (updated) {
          this.staffLogins.update((items) =>
            items.map((item) => (item._id === updated._id ? updated : item))
          );
        }
        this.loadStaffLogins(false);
        this.snackBar.open(
          res.message ||
            (row.isBlocked ? 'Staff unblocked successfully.' : 'Staff blocked successfully.'),
          'OK',
          {
            duration: 3500,
            panelClass: [row.isBlocked ? 'pos-snackbar-success' : 'pos-snackbar-info'],
          }
        );
      },
      error: (err) => {
        this.updatingId.set(null);
        this.snackBar.open(
          err?.error?.message || 'Unable to update staff access status.',
          'Close',
          { duration: 4000, panelClass: ['pos-snackbar-error'] }
        );
      },
    });
  }

  getInitial(name: string): string {
    const trimmed = String(name || '').trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : 'S';
  }
}
