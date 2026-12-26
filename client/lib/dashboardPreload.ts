import type { DashboardCardConfig } from "./dashboardCards";

const IMAGE_TIMEOUT_MS = 5000;

/**
 * Preloads one image. Resolves on load, on error (missing file), or on
 * timeout — preloading must never hang the post-login loading screen.
 */
function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    const img = new Image();
    img.onload = done;
    img.onerror = done;
    window.setTimeout(done, IMAGE_TIMEOUT_MS);
    img.src = src;
  });
}

/**
 * Preloads every configured dashboard card photo. Runs during the
 * post-login intro (behind the football loading bar) so the dashboard
 * appears fully loaded instead of streaming photos in front of the user.
 * Only photos listed in the card config are requested, so there are no
 * console 404s for files that do not exist.
 */
export async function preloadDashboardMedia(cards: readonly DashboardCardConfig[]): Promise<void> {
  const jobs: Array<Promise<void>> = [];

  for (const card of cards) {
    for (const src of card.images ?? []) {
      jobs.push(preloadImage(src));
    }
  }

  await Promise.all(jobs);
}
