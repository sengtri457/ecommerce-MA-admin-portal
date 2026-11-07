import { InjectionToken } from '@angular/core';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

export const CONFIRM_DIALOG_DATA = new InjectionToken<ConfirmDialogData>('CONFIRM_DIALOG_DATA');
