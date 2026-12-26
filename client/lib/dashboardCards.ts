export type DashboardCardId = "court" | "gym" | "trainer" | "player";

export interface DashboardCardConfig {
  id: DashboardCardId;
  category: string;
  title: string;
  description: string;
  accent: string;
  href?: string;
  /**
   * Card photos, in order. The first photo shows by default; hovering or
   * focusing the card slowly cycles through the rest. Set paths ONLY for
   * files that actually exist under `client/public/` — the intro screen
   * preloads configured media, and requesting a missing file produces
   * console 404 errors. When unset the card keeps its gradient background.
   */
  images?: string[];
}
export const DASHBOARD_CARDS: DashboardCardConfig[] = [
  {
    id: "court",
    category: "Courts",
    title: "Book Court",
    description: "Sport, competition and activity.",
    accent: "#A99AFF",
    href: "/book/court",
    images: [1, 2, 3, 4, 5].map((n) => `/dashboard-images/court-images/court${n}.jpg`),
  },
  {
    id: "gym",
    category: "Gym",
    title: "Book Gym",
    description: "Strength, health and energy.",
    accent: "#B6E879",
    href: "/book/gym",
    images: [1, 2, 3, 4, 5].map((n) => `/dashboard-images/gym-images/gym${n}.jpg`),
  },
  {
    id: "trainer",
    category: "Trainer",
    title: "Book Trainer",
    description: "Expertise, guidance and trust.",
    accent: "#E6B56B",
    href: "/book/trainer",
    images: [1, 2, 3, 4, 5].map((n) => `/dashboard-images/trainer-images/trainer${n}.jpg`),
  },
  {
    id: "player",
    category: "Players",
    title: "Find Player",
    description: "Connection, community and teamwork.",
    accent: "#5EDBEA",
    href: "/find-player",
    images: [1, 2, 3, 4, 5].map((n) => `/dashboard-images/player-images/player${n}.jpg`),
  },
];
