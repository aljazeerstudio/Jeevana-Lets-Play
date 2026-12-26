export const EARTH_RADIUS_KM = 6371.0088;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function isValidCoordinates(
  latitude: unknown,
  longitude: unknown
): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function parseCoordinates(
  latitudeValue: unknown,
  longitudeValue: unknown
): Coordinates | null {
  if (
    (typeof latitudeValue !== "number" && typeof latitudeValue !== "string") ||
    (typeof longitudeValue !== "number" && typeof longitudeValue !== "string")
  ) {
    return null;
  }

  const latitudeText =
    typeof latitudeValue === "string" ? latitudeValue.trim() : null;
  const longitudeText =
    typeof longitudeValue === "string" ? longitudeValue.trim() : null;

  if (latitudeText === "" || longitudeText === "") {
    return null;
  }

  const latitude =
    typeof latitudeValue === "number"
      ? latitudeValue
      : Number(latitudeText);
  const longitude =
    typeof longitudeValue === "number"
      ? longitudeValue
      : Number(longitudeText);

  if (!isValidCoordinates(latitude, longitude)) {
    return null;
  }

  return { latitude, longitude };
}

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Straight-line great-circle distance in kilometres using the Haversine formula.
 * Returns null when either coordinate is missing or invalid.
 */
export function haversineDistanceKm(
  from: Partial<Coordinates> | null | undefined,
  to: Partial<Coordinates> | null | undefined
): number | null {
  if (!from || !to) {
    return null;
  }

  if (!isValidCoordinates(from.latitude, from.longitude)) {
    return null;
  }

  if (!isValidCoordinates(to.latitude, to.longitude)) {
    return null;
  }

  const latitude1 = from.latitude as number;
  const longitude1 = from.longitude as number;
  const latitude2 = to.latitude as number;
  const longitude2 = to.longitude as number;

  const deltaLatitude = toRadians(latitude2 - latitude1);
  const deltaLongitude = toRadians(longitude2 - longitude1);
  const latitude1Rad = toRadians(latitude1);
  const latitude2Rad = toRadians(latitude2);

  const sinLat = Math.sin(deltaLatitude / 2);
  const sinLng = Math.sin(deltaLongitude / 2);

  const a =
    sinLat * sinLat +
    Math.cos(latitude1Rad) * Math.cos(latitude2Rad) * sinLng * sinLng;
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));

  return EARTH_RADIUS_KM * c;
}
