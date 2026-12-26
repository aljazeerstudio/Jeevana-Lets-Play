import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { EARTH_RADIUS_KM, haversineDistanceKm } from "./haversine.js";
import { rankFacilityRows, type FacilityRow } from "./facilities.js";

const origin = { latitude: 12.9716, longitude: 77.5946 };

function row(id: string, latitude: number, longitude: number): FacilityRow {
  return {
    id,
    name: id,
    category: "GYM",
    address: null,
    latitude,
    longitude,
    sport_types: [],
    description: null,
    amenities: [],
    activities: [],
    rating: null,
    review_count: null,
    open_now: null,
    opening_hours: [],
    phone: null,
    website: null,
    photo_url: null,
    reviews: [],
    map_embed_url: null,
  };
}

describe("database facility discovery", () => {
  test("uses the Haversine radius and sorts records by distance", () => {
    assert.equal(EARTH_RADIUS_KM, 6371.0088);
    const ranked = rankFacilityRows(
      [row("far", 13.02, 77.5946), row("near", 12.972, 77.5946)],
      origin
    );
    assert.deepEqual(ranked.map((facility) => facility.id), ["near", "far"]);
    assert.ok(ranked[0]!.distanceKm < ranked[1]!.distanceKm);
    assert.equal(ranked[0]!.source, "USER_DATA");
  });

  test("ignores invalid coordinates and caps results at ten", () => {
    const rows = [
      row("invalid", 91, 77),
      ...Array.from({ length: 12 }, (_, index) =>
        row(`gym-${index}`, 12.9716 + index * 0.001, 77.5946)
      ),
    ];
    const ranked = rankFacilityRows(rows, origin);
    assert.equal(ranked.length, 10);
    assert.ok(ranked.every((facility) => facility.id !== "invalid"));
  });

  test("excludes facilities beyond the nearby radius (no fixed-city leakage)", () => {
    // Tirupati is ~190 km from the Bengaluru origin: it must not be shown
    // as a "nearby" result there, while a local row still is.
    const ranked = rankFacilityRows(
      [row("tirupati", 13.6288, 79.4192), row("local", 12.98, 77.5946)],
      origin
    );
    assert.deepEqual(ranked.map((facility) => facility.id), ["local"]);
  });

  test("Haversine returns null for missing or invalid coordinates", () => {
    assert.equal(haversineDistanceKm(origin, { latitude: 91, longitude: 0 }), null);
    assert.equal(haversineDistanceKm(null, origin), null);
  });
});
