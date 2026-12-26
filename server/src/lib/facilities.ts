import { pool } from "./db.js";
import { ensureFacilitiesTable } from "./schema.js";
import { haversineDistanceKm, type Coordinates } from "./haversine.js";
import type { FacilityCategory } from "./places.js";

export type FacilitySource = "USER_DATA";

export interface FacilitySummary {
  id: string;
  name: string;
  category: FacilityCategory;
  categoryLabel: string;
  sportTypes: string[];
  address: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number;
  rating: number | null;
  userRatingCount: number | null;
  openNow: boolean | null;
  photoUrl: string | null;
  mapEmbedUrl: string | null;
  source: FacilitySource;
  businessStatus: string | null;
  primaryType: string | null;
  primaryTypeLabel: string | null;
}

export interface FacilityReview {
  id: string;
  authorName: string | null;
  rating: number | null;
  text: string;
  relativeTime: string | null;
}

export interface FacilityDetails extends FacilitySummary {
  description: string | null;
  services: string[];
  activities: string[];
  openingHours: string[];
  phone: string | null;
  website: string | null;
  reviews: FacilityReview[];
  photos: string[];
}

export interface DiscoveryMeta {
  category: FacilityCategory;
  totalResults: number;
  googleStatus: "OK" | "NOT_CONFIGURED" | "ERROR";
  googleCount: number;
  fallbackCount: number;
  fallbackUsed: boolean;
  notice: string | null;
  attribution: string;
}

export interface DiscoveryResult {
  facilities: FacilitySummary[];
  meta: DiscoveryMeta;
}

export interface FacilityRow {
  id: string;
  name: string;
  category: FacilityCategory;
  address: string | null;
  latitude: number | string;
  longitude: number | string;
  sport_types: string[] | null;
  description: string | null;
  amenities: string[] | null;
  activities: string[] | null;
  rating: number | string | null;
  review_count: number | string | null;
  open_now: boolean | null;
  opening_hours: string[] | null;
  phone: string | null;
  website: string | null;
  photo_url: string | null;
  reviews: unknown;
  map_embed_url: string | null;
}

function nullableNumber(value: number | string | null): number | null {
  if (value === null) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function stringArray(value: string[] | null): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

function trustedGoogleMapEmbedUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "www.google.com" || url.pathname !== "/maps/embed") {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function mapFacilityRow(row: FacilityRow, userLocation: Coordinates): FacilityDetails | null {
  const latitude = nullableNumber(row.latitude);
  const longitude = nullableNumber(row.longitude);
  if (latitude === null || longitude === null) return null;

  const distanceKm = haversineDistanceKm(userLocation, { latitude, longitude });
  if (distanceKm === null) return null;

  const sportTypes = stringArray(row.sport_types);
  const categoryLabel = row.category === "GYM"
    ? "Gym"
    : sportTypes.length ? sportTypes.join(" · ") : "Sports Facility";

  return {
    id: row.id,
    name: row.name,
    category: row.category,
    categoryLabel,
    sportTypes,
    address: row.address,
    latitude,
    longitude,
    distanceKm,
    rating: nullableNumber(row.rating),
    userRatingCount: nullableNumber(row.review_count),
    openNow: row.open_now,
    photoUrl: row.photo_url,
    mapEmbedUrl: trustedGoogleMapEmbedUrl(row.map_embed_url),
    source: "USER_DATA",
    businessStatus: null,
    primaryType: null,
    primaryTypeLabel: null,
    description: row.description,
    services: stringArray(row.amenities),
    activities: stringArray(row.activities).length ? stringArray(row.activities) : sportTypes,
    openingHours: stringArray(row.opening_hours),
    phone: row.phone,
    website: row.website,
    reviews: Array.isArray(row.reviews) ? row.reviews as FacilityReview[] : [],
    photos: row.photo_url ? [row.photo_url] : [],
  };
}

/**
 * Facilities farther than this are not "nearby" matches and are never shown,
 * even when they are the closest rows in the database. Without this limit a
 * fixed-city dataset (e.g. one city's imported facilities) would be
 * presented as local results to users hundreds of kilometres away.
 */
export const MAX_NEARBY_DISTANCE_KM = 50;

export function rankFacilityRows(
  rows: FacilityRow[],
  userLocation: Coordinates
): FacilityDetails[] {
  return rows
    .map((row) => mapFacilityRow(row, userLocation))
    .filter(
      (facility): facility is FacilityDetails =>
        facility !== null && facility.distanceKm <= MAX_NEARBY_DISTANCE_KM
    )
    .sort((a, b) => a.distanceKm - b.distanceKm || a.name.localeCompare(b.name))
    .slice(0, 10);
}

export async function discoverFacilities({
  category,
  userLocation,
}: {
  category: FacilityCategory;
  userLocation: Coordinates;
}): Promise<DiscoveryResult> {
  await ensureFacilitiesTable();
  const result = await pool.query<FacilityRow>(
    `SELECT id, name, category, address, latitude, longitude, sport_types,
            description, amenities, activities, rating, review_count, open_now,
            opening_hours, phone, website, photo_url, reviews, map_embed_url
     FROM public.facilities
     WHERE category = $1 AND is_active = TRUE`,
    [category]
  );

  const facilities = rankFacilityRows(result.rows, userLocation)
    .map(({ services: _services, activities: _activities,
      openingHours: _openingHours, phone: _phone, website: _website,
      reviews: _reviews, photos: _photos, ...summary }) => summary);

  return {
    facilities,
    meta: {
      category,
      totalResults: facilities.length,
      googleStatus: "NOT_CONFIGURED",
      googleCount: 0,
      fallbackCount: 0,
      fallbackUsed: false,
      notice: null,
      attribution: "Facility information from Let's Play.",
    },
  };
}

export async function getFacilityDetails({
  id,
  category,
  userLocation,
}: {
  id: string;
  source: FacilitySource;
  category: FacilityCategory;
  userLocation: Coordinates;
}): Promise<FacilityDetails | null> {
  await ensureFacilitiesTable();
  const result = await pool.query<FacilityRow>(
    `SELECT id, name, category, address, latitude, longitude, sport_types,
            description, amenities, activities, rating, review_count, open_now,
            opening_hours, phone, website, photo_url, reviews, map_embed_url
     FROM public.facilities
     WHERE id = $1 AND category = $2 AND is_active = TRUE
     LIMIT 1`,
    [id, category]
  );
  return result.rows[0] ? mapFacilityRow(result.rows[0], userLocation) : null;
}
