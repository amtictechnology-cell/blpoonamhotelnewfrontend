import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { BranchService } from '../../core/services/branch.service';
import { SocketService } from '../../core/services/socket.service';
import { DashboardStats } from '../../core/models/dashboard.model';
import { Branch } from '../../core/models/branch.model';
import { StaffLoginsComponent } from '../staff-logins/staff-logins.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatSelectModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
    StaffLoginsComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly branchService = inject(BranchService);
  private readonly socketService = inject(SocketService);

  readonly loading = signal(false);
  readonly stats = signal<DashboardStats | null>(null);
  readonly branches = signal<Branch[]>([]);
  readonly selectedBranchId = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly branchColumns = [
    'branchName',
    'todaysEntries',
    'totalEntries',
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

    this.loadStats();

    // Real-time refresh whenever backend emits dashboard:updated
    this.socketService.dashboardUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadStats(false);
      });
  }

  onBranchFilterChange(branchId: string): void {
    this.selectedBranchId.set(branchId);
    this.loadStats();
  }

  loadStats(showProgress = true): void {
    if (showProgress) {
      this.loading.set(true);
    }
    this.errorMessage.set('');

    const branchId = this.authService.isOwner() ? this.selectedBranchId() || undefined : undefined;
    this.dashboardService.getStats(branchId).subscribe({
      next: (res) => {
        this.stats.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message || 'Failed to load dashboard statistics.');
      },
    });
  }
}
