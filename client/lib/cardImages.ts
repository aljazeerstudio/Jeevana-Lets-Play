import type { FacilitySummary } from "./facilities";

/**
 * Local card photography served straight from the frontend `public/`
 * folders — nothing here is stored in (or fetched from) the database.
 *
 * Courts (`public/Book-court-images/`), matched by sport:
 * - football-image.jpg          → the football court
 * - cricket-image1/2.jpg         → cricket facilities
 * - badminton-image1..4.jpg      → badminton facilities (rotated)
 * - ground-image1..4.jpg         → generic grounds / other sports (rotated)
 *
 * Gyms (`public/Book-gym-images/`, gym-image1..10.jpg): every card gets a
 * 3-photo carousel window that repeats across cards, starting on a
 * different photo per card position.
 */

const BADMINTON_IMAGES = [1, 2, 3, 4].map((n) => `/Book-court-images/badminton-image${n}.jpg`);
const CRICKET_IMAGES = [1, 2].map((n) => `/Book-court-images/cricket-image${n}.jpg`);
const FOOTBALL_IMAGE = "/Book-court-images/football-image.jpg";
const GROUND_IMAGES = [1, 2, 3, 4].map((n) => `/Book-court-images/ground-image${n}.jpg`);

const GYM_IMAGES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `/Book-gym-images/gym-image${n}.jpg`);

function rotate<T>(items: readonly T[], index: number): T {
  const normalized = ((index % items.length) + items.length) % items.length;
  return items[normalized]!;
}

/**
 * The single photo for a court card, chosen from the facility's own sport
 * information (sportTypes first, then its category label):
 * football → the football photo, cricket → a cricket photo, badminton →
 * a badminton photo, anything else (generic grounds, stadiums, other
 * sports) → a ground photo. `cardIndex` is the facility's position in the
 * full sorted results list, so repeated sports rotate through their photos
 * and a card keeps the same photo across pagination.
 */
export function getCourtCardImage(
  facility: Pick<FacilitySummary, "sportTypes" | "categoryLabel">,
  cardIndex: number
): string {
  const haystack = [...facility.sportTypes, facility.categoryLabel].join(" ").toLowerCase();

  if (haystack.includes("football") || haystack.includes("soccer")) return FOOTBALL_IMAGE;
  if (haystack.includes("cricket")) return rotate(CRICKET_IMAGES, cardIndex);
  if (haystack.includes("badminton")) return rotate(BADMINTON_IMAGES, cardIndex);
  return rotate(GROUND_IMAGES, cardIndex);
}

/** The 3-photo carousel window for a gym card, starting offset by card position. */
export function getGymCardImages(cardIndex: number, count = 3): string[] {
  const start = ((cardIndex % GYM_IMAGES.length) + GYM_IMAGES.length) % GYM_IMAGES.length;
  return Array.from({ length: count }, (_, offset) => GYM_IMAGES[(start + offset) % GYM_IMAGES.length]!);
}
