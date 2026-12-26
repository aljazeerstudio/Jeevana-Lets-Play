import { getFirebaseAuth } from "./firebase";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function resolveProfileImageUrl(path: string): string {
  // Absolute URLs (e.g. Google profile photos), inline data/blob URLs
  // (uploaded profile photos are stored as data: URLs in the DB), and
  // Next.js public-folder assets are served as-is; other relative paths
  // belong to the API server.
  if (
    /^https?:\/\//i.test(path) ||
    /^(data|blob):/i.test(path) ||
    path.startsWith("/player-images/") ||
    path.startsWith("/trainer-images/")
  ) {
    return path;
  }

  return resolveApiUrl(path);
}

/** Fired on the profile page after a successful save so mounted navbars refresh instantly. */
export const PROFILE_UPDATED_EVENT = "letsplay:profile-updated";

export function notifyProfileUpdated(detail: { profilePicture?: string | null }): void {
  window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail }));
}

/* --------------------- per-login session boundary --------------------- */
/**
 * Browser Back/Forward must stay inside ONE login: pages from the current
 * login restore normally, but once the user goes back to the login page (or
 * a new login happens), pages created by any earlier login must not be
 * re-entered. Each successful sign-in stamps a fresh random "epoch" in
 * sessionStorage (per tab); protected pages capture it on mount and, on a
 * bfcache restore (pageshow), only proceed if it still matches.
 */
const AUTH_SESSION_EPOCH_KEY = "letsplay:auth-epoch";
const AUTH_SESSION_UID_KEY = "letsplay:auth-uid";

export interface AuthSessionMarker {
  epoch: string;
  uid: string;
}

export function getAuthSessionMarker(): AuthSessionMarker | null {
  try {
    const epoch = window.sessionStorage.getItem(AUTH_SESSION_EPOCH_KEY);
    const uid = window.sessionStorage.getItem(AUTH_SESSION_UID_KEY);
    return epoch && uid ? { epoch, uid } : null;
  } catch {
    return null;
  }
}

/** Starts a new login segment. Returns the new epoch. */
export function markNewLoginSession(uid: string): string {
  const epoch =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    window.sessionStorage.setItem(AUTH_SESSION_EPOCH_KEY, epoch);
    window.sessionStorage.setItem(AUTH_SESSION_UID_KEY, uid);
  } catch {
    // Storage unavailable (private mode): fall back to no boundary marker.
  }
  return epoch;
}

/**
 * For an authenticated user arriving without a marker (e.g. a session
 * restored after a browser restart): adopt the current session as the
 * active segment. An existing marker for a different user is rotated, so
 * pages from that other account can never pass the restore check.
 */
export function adoptAuthSessionIfMissing(uid: string): AuthSessionMarker | null {
  const existing = getAuthSessionMarker();
  if (existing && existing.uid === uid) return existing;
  const epoch = markNewLoginSession(uid);
  return { epoch, uid };
}

export function clearAuthSessionMarker(): void {
  try {
    window.sessionStorage.removeItem(AUTH_SESSION_EPOCH_KEY);
    window.sessionStorage.removeItem(AUTH_SESSION_UID_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

/**
 * Truncates Chrome's forward-history stack at the current entry.
 * Called when the login page is reached via Back: after this, the Forward
 * button is disabled and there is no cached app page left to restore —
 * so no flash of the previous session, and no re-entry without logging in.
 */
export function truncateForwardHistory(): void {
  try {
    window.history.pushState(null, "", window.location.href);
  } catch {
    // History manipulation unavailable; auth checks still guard the app.
  }
}

export async function fetchWithAuth(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const currentUser = getFirebaseAuth().currentUser;

  if (!currentUser) {
    throw new Error("AUTH_REQUIRED");
  }

  const token = await currentUser.getIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(resolveApiUrl(path), {
    ...init,
    headers,
  });
}
