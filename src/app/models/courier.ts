export type VehicleType = 'SCOOTER' | 'VAN';

export interface CourierTelemetry {
  courierId: string;
  latitude: number;
  longitude: number;
  bearing: number; // degrees 0..359
  speedKmh: number;
  batteryPercent: number;
  vehicleType: VehicleType;
  orderId?: string;
  updatedAt: string; // ISO 8601
}

export interface Courier {
  id: string;
  name: string;
  phone: string;
  vehicleType: VehicleType;
  plateNumber: string;
  activeShift: boolean;
  batteryPercent: number;
  currentLatitude: number;
  currentLongitude: number;
}

export interface CourierSuggestion extends Courier {
  distanceKm: number;
  estimatedArrivalMinutes: number;
}
