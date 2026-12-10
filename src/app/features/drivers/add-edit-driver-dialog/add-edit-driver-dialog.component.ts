import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DriverService } from '../../../core/services/driver.service';
import { Driver } from '../../../core/models/driver.model';

export interface AddEditDriverDialogData {
  driver?: Driver;
}

@Component({
  selector: 'app-add-edit-driver-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './add-edit-driver-dialog.component.html',
  styleUrl: './add-edit-driver-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditDriverDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly driverService = inject(DriverService);
  private readonly dialogRef = inject(MatDialogRef<AddEditDriverDialogComponent>);
  private readonly snackBar = inject(MatSnackBar);
  readonly data = inject<AddEditDriverDialogData | null>(MAT_DIALOG_DATA, { optional: true });

  readonly isEdit = Boolean(this.data?.driver);
  readonly submitting = signal(false);
  readonly errorMessage = signal('');
  readonly nextSerialPreview = signal<number | null>(null);
  readonly serialLoading = signal(false);

  ngOnInit(): void {
    if (!this.isEdit) {
      this.serialLoading.set(true);
      this.driverService.getNextSerialPreview().subscribe({
        next: (res) => {
          this.nextSerialPreview.set(res.data?.nextSerialNumber ?? null);
          this.serialLoading.set(false);
        },
        error: () => {
          this.serialLoading.set(false);
        },
      });
    }
  }

  // Stable idempotency key per modal submission lifecycle
  private readonly idempotencyKey =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  readonly form = this.fb.nonNullable.group({
    name: [
      this.data?.driver?.name || '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    ],
    mobile: [
      this.data?.driver?.mobile || '',
      [Validators.required, Validators.pattern(/^\d{10}$/)],
    ],
    carNumber: [this.data?.driver?.carNumber || '', [Validators.maxLength(25)]],
  });

  onCarNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const upper = input.value.toUpperCase();
    if (upper !== input.value) {
      input.value = upper;
    }
    this.form.controls.carNumber.setValue(upper, { emitEvent: false });
  }

  onSubmit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set('');

    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name.trim(),
      mobile: raw.mobile.trim(),
      carNumber: raw.carNumber.trim().toUpperCase(),
    };

    if (this.isEdit && this.data?.driver) {
      this.dialogRef.close({
        action: 'edit',
        id: this.data.driver._id,
        payload,
      });
    } else {
      this.dialogRef.close({
        action: 'create',
        payload: { ...payload, idempotencyKey: this.idempotencyKey },
        previewSerial: this.nextSerialPreview(),
      });
    }
  }
}
