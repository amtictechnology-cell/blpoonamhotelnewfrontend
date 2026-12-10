import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/services/auth.service';
import { DriverEntryService } from '../../../core/services/driver-entry.service';
import { Driver } from '../../../core/models/driver.model';
import { DriverEntry } from '../../../core/models/driver-entry.model';

export interface EntryDialogData {
  mode: 'create' | 'edit' | 'view';
  driver: Driver;
  entry?: DriverEntry;
}

function paymentSplitValidator(group: AbstractControl): ValidationErrors | null {
  const party = Number(group.get('partyAmount')?.value ?? 0);
  const cash = Number(group.get('cashAmount')?.value ?? 0);
  const online = Number(group.get('onlineAmount')?.value ?? 0);

  if (!Number.isFinite(party) || !Number.isFinite(cash) || !Number.isFinite(online)) {
    return null;
  }

  if (Math.abs(cash + online - party) > 0.01) {
    return { paymentSplitMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-entry-dialog',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './entry-dialog.component.html',
  styleUrl: './entry-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly entryService = inject(DriverEntryService);
  private readonly dialogRef = inject(MatDialogRef<EntryDialogComponent>);
  private readonly snackBar = inject(MatSnackBar);
  readonly data = inject<EntryDialogData>(MAT_DIALOG_DATA);

  readonly submitting = signal(false);
  readonly errorMessage = signal('');
  readonly paymentMode = signal<'CASH' | 'ONLINE'>(
    this.data.entry && this.data.entry.onlineAmount > 0 && this.data.entry.cashAmount === 0
      ? 'ONLINE'
      : 'CASH'
  );

  private readonly idempotencyKey =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  readonly branchName = computed(() => {
    if (this.data.mode === 'create') {
      return this.authService.currentUser()?.branchName || '';
    }
    return this.data.entry?.branchName || this.authService.currentUser()?.branchName || '';
  });

  readonly form = this.fb.nonNullable.group(
    {
      partyAmount: [
        this.data.entry ? this.data.entry.partyAmount : 0,
        [Validators.required, Validators.min(0)],
      ],
      commissionAmount: [
        this.data.entry ? this.data.entry.commissionAmount : 0,
        [Validators.required, Validators.min(0)],
      ],
      cashAmount: [
        this.data.entry ? this.data.entry.cashAmount : 0,
        [Validators.required, Validators.min(0)],
      ],
      onlineAmount: [
        this.data.entry ? this.data.entry.onlineAmount : 0,
        [Validators.required, Validators.min(0)],
      ],
      entryDate: [
        this.data.entry?.businessDate || new Date().toISOString().slice(0, 10),
        [Validators.required],
      ],
      notes: [this.data.entry?.notes || '', [Validators.maxLength(300)]],
    },
    { validators: [paymentSplitValidator] }
  );

  get splitDifference(): number {
    const party = Number(this.form.controls.partyAmount.value || 0);
    const cash = Number(this.form.controls.cashAmount.value || 0);
    const online = Number(this.form.controls.onlineAmount.value || 0);
    return Number((party - (cash + online)).toFixed(2));
  }

  onPaymentModeChange(mode: 'CASH' | 'ONLINE'): void {
    this.paymentMode.set(mode);
    this.syncAmountsWithPaymentMode();
  }

  onPartyAmountChange(): void {
    this.syncAmountsWithPaymentMode();
  }

  private syncAmountsWithPaymentMode(): void {
    const party = Number(this.form.controls.partyAmount.value || 0);
    if (this.paymentMode() === 'CASH') {
      this.form.controls.cashAmount.setValue(party);
      this.form.controls.onlineAmount.setValue(0);
    } else {
      this.form.controls.cashAmount.setValue(0);
      this.form.controls.onlineAmount.setValue(party);
    }
  }

  clearZeroOnFocus(controlName: 'partyAmount' | 'commissionAmount', event: FocusEvent): void {
    const ctrl = this.form.controls[controlName];
    const input = event.target as HTMLInputElement;
    if (Number(ctrl.value) === 0) {
      input.value = '';
    }
  }

  restoreZeroOnBlur(controlName: 'partyAmount' | 'commissionAmount', event: FocusEvent): void {
    const ctrl = this.form.controls[controlName];
    const input = event.target as HTMLInputElement;
    if (input.value === '' || input.value === null) {
      ctrl.setValue(0);
      input.value = '0';
      if (controlName === 'partyAmount') {
        this.syncAmountsWithPaymentMode();
      }
    }
  }

  fillRemainingCash(): void {
    const party = Number(this.form.controls.partyAmount.value || 0);
    const online = Number(this.form.controls.onlineAmount.value || 0);
    this.form.controls.cashAmount.setValue(Math.max(Number((party - online).toFixed(2)), 0));
  }

  fillRemainingOnline(): void {
    const party = Number(this.form.controls.partyAmount.value || 0);
    const cash = Number(this.form.controls.cashAmount.value || 0);
    this.form.controls.onlineAmount.setValue(Math.max(Number((party - cash).toFixed(2)), 0));
  }

  onSubmit(): void {
    if (this.data.mode === 'view') {
      this.dialogRef.close();
      return;
    }

    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();

    if (this.data.mode === 'edit' && this.data.entry) {
      this.dialogRef.close({
        action: 'edit',
        id: this.data.entry._id,
        previousEntry: this.data.entry,
        payload: {
          partyAmount: Number(raw.partyAmount),
          commissionAmount: Number(raw.commissionAmount),
          cashAmount: Number(raw.cashAmount),
          onlineAmount: Number(raw.onlineAmount),
          entryDate: raw.entryDate,
          notes: raw.notes.trim(),
        },
      });
    } else {
      this.dialogRef.close({
        action: 'create',
        payload: {
          driverId: this.data.driver._id,
          partyAmount: Number(raw.partyAmount),
          commissionAmount: Number(raw.commissionAmount),
          cashAmount: Number(raw.cashAmount),
          onlineAmount: Number(raw.onlineAmount),
          entryDate: raw.entryDate,
          notes: raw.notes.trim(),
          idempotencyKey: this.idempotencyKey,
        },
      });
    }
  }
}
