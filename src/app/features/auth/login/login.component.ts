import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { BranchService } from '../../../core/services/branch.service';
import { Branch } from '../../../core/models/branch.model';
import { UserRole } from '../../../core/models/auth.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly branchService = inject(BranchService);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  readonly branches = signal<Branch[]>([]);
  readonly loadingBranches = signal(false);
  readonly submitting = signal(false);
  readonly hidePassword = signal(true);
  readonly errorMessage = signal<string>('');

  readonly loginForm = this.fb.nonNullable.group({
    role: ['OWNER' as UserRole, [Validators.required]],
    mobile: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    password: ['', [Validators.required]],
    branchId: ['', [Validators.required]],
    staffName: [''],
    staffMobile: [''],
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
      return;
    }

    this.applyRoleValidation('OWNER');
    this.loginForm.controls.role.valueChanges.subscribe((role) => {
      this.applyRoleValidation(role);
    });

    this.loadBranches();
  }

  private applyRoleValidation(role: UserRole): void {
    const staffNameCtrl = this.loginForm.controls.staffName;
    const staffMobileCtrl = this.loginForm.controls.staffMobile;

    if (role === 'STAFF') {
      staffNameCtrl.setValidators([
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(80),
      ]);
      staffMobileCtrl.setValidators([Validators.required, Validators.pattern(/^\d{10}$/)]);
    } else {
      staffNameCtrl.clearValidators();
      staffNameCtrl.setValue('');
      staffMobileCtrl.clearValidators();
      staffMobileCtrl.setValue('');
    }
    staffNameCtrl.updateValueAndValidity();
    staffMobileCtrl.updateValueAndValidity();
  }

  loadBranches(): void {
    this.loadingBranches.set(true);
    this.branchService.getBranches().subscribe({
      next: (res) => {
        const list = res.data || [];
        this.branches.set(list);
        if (list.length > 0 && !this.loginForm.controls.branchId.value) {
          const sikar = list.find((b) => b.name.toLowerCase() === 'sikar');
          this.loginForm.controls.branchId.setValue((sikar || list[0])._id);
        }
        this.loadingBranches.set(false);
      },
      error: (err) => {
        this.loadingBranches.set(false);
        this.errorMessage.set(
          err?.error?.message || 'Unable to load branches. Ensure backend server is running.'
        );
      },
    });
  }

  selectPresetRole(role: UserRole): void {
    this.loginForm.controls.role.setValue(role);
    this.errorMessage.set('');
  }

  fillRegisteredMobile(): void {
    const role = this.loginForm.controls.role.value;
    this.loginForm.controls.mobile.setValue(role === 'OWNER' ? '7740938053' : '7740938054');
  }

  onLogin(): void {
    if (this.loginForm.invalid || this.submitting()) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set('');
    const { role, mobile, password, branchId, staffName, staffMobile } =
      this.loginForm.getRawValue();

    this.authService
      .login({
        role,
        mobile: mobile.trim(),
        password,
        branchId,
        ...(role === 'STAFF'
          ? { staffName: staffName.trim(), staffMobile: staffMobile.trim() }
          : {}),
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.snackBar.open(
            `Welcome to ${res.data.user.branchName} Branch (${res.data.user.role})`,
            'OK',
            { duration: 3000, panelClass: ['pos-snackbar-success'] }
          );
          this.router.navigate(['/dashboard']);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMessage.set(err?.error?.message || 'Login failed. Check credentials.');
        },
      });
  }
}
