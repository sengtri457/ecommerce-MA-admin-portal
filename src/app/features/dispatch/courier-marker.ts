import { CourierTelemetry } from '../../models/courier';

export interface MarkerElementOptions {
  onClick?: (courierId: string) => void;
}

/**
 * Pure DOM factory creating high-performance directional courier pins for Mapbox GL.
 * Uses CSS transforms and SVG for smooth, hardware-accelerated movement and rotation.
 */
export function createCourierMarkerElement(
  courier: CourierTelemetry,
  options?: MarkerElementOptions
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'group relative flex flex-col items-center cursor-pointer select-none';
  container.setAttribute('data-courier-id', courier.courierId);
  container.setAttribute('role', 'button');
  container.setAttribute('aria-label', `Courier ${courier.courierId} (${courier.vehicleType})`);

  // Directional Pointer Arrow (SVG)
  const arrow = document.createElement('div');
  arrow.className = 'w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[8px] border-b-neutral-900 -mb-1 z-10';

  // Circular Badge with Vehicle Icon
  const badge = document.createElement('div');
  badge.className =
    'relative w-10 h-10 rounded-full bg-neutral-900 border-2 border-white shadow-lg flex items-center justify-center text-white transition-transform group-hover:scale-110';

  const iconSpan = document.createElement('span');
  iconSpan.className = 'text-base leading-none';
  iconSpan.textContent = courier.vehicleType === 'SCOOTER' ? '🛵' : '🚐';
  badge.appendChild(iconSpan);

  // Status Indicator Dot (Green for moving, Orange for idling)
  const dot = document.createElement('span');
  dot.className = `absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border border-white ${
    courier.speedKmh > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
  }`;
  badge.appendChild(dot);

  // Label Tooltip / Speed Pill
  const pill = document.createElement('div');
  pill.className =
    'mt-1 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-xs text-[10px] font-mono text-white tracking-tight shadow-xs whitespace-nowrap opacity-90 group-hover:opacity-100';
  pill.textContent = `${courier.speedKmh} km/h`;

  container.appendChild(arrow);
  container.appendChild(badge);
  container.appendChild(pill);

  if (options?.onClick) {
    container.addEventListener('click', (e) => {
      e.stopPropagation();
      options.onClick!(courier.courierId);
    });
  }

  return container;
}
