import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { BranchService } from '../../core/services/branch.service';
import { ReportService } from '../../core/services/report.service';
import { SocketService } from '../../core/services/socket.service';
import { Branch } from '../../core/models/branch.model';
import { BranchReportRow, DriverReportRow } from '../../core/models/dashboard.model';
import { DriverEntry, EntryType } from '../../core/models/driver-entry.model';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatProgressBarModule,
  ],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  readonly authService = inject(AuthService);
  private readonly branchService = inject(BranchService);
  private readonly reportService = inject(ReportService);
  private readonly socketService = inject(SocketService);
  private readonly snackBar = inject(MatSnackBar);

  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly branches = signal<Branch[]>([]);
  readonly entries = signal<DriverEntry[]>([]);
  readonly entriesTotal = signal(0);
  readonly entriesSummary = signal({
    totalPartyAmount: 0,
    totalCommissionAmount: 0,
    totalCash: 0,
    totalOnline: 0,
  });
  readonly driverRows = signal<DriverReportRow[]>([]);
  readonly branchRows = signal<BranchReportRow[]>([]);
  readonly page = signal(1);
  readonly limit = signal(25);

  readonly filterForm = this.fb.nonNullable.group({
    branchId: [''],
    entryType: ['' as EntryType | ''],
    startDate: [''],
    endDate: [''],
  });

  readonly entryColumns = [
    'entrySerialNumber',
    'businessDate',
    'entryType',
    'branchName',
    'driver',
    'partyAmount',
    'commissionAmount',
    'cashAmount',
    'onlineAmount',
    'createdByName',
  ];

  readonly driverColumns = [
    'serialNumber',
    'driverName',
    'mobile',
    'branchesVisited',
    'totalEntries',
    'totalPartyAmount',
    'totalCommissionAmount',
    'totalCash',
    'totalOnline',
  ];

  readonly branchColumns = [
    'branchName',
    'uniqueDriversCount',
    'totalEntries',
    'normalEntries',
    'quickEntries',
    'totalPartyAmount',
    'totalCommissionAmount',
    'totalCash',
    'totalOnline',
  ];

  ngOnInit(): void {
    if (this.authService.isOwner()) {
      this.branchService.getBranches().subscribe({
        next: (res) => this.branches.set(res.data || []),
      });
    }

    this.loadAllReports();

    this.socketService.dashboardUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadAllReports(false);
      });
  }

  private getFilterParams() {
    const f = this.filterForm.getRawValue();
    return {
      branchId: this.authService.isOwner() ? f.branchId || undefined : undefined,
      entryType: f.entryType || undefined,
      startDate: f.startDate || undefined,
      endDate: f.endDate || undefined,
    };
  }

  loadAllReports(showLoader = true): void {
    if (showLoader) this.loading.set(true);
    const filters = this.getFilterParams();

    this.reportService
      .getEntriesReport({ ...filters, page: this.page(), limit: this.limit() })
      .subscribe({
        next: (res) => {
          this.entries.set(res.data || []);
          this.entriesTotal.set(res.meta?.total ?? (res.data?.length || 0));
          if (res.meta?.summary) {
            this.entriesSummary.set(res.meta.summary);
          }
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });

    this.reportService.getDriverReport(filters).subscribe({
      next: (res) => this.driverRows.set(res.data || []),
    });

    this.reportService.getBranchReport(filters).subscribe({
      next: (res) => this.branchRows.set(res.data || []),
    });
  }

  applyFilters(): void {
    this.page.set(1);
    this.loadAllReports();
  }

  resetFilters(): void {
    this.filterForm.reset({
      branchId: '',
      entryType: '',
      startDate: '',
      endDate: '',
    });
    this.page.set(1);
    this.loadAllReports();
  }

  onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.limit.set(event.pageSize);
    this.loadAllReports();
  }

  driverObj(entry: DriverEntry) {
    return typeof entry.driverId === 'object' ? entry.driverId : null;
  }

  exportExcel(): void {
    if (this.exporting()) return;
    this.exporting.set(true);

    this.reportService.exportEntriesExcel(this.getFilterParams()).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bl-poonam-entries-report-${new Date().toISOString().slice(0, 10)}.xlsx`;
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
