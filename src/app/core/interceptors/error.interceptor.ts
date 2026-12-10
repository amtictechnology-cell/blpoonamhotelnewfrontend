import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const snackBar = inject(MatSnackBar);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const serverMessage =
        (error.error && typeof error.error === 'object' && error.error.message) ||
        error.message ||
        'An unexpected network error occurred.';

      if (error.status === 401 && !req.url.includes('/auth/login')) {
        snackBar.open(serverMessage, 'Close', {
          duration: 4000,
          panelClass: ['pos-snackbar-error'],
        });
        authService.forceLogout();
      } else if (error.status === 0) {
        snackBar.open('Cannot connect to BL Poonam Hotel backend server (port 5000).', 'Close', {
          duration: 5000,
          panelClass: ['pos-snackbar-error'],
        });
      }

      return throwError(() => error);
    })
  );
};
