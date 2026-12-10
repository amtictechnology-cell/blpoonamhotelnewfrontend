import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/services/auth.service';
import { BranchService } from '../../../core/services/branch.service';
import { DriverService } from '../../../core/services/driver.service';
import { DriverEntryService } from '../../../core/services/driver-entry.service';
import { SocketService } from '../../../core/services/socket.service';
import { Branch } from '../../../core/models/branch.model';
import { DriverProfileResponse } from '../../../core/models/driver.model';
import { DriverEntry, EntryType } from '../../../core/models/driver-entry.model';
import { EntryDialogComponent } from '../entry-dialog/entry-dialog.component';

@Component({
  selector: 'app-driver-profile',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatTooltipModule,
  ],
  templateUrl: './driver-profile.component.html',
  styleUrl: './driver-profile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverProfileComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  readonly authService = inject(AuthService);
  private readonly branchService = inject(BranchService);
  private readonly driverService = inject(DriverService);
  private readonly entryService = inject(DriverEntryService);
  private readonly socketService = inject(SocketService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  private driverId = '';

  readonly loadingProfile = signal(false);
  readonly loadingEntries = signal(false);
  readonly quickSubmitting = signal(false);
  readonly exporting = signal(false);
  readonly profile = signal<DriverProfileResponse | null>(null);
  readonly entries = signal<DriverEntry[]>([]);
  readonly branches = signal<Branch[]>([]);
  readonly totalEntries = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('createdAt');
  readonly sortOrder = signal<'asc' | 'desc'>('desc');
  readonly highlightedEntryId = signal<string | null>(null);

  readonly filterForm = this.fb.nonNullable.group({
    branchId: [''],
    entryType: ['' as EntryType | ''],
    startDate: [''],
    endDate: [''],
    search: [''],
  });

  readonly displayedColumns = [
    'entrySerialNumber',
    'businessDate',
    'entryType',
    'branchName',
    'partyAmount',
    'commissionAmount',
    'cashAmount',
    'onlineAmount',
    'createdByName',
    'createdAt',
    'actions',
  ];

  readonly trackByEntryId = (_index: number, item: DriverEntry): string => item._id;

  ngOnInit(): void {
    this.branchService.getBranches().subscribe({
      next: (res) => this.branches.set(res.data || []),
    });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const nextId = params.get('id') || '';
      if (this.driverId && this.driverId !== nextId) {
        this.socketService.leaveDriverProfileRoom(this.driverId);
      }
      this.driverId = nextId;
      if (this.driverId) {
        this.socketService.joinDriverProfileRoom(this.driverId);
        this.loadProfile();
        this.loadEntries();
      }
    });

    this.filterForm.controls.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadEntries();
      });

    this.subscribeSocketEvents();
  }

  ngOnDestroy(): void {
    if (this.driverId) {
      this.socketService.leaveDriverProfileRoom(this.driverId);
    }
  }

  private subscribeSocketEvents(): void {
    this.socketService.entryCreated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((entry) => {
        const entryDriverId =
          typeof entry.driverId === 'string' ? entry.driverId : entry.driverId?._id;
        if (entryDriverId === this.driverId) {
          this.loadProfile(false);
          this.loadEntries(false);
        }
      });

    this.socketService.entryUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((entry) => {
        const entryDriverId =
          typeof entry.driverId === 'string' ? entry.driverId : entry.driverId?._id;
        if (entryDriverId === this.driverId) {
          this.loadProfile(false);
          this.loadEntries(false);
        }
      });

    this.socketService.entryDeleted$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((evt) => {
        if (evt.driverId === this.driverId) {
          this.loadProfile(false);
          this.loadEntries(false);
        }
      });

    this.socketService.driverUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((driver) => {
        if (driver._id === this.driverId) {
          this.loadProfile(false);
        }
      });
  }

  loadProfile(showLoader = true): void {
    if (showLoader) this.loadingProfile.set(true);
    this.driverService.getDriverProfile(this.driverId).subscribe({
      next: (res) => {
        this.profile.set(res.data);
        this.loadingProfile.set(false);
      },
      error: () => {
        this.loadingProfile.set(false);
      },
    });
  }

  loadEntries(showLoader = true): void {
    if (showLoader) this.loadingEntries.set(true);
    const f = this.filterForm.getRawValue();

    this.entryService
      .getEntriesByDriver(this.driverId, {
        page: this.page(),
        limit: this.limit(),
        branchId: f.branchId || undefined,
        entryType: f.entryType || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        search: f.search.trim() || undefined,
        sortBy: this.sortBy(),
        sortOrder: this.sortOrder(),
      })
      .subscribe({
        next: (res) => {
          this.entries.set(res.data || []);
          this.totalEntries.set(res.meta?.total ?? (res.data?.length || 0));
          this.loadingEntries.set(false);
        },
        error: () => {
          this.loadingEntries.set(false);
        },
      });
  }

  applyFilters(): void {
    this.page.set(1);
    this.loadEntries();
  }

  resetFilters(): void {
    this.filterForm.reset({
      branchId: '',
      entryType: '',
      startDate: '',
      endDate: '',
      search: '',
    });
    this.page.set(1);
    this.loadEntries();
  }

  onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.limit.set(event.pageSize);
    this.loadEntries();
  }

  onSortChange(sort: Sort): void {
    this.sortBy.set(sort.active || 'createdAt');
    this.sortOrder.set((sort.direction as 'asc' | 'desc') || 'desc');
    this.loadEntries();
  }

  private applyStatsDelta(delta: {
    party: number;
    commission: number;
    cash: number;
    online: number;
    count: number;
  }): void {
    this.profile.update((curr) => {
      if (!curr) return curr;
      return {
        ...curr,
        stats: {
          ...curr.stats,
          totalPartyAmount: Math.max(curr.stats.totalPartyAmount + delta.party, 0),
          totalCommissionAmount: Math.max(curr.stats.totalCommissionAmount + delta.commission, 0),
          totalCash: Math.max(curr.stats.totalCash + delta.cash, 0),
          totalOnline: Math.max(curr.stats.totalOnline + delta.online, 0),
          totalEntries: Math.max(curr.stats.totalEntries + delta.count, 0),
        },
      };
    });
  }

  openCreateEntryModal(): void {
    const driver = this.profile()?.driver;
    if (!driver) return;

    const ref = this.dialog.open(EntryDialogComponent, {
      width: '540px',
      maxWidth: '96vw',
      disableClose: true,
      data: { mode: 'create', driver },
    });

    ref.afterClosed().subscribe((result) => {
      if (!result || result.action !== 'create') return;

      const user = this.authService.currentUser();
      const p = result.payload;
      const tempId = `temp-${p.idempotencyKey}`;
      const optimisticEntry: DriverEntry = {
        _id: tempId,
        entrySerialNumber: 0,
        driverId: driver,
        branchId: user?.branchId || '',
        branchName: user?.branchName || '',
        entryType: 'NORMAL',
        partyAmount: p.partyAmount,
        commissionAmount: p.commissionAmount,
        cashAmount: p.cashAmount,
        onlineAmount: p.onlineAmount,
        entryDate: p.entryDate,
        businessDate: p.entryDate,
        notes: p.notes || '',
        createdBy: user?.userId || '',
        createdByName: user?.staffName || '',
        createdAt: new Date().toISOString(),
      };

      // Optimistic UI: prepend entry & update totals immediately
      this.entries.update((curr) => [optimisticEntry, ...curr].slice(0, this.limit()));
      this.totalEntries.update((t) => t + 1);
      this.applyStatsDelta({
        party: p.partyAmount,
        commission: p.commissionAmount,
        cash: p.cashAmount,
        online: p.onlineAmount,
        count: 1,
      });

      this.entryService.createEntry(p).subscribe({
        next: (res) => {
          const saved = res.data;
          this.entries.update((curr) => {
            const withoutDup = curr.filter((e) => e._id !== saved._id);
            return withoutDup.map((e) => (e._id === tempId ? saved : e));
          });
          this.snackBar.open(
            `Entry #${saved.entrySerialNumber} recorded at ${saved.branchName}.`,
            'OK',
            { duration: 2500, panelClass: ['pos-snackbar-success'] }
          );
        },
        error: (err) => {
          // Rollback optimistic entry & totals on failure
          this.entries.update((curr) => curr.filter((e) => e._id !== tempId));
          this.totalEntries.update((t) => Math.max(t - 1, 0));
          this.applyStatsDelta({
            party: -p.partyAmount,
            commission: -p.commissionAmount,
            cash: -p.cashAmount,
            online: -p.onlineAmount,
            count: -1,
          });
          this.snackBar.open(err?.error?.message || 'Failed to create entry.', 'Close', {
            duration: 4500,
            panelClass: ['pos-snackbar-error'],
          });
        },
      });
    });
  }

  triggerQuickEntry(): void {
    const driver = this.profile()?.driver;
    const branchName = this.authService.currentUser()?.branchName || '';
    if (!driver || this.quickSubmitting()) return;

    const confirmed = window.confirm(
      `Create Quick Entry (₹0 amounts) for ${driver.name} (#${driver.serialNumber}) at ${branchName} branch for today?`
    );
    if (!confirmed) return;

    this.quickSubmitting.set(true);
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `quick-${Date.now()}`;

    this.entryService.createQuickEntry(driver._id, idempotencyKey).subscribe({
      next: (res) => {
        this.quickSubmitting.set(false);
        const { entry, alreadyExists } = res.data;
        this.highlightedEntryId.set(entry._id);

        if (alreadyExists) {
          this.snackBar.open(
            `Quick Entry #${entry.entrySerialNumber} already exists for ${branchName} today. Highlighted below.`,
            'OK',
            { duration: 4500, panelClass: ['pos-snackbar-info'] }
          );
        } else {
          this.snackBar.open(
            `Quick Entry #${entry.entrySerialNumber} created at ${branchName}.`,
            'OK',
            { duration: 3500, panelClass: ['pos-snackbar-success'] }
          );
        }

        this.loadProfile(false);
        this.loadEntries(false);
      },
      error: (err) => {
        this.quickSubmitting.set(false);
        this.snackBar.open(err?.error?.message || 'Quick Entry failed.', 'Close', {
          duration: 4000,
          panelClass: ['pos-snackbar-error'],
        });
      },
    });
  }

  canModifyEntry(entry: DriverEntry): boolean {
    const user = this.authService.currentUser();
    if (!user) return false;
    return user.role === 'OWNER' || String(entry.branchId) === String(user.branchId);
  }

  openEntryModal(mode: 'view' | 'edit', entry: DriverEntry): void {
    const driver = this.profile()?.driver;
    if (!driver) return;

    const ref = this.dialog.open(EntryDialogComponent, {
      width: '540px',
      maxWidth: '96vw',
      disableClose: mode === 'edit',
      data: { mode, driver, entry },
    });

    ref.afterClosed().subscribe((result) => {
      if (!result || result.action !== 'edit') return;

      const prev = result.previousEntry as DriverEntry;
      const p = result.payload;
      const delta = {
        party: p.partyAmount - prev.partyAmount,
        commission: p.commissionAmount - prev.commissionAmount,
        cash: p.cashAmount - prev.cashAmount,
        online: p.onlineAmount - prev.onlineAmount,
        count: 0,
      };

      const optimisticUpdated: DriverEntry = {
        ...prev,
        ...p,
        businessDate: p.entryDate || prev.businessDate,
      };

      this.entries.update((curr) =>
        curr.map((e) => (e._id === prev._id ? optimisticUpdated : e))
      );
      this.applyStatsDelta(delta);

      this.entryService.updateEntry(result.id, p).subscribe({
        next: (res) => {
          this.entries.update((curr) =>
            curr.map((e) => (e._id === res.data._id ? res.data : e))
          );
          this.snackBar.open(`Entry #${res.data.entrySerialNumber} updated.`, 'OK', {
            duration: 2500,
            panelClass: ['pos-snackbar-success'],
          });
        },
        error: (err) => {
          // Rollback on failure
          this.entries.update((curr) => curr.map((e) => (e._id === prev._id ? prev : e)));
          this.applyStatsDelta({
            party: -delta.party,
            commission: -delta.commission,
            cash: -delta.cash,
            online: -delta.online,
            count: 0,
          });
          this.snackBar.open(err?.error?.message || 'Failed to update entry.', 'Close', {
            duration: 4000,
            panelClass: ['pos-snackbar-error'],
          });
        },
      });
    });
  }

  deleteEntry(entry: DriverEntry): void {
    if (!this.canModifyEntry(entry)) return;
    const confirmed = window.confirm(
      `Delete Entry #${entry.entrySerialNumber} (${entry.branchName})? This cannot be undone.`
    );
    if (!confirmed) return;

    const previousEntries = this.entries();
    this.entries.update((curr) => curr.filter((e) => e._id !== entry._id));
    this.totalEntries.update((t) => Math.max(t - 1, 0));
    this.applyStatsDelta({
      party: -entry.partyAmount,
      commission: -entry.commissionAmount,
      cash: -entry.cashAmount,
      online: -entry.onlineAmount,
      count: -1,
    });

    this.entryService.deleteEntry(entry._id).subscribe({
      next: () => {
        this.snackBar.open(`Entry #${entry.entrySerialNumber} deleted.`, 'OK', {
          duration: 2500,
          panelClass: ['pos-snackbar-success'],
        });
      },
      error: (err) => {
        // Rollback on failure
        this.entries.set(previousEntries);
        this.totalEntries.update((t) => t + 1);
        this.applyStatsDelta({
          party: entry.partyAmount,
          commission: entry.commissionAmount,
          cash: entry.cashAmount,
          online: entry.onlineAmount,
          count: 1,
        });
        this.snackBar.open(err?.error?.message || 'Unable to delete entry.', 'Close', {
          duration: 4000,
          panelClass: ['pos-snackbar-error'],
        });
      },
    });
  }

  exportExcel(): void {
    if (this.exporting()) return;
    this.exporting.set(true);
    const f = this.filterForm.getRawValue();

    this.entryService
      .exportDriverEntriesExcel(this.driverId, {
        branchId: f.branchId || undefined,
        entryType: f.entryType || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        search: f.search.trim() || undefined,
      })
      .subscribe({
        next: (blob) => {
          this.exporting.set(false);
          const sr = this.profile()?.driver?.serialNumber || 'driver';
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `driver-${sr}-entries.xlsx`;
          a.click();
          URL.revokeObjectURL(url);
        },
        error: () => {
          this.exporting.set(false);
          this.snackBar.open('Excel export failed.', 'Close', {
            duration: 3500,
            panelClass: ['pos-snackbar-error'],
          });
        },
      });
  }
}
