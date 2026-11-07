import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { VariantStockMatrixComponent } from './variant-stock-matrix.component';
import { ProductVariant } from '../../models/product';

describe('VariantStockMatrixComponent', () => {
  let fixture: ComponentFixture<VariantStockMatrixComponent>;
  let component: VariantStockMatrixComponent;

  const mockVariants: ProductVariant[] = [
    {
      id: 'var-1',
      productId: 'prod-1',
      colorName: 'Pure White',
      colorHex: '#FFFFFF',
      size: 'S',
      sku: 'TEE-WHT-S',
      stockQuantity: 10, // In stock
    },
    {
      id: 'var-2',
      productId: 'prod-1',
      colorName: 'Jet Black',
      colorHex: '#121212',
      size: 'M',
      sku: 'TEE-BLK-M',
      stockQuantity: 3, // Low stock
    },
    {
      id: 'var-3',
      productId: 'prod-1',
      colorName: 'Navy',
      colorHex: '#000080',
      size: 'L',
      sku: 'TEE-NAV-L',
      stockQuantity: 0, // Out of stock
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VariantStockMatrixComponent],
    });

    fixture = TestBed.createComponent(VariantStockMatrixComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('variants', mockVariants);
    fixture.detectChanges();
  });

  it('renders variant rows with color swatches, sizes, and SKUs', () => {
    const el = fixture.nativeElement;
    const rows = el.querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);

    const firstColor = el.querySelector('td span');
    expect(firstColor.getAttribute('aria-label')).toBe('Pure White');
    expect(firstColor.style.backgroundColor).toBe('rgb(255, 255, 255)');
  });

  it('displays accurate status badges based on server stock levels', () => {
    const el = fixture.nativeElement;
    const badges = el.querySelectorAll('tbody tr td:last-child');

    expect(badges[0].textContent).toContain('In Stock');
    expect(badges[1].textContent).toContain('Low Stock (3)');
    expect(badges[2].textContent).toContain('Out of Stock');
  });

  it('clamps negative input values to 0 and emits stockChange', () => {
    const spy = vi.spyOn(component.stockChange, 'emit');
    const inputs = fixture.nativeElement.querySelectorAll('input[type="number"]');
    const firstInput = inputs[0] as HTMLInputElement;

    firstInput.value = '-5';
    firstInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(firstInput.value).toBe('0');
    expect(spy).toHaveBeenCalledWith({ variantId: 'var-1', newStock: 0 });
  });

  it('clamps non-numeric input values to 0 and emits stockChange', () => {
    const spy = vi.spyOn(component.stockChange, 'emit');
    const inputs = fixture.nativeElement.querySelectorAll('input[type="number"]');
    const firstInput = inputs[0] as HTMLInputElement;

    firstInput.value = 'invalid';
    firstInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(firstInput.value).toBe('0');
    expect(spy).toHaveBeenCalledWith({ variantId: 'var-1', newStock: 0 });
  });

  it('emits stockChange on valid integer changes', () => {
    const spy = vi.spyOn(component.stockChange, 'emit');
    const inputs = fixture.nativeElement.querySelectorAll('input[type="number"]');
    const firstInput = inputs[0] as HTMLInputElement;

    firstInput.value = '25';
    firstInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(spy).toHaveBeenCalledWith({ variantId: 'var-1', newStock: 25 });
  });

  it('reverts input value and displays error message when revertStock is called', () => {
    component.revertStock('var-1', 10, 'Failed to update stock');
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector('.bg-red-50');
    expect(banner.textContent).toContain('Failed to update stock');

    const inputs = fixture.nativeElement.querySelectorAll('input[type="number"]');
    expect((inputs[0] as HTMLInputElement).value).toBe('10');
  });
});
