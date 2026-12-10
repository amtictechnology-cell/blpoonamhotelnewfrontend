import { ChangeDetectionStrategy, Component, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/services/auth.service';
import { DriverEntryService } from '../../../core/services/driver-entry.service';
import { Driver } from '../../../core/models/driver.model';

export interface QuickEntryDialogData {
  driver: Driver;
}

@Component({
  selector: 'app-quick-entry-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './quick-entry-dialog.component.html',
  styleUrl: './quick-entry-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickEntryDialogComponent implements OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly entryService = inject(DriverEntryService);
  private readonly dialogRef = inject(MatDialogRef<QuickEntryDialogComponent>);
  readonly data = inject<QuickEntryDialogData>(MAT_DIALOG_DATA);

  private autoCloseTimer: ReturnType<typeof setTimeout> | null = null;

  readonly branchName = this.authService.currentBranchName();
  readonly submitting = signal(false);
  readonly successState = signal(false);
  readonly successMessage = signal('');
  readonly errorMessage = signal('');

  private readonly idempotencyKey =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `quick-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  onConfirm(): void {
    if (this.submitting() || this.successState()) return;

    this.submitting.set(true);
    this.errorMessage.set('');

    this.entryService.createQuickEntry(this.data.driver._id, this.idempotencyKey).subscribe({
      next: (res) => {
        this.submitting.set(false);
        const { entry, alreadyExists } = res.data;
        this.successMessage.set(
          alreadyExists
            ? `Quick Entry #${entry.entrySerialNumber} already exists for ${this.branchName} today.`
            : `Quick Entry #${entry.entrySerialNumber} recorded at ${this.branchName}!`
        );
        this.successState.set(true);
        this.autoCloseTimer = setTimeout(() => {
          this.dialogRef.close(true);
        }, 2000);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message || 'Failed to create Quick Entry.');
      },
    });
  }

  ngOnDestroy(): void {
    if (this.autoCloseTimer) {
      clearTimeout(this.autoCloseTimer);
    }
  }
}
