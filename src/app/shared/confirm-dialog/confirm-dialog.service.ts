import { Injectable, Injector, inject } from '@angular/core';
import { Overlay, OverlayConfig } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { CONFIRM_DIALOG_DATA, ConfirmDialogData } from './confirm-dialog.config';
import { ConfirmDialogComponent } from './confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);

  /**
   * Opens an accessible confirmation dialog and returns a Promise resolving to true (confirmed) or false (cancelled).
   */
  open(data: ConfirmDialogData): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const positionStrategy = this.overlay
        .position()
        .global()
        .centerHorizontally()
        .centerVertically();

      const overlayConfig = new OverlayConfig({
        positionStrategy,
        hasBackdrop: true,
        backdropClass: 'cdk-overlay-dark-backdrop',
        scrollStrategy: this.overlay.scrollStrategies.block(),
      });

      const overlayRef = this.overlay.create(overlayConfig);

      const customInjector = Injector.create({
        parent: this.injector,
        providers: [{ provide: CONFIRM_DIALOG_DATA, useValue: data }],
      });

      const portal = new ComponentPortal(ConfirmDialogComponent, null, customInjector);
      const componentRef = overlayRef.attach(portal);

      const close = (result: boolean) => {
        resolve(result);
        overlayRef.dispose();
      };

      componentRef.instance.result.subscribe((res) => {
        close(res);
      });

      overlayRef.backdropClick().subscribe(() => {
        close(false);
      });
    });
  }
}
