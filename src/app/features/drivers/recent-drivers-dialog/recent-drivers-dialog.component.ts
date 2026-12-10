import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DriverService } from '../../../core/services/driver.service';
import { SocketService } from '../../../core/services/socket.service';
import { Driver } from '../../../core/models/driver.model';

@Component({
  selector: 'app-recent-drivers-dialog',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    MatDialogModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './recent-drivers-dialog.component.html',
  styleUrl: './recent-drivers-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentDriversDialogComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly driverService = inject(DriverService);
  private readonly socketService = inject(SocketService);
  private readonly dialogRef = inject(MatDialogRef<RecentDriversDialogComponent>);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly drivers = signal<Driver[]>([]);
  readonly serverTime = signal<string>('');
  readonly displayedColumns = [
    'serialNumber',
    'name',
    'mobile',
    'carNumber',
    'createdFromBranchName',
    'createdByName',
    'createdAt',
    'action',
  ];

  ngOnInit(): void {
    this.loadRecent();

    this.socketService.driverRecent$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadRecent();
      });

    this.socketService.entryCreated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadRecent();
      });
  }

  loadRecent(): void {
    this.loading.set(true);
    this.driverService.getRecentDrivers(60).subscribe({
      next: (res) => {
        this.drivers.set(res.data || []);
        this.serverTime.set(res.meta?.serverTime || '');
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  openProfile(driver: Driver): void {
    this.dialogRef.close();
    this.router.navigate(['/drivers', driver._id]);
  }
}
