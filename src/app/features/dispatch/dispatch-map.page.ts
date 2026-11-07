import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-dispatch-map-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Live Dispatch & Telemetry</h1>
          <p class="text-sm text-neutral-500 mt-1">Real-time courier tracking via Supabase Realtime & Mapbox GL</p>
        </div>
      </div>

      <div class="h-[calc(100vh-12rem)] bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-center text-neutral-400">
        <p class="text-sm">Mapbox GL JS and Fleet Realtime service will be loaded here in Phase 4.</p>
      </div>
    </div>
  `,
})
export class DispatchMapPage {}
