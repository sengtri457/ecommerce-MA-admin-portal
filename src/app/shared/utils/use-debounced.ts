import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';

/**
 * Creates a debounced version of an Angular Signal.
 *
 * @param source The input signal to debounce.
 * @param timeMs Debounce duration in milliseconds (default: 300ms).
 * @returns A new readonly Signal that emits the value after the specified quiet period.
 */
export function toDebouncedSignal<T>(source: Signal<T>, timeMs = 300): Signal<T> {
  const source$ = toObservable(source);
  return toSignal(source$.pipe(debounceTime(timeMs)), {
    initialValue: source(),
  });
}
