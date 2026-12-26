export type FacilityCategory = "GYM" | "COURT";

export class PlacesApiError extends Error {
  code: string;
  httpStatus: number;

  constructor(code: string, message: string, httpStatus = 502) {
    super(message);
    this.name = "PlacesApiError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

const PLACES_BASE_URL = "https://places.googleapis.com/v1";

function getGoogleMapsApiKey(): string | null {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  return key ? key : null;
}

export function isGooglePlacesConfigured(): boolean {
  return Boolean(getGoogleMapsApiKey());
}

const PHOTO_NAME_PATTERN =
  /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export function isValidPhotoResourceName(name: string): boolean {
  return PHOTO_NAME_PATTERN.test(name);
}

/**
 * Server-side photo proxy for facility photos stored in the database:
 * fetches the image from Google Places (New) media endpoint using the
 * server-only API key, so the key never reaches the frontend.
 */
export async function fetchPlacePhoto(
  photoName: string,
  maxWidthPx: number
): Promise<{ data: ArrayBuffer; contentType: string }> {
  if (!isValidPhotoResourceName(photoName)) {
    throw new PlacesApiError(
      "INVALID_PHOTO_NAME",
      "The supplied photo reference is invalid.",
      400
    );
  }

  const apiKey = getGoogleMapsApiKey();

  if (!apiKey) {
    throw new PlacesApiError(
      "NOT_CONFIGURED",
      "Google Places API key is not configured on the server.",
      503
    );
  }

  const width = Math.min(Math.max(Math.round(maxWidthPx), 100), 1600);
  const segments = photoName.split("/").map(encodeURIComponent);
  const url = `${PLACES_BASE_URL}/${segments.join("/")}/media?maxWidthPx=${width}`;

  let response: Response;

  try {
    response = await fetch(url, {
      headers: { "X-Goog-Api-Key": apiKey },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
  } catch {
    throw new PlacesApiError(
      "GOOGLE_UNAVAILABLE",
      "Unable to load the facility photo right now.",
      502
    );
  }

  if (!response.ok) {
    throw new PlacesApiError(
      "PHOTO_UNAVAILABLE",
      "Facility photo is unavailable.",
      response.status === 404 ? 404 : 502
    );
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";

  if (!contentType.startsWith("image/")) {
    throw new PlacesApiError(
      "PHOTO_UNAVAILABLE",
      "Facility photo is unavailable.",
      502
    );
  }

  return {
    data: await response.arrayBuffer(),
    contentType,
  };
}
