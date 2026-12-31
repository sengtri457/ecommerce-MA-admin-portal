export const BANNER_IMAGE_URL_REGEX = /^https?:\/\/.+/;

export type BannerScheduleState = 'ACTIVE' | 'INACTIVE' | 'SCHEDULED' | 'EXPIRED';

/**
 * Normalized frontend model mirroring Spring Boot `BannerResponse`.
 */
export interface AdminBanner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  linkType: string | null;
  linkTarget: string | null;
  displayOrder: number;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
}

/**
 * Raw DTO shape from Spring Boot `BannerResponse` (handles Jackson serializing
 * Lombok `boolean isActive` as either `active` or `isActive`).
 */
export interface RawBannerDto {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl: string;
  linkType?: string | null;
  linkTarget?: string | null;
  displayOrder?: number | null;
  isActive?: boolean;
  active?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
}

/**
 * Mirrors Spring Boot `BannerRequest` accepted by `POST` and `PUT /api/v1/admin/banners`.
 */
export interface BannerRequest {
  title: string;
  subtitle?: string | null;
  imageUrl: string;
  linkType?: string | null;
  linkTarget?: string | null;
  displayOrder?: number;
  isActive?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
}

/**
 * Mirrors Spring Boot `BannerReorderRequest` accepted by `PATCH /api/v1/admin/banners/reorder`.
 */
export interface BannerReorderRequest {
  orderedIds: string[];
}

export function normalizeBanner(raw: RawBannerDto): AdminBanner {
  return {
    id: raw.id,
    title: raw.title,
    subtitle: raw.subtitle ?? null,
    imageUrl: raw.imageUrl,
    linkType: raw.linkType ?? null,
    linkTarget: raw.linkTarget ?? null,
    displayOrder: typeof raw.displayOrder === 'number' ? raw.displayOrder : 0,
    isActive: Boolean(raw.isActive ?? raw.active ?? false),
    startsAt: raw.startsAt ?? null,
    expiresAt: raw.expiresAt ?? null,
  };
}

export function getBannerScheduleState(
  banner: Pick<AdminBanner, 'isActive' | 'startsAt' | 'expiresAt'>,
  nowMs: number = Date.now(),
): BannerScheduleState {
  if (!banner.isActive) {
    return 'INACTIVE';
  }
  if (banner.startsAt && Date.parse(banner.startsAt) > nowMs) {
    return 'SCHEDULED';
  }
  if (banner.expiresAt && Date.parse(banner.expiresAt) <= nowMs) {
    return 'EXPIRED';
  }
  return 'ACTIVE';
}
