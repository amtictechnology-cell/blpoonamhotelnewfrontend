import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DriverService } from '../../../core/services/driver.service';
import { SocketService } from '../../../core/services/socket.service';
import { AuthService } from '../../../core/services/auth.service';
import { Driver } from '../../../core/models/driver.model';
import { AddEditDriverDialogComponent } from '../add-edit-driver-dialog/add-edit-driver-dialog.component';
import { RecentDriversDialogComponent } from '../recent-drivers-dialog/recent-drivers-dialog.component';
import { QuickEntryDialogComponent } from '../quick-entry-dialog/quick-entry-dialog.component';

@Component({
  selector: 'app-drivers-list',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatDialogModule,
    MatTooltipModule,
  ],
  templateUrl: './drivers-list.component.html',
  styleUrl: './drivers-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriversListComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly driverService = inject(DriverService);
  private readonly socketService = inject(SocketService);
  readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly loading = signal(false);
  readonly drivers = signal<Driver[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);

  readonly displayedColumns = [
    'serialNumber',
    'name',
    'mobile',
    'carNumber',
    'createdFromBranchName',
    'actions',
  ];

  readonly trackByDriverId = (_index: number, item: Driver): string => item._id;

  ngOnInit(): void {
    this.loadDrivers();

    // Debounced search input only (zero artificial delays for buttons/page changes)
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadDrivers();
      });

    this.subscribeRealTimeUpdates();
  }

  private subscribeRealTimeUpdates(): void {
    this.socketService.driverCreated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((newDriver) => {
        const search = this.searchControl.value.trim();
        if (this.page() === 1 && !search) {
          this.drivers.update((curr) => {
            if (curr.some((d) => d._id === newDriver._id)) return curr;
            return [newDriver, ...curr].slice(0, this.limit());
          });
          this.total.update((t) => t + 1);
        } else {
          this.loadDrivers(false);
        }
      });

    this.socketService.driverUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((updated) => {
        this.drivers.update((curr) =>
          curr.map((d) => (d._id === updated._id ? updated : d))
        );
      });

    this.socketService.driverDeleted$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ _id }) => {
        this.drivers.update((curr) => curr.filter((d) => d._id !== _id));
        this.total.update((t) => Math.max(t - 1, 0));
      });
  }

  loadDrivers(showLoader = true): void {
    if (showLoader) {
      this.loading.set(true);
    }

    this.driverService
      .getDrivers({
        page: this.page(),
        limit: this.limit(),
        search: this.searchControl.value.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.drivers.set(res.data || []);
          this.total.set(res.meta?.total ?? (res.data?.length || 0));
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
        },
      });
  }

  onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.limit.set(event.pageSize);
    this.loadDrivers();
  }

  openAddDriverModal(): void {
    const ref = this.dialog.open(AddEditDriverDialogComponent, {
      width: '460px',
      maxWidth: '95vw',
      disableClose: true,
    });

    ref.afterClosed().subscribe((result) => {
      if (!result || result.action !== 'create') return;

      const user = this.authService.currentUser();
      const tempId = `temp-${result.payload.idempotencyKey}`;
      const optimisticDriver: Driver = {
        _id: tempId,
        serialNumber: result.previewSerial ?? 0,
        name: result.payload.name,
        mobile: result.payload.mobile,
        carNumber: result.payload.carNumber || '',
        createdBy: user?.userId || '',
        createdByName: user?.staffName || '',
        createdFromBranch: user?.branchId || '',
        createdFromBranchName: user?.branchName || '',
        createdAt: new Date().toISOString(),
      };

      // Optimistic UI: show immediately without blocking or re-fetching list
      if (this.page() === 1 && !this.searchControl.value.trim()) {
        this.drivers.update((curr) => [optimisticDriver, ...curr].slice(0, this.limit()));
      }
      this.total.update((t) => t + 1);

      this.driverService.createDriver(result.payload).subscribe({
        next: (res) => {
          const saved = res.data;
          this.drivers.update((curr) => {
            const withoutDup = curr.filter((d) => d._id !== saved._id);
            return withoutDup.map((d) => (d._id === tempId ? saved : d));
          });
          this.snackBar.open(
            `Driver #${saved.serialNumber} (${saved.name}) added globally.`,
            'OK',
            { duration: 2500, panelClass: ['pos-snackbar-success'] }
          );
        },
        error: (err) => {
          // Rollback optimistic driver on failure
          this.drivers.update((curr) => curr.filter((d) => d._id !== tempId));
          this.total.update((t) => Math.max(t - 1, 0));
          this.snackBar.open(err?.error?.message || 'Failed to add driver.', 'Close', {
            duration: 4500,
            panelClass: ['pos-snackbar-error'],
          });
        },
      });
    });
  }

  openEditDriverModal(driver: Driver): void {
    const ref = this.dialog.open(AddEditDriverDialogComponent, {
      width: '460px',
      maxWidth: '95vw',
      disableClose: true,
      data: { driver },
    });

    ref.afterClosed().subscribe((result) => {
      if (!result || result.action !== 'edit') return;

      const previousSnapshot = { ...driver };
      const optimisticUpdated: Driver = {
        ...driver,
        name: result.payload.name,
        mobile: result.payload.mobile,
        carNumber: result.payload.carNumber,
      };

      this.drivers.update((curr) =>
        curr.map((d) => (d._id === driver._id ? optimisticUpdated : d))
      );

      this.driverService.updateDriver(result.id, result.payload).subscribe({
        next: (res) => {
          this.drivers.update((curr) =>
            curr.map((d) => (d._id === res.data._id ? res.data : d))
          );
          this.snackBar.open(`Driver #${res.data.serialNumber} updated.`, 'OK', {
            duration: 2500,
            panelClass: ['pos-snackbar-success'],
          });
        },
        error: (err) => {
          // Rollback on failure
          this.drivers.update((curr) =>
            curr.map((d) => (d._id === driver._id ? previousSnapshot : d))
          );
          this.snackBar.open(err?.error?.message || 'Failed to update driver.', 'Close', {
            duration: 4000,
            panelClass: ['pos-snackbar-error'],
          });
        },
      });
    });
  }

  openRecentDriversModal(): void {
    this.dialog.open(RecentDriversDialogComponent, {
      width: '920px',
      maxWidth: '96vw',
    });
  }

  openQuickEntryModal(driver: Driver): void {
    this.dialog.open(QuickEntryDialogComponent, {
      width: '420px',
      maxWidth: '95vw',
      disableClose: true,
      data: { driver },
    });
  }

  viewProfile(driver: Driver): void {
    this.router.navigate(['/drivers', driver._id]);
  }

  deleteDriver(driver: Driver): void {
    const confirmed = window.confirm(
      `Delete Driver #${driver.serialNumber} (${driver.name})? This action cannot be undone.`
    );
    if (!confirmed) return;

    this.driverService.deleteDriver(driver._id).subscribe({
      next: () => {
        this.snackBar.open(`Driver #${driver.serialNumber} deleted.`, 'OK', {
          duration: 3000,
          panelClass: ['pos-snackbar-success'],
        });
        this.loadDrivers(false);
      },
      error: (err) => {
        this.snackBar.open(err?.error?.message || 'Unable to delete driver.', 'Close', {
          duration: 4500,
          panelClass: ['pos-snackbar-error'],
        });
      },
    });
  }
}
