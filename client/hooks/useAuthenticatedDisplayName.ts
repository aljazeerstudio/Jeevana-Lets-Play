"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  adoptAuthSessionIfMissing,
  clearAuthSessionMarker,
  getAuthSessionMarker,
} from "@/lib/api";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

function formatDisplayName(value?: string | null) {
  if (!value) {
    return "";
  }

  const firstPart = value.trim().split(/\s+/)[0] ?? "";
  const cleaned = firstPart
    .replace(/[0-9]+/g, "")
    .replace(/^[_\-.'"]+|[_\-.'"]+$/g, "");

  if (!cleaned) {
    return "";
  }

  return cleaned.charAt(0).toLocaleUpperCase() + cleaned.slice(1);
}

export function useAuthenticatedDisplayName() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  function markOnboardingComplete(username: string) {
    setDisplayName(formatDisplayName(username) || username);
    setNeedsOnboarding(false);
  }

  const loadProfileRef = useRef<((user: User) => Promise<void>) | null>(null);

  // The login segment ("epoch") this page instance was created under.
  // Bfcache restores must match it (see pageshow handler below): same login
  // restores normally; a previous login's pages are sent back to /login.
  const capturedEpochRef = useRef<string | null>(
    typeof window === "undefined" ? null : getAuthSessionMarker()?.epoch ?? null
  );

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async (user: User) => {
      let name = formatDisplayName(user.displayName) || "Player";
      if (!cancelled) {
        setDisplayName(name);
        setLoading(false);
      }

      try {
        const token = await user.getIdToken();
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (response.status === 404) {
          if (!cancelled) {
            setNeedsOnboarding(true);
            setDisplayName(name);
            setLoading(false);
          }
          return;
        }

        if (response.ok) {
          const data = await response.json();
          if (!cancelled) setNeedsOnboarding(data?.profileComplete !== true);
          const profileName = formatDisplayName(data?.user?.username);
          if (profileName) {
            name = profileName;
          }
        }
      } catch {
        // Keep the fallback name if the profile request is unavailable.
      }

      if (!cancelled) {
        setDisplayName(name);
        setLoading(false);
      }
    };
    loadProfileRef.current = loadProfile;

    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), async (user) => {
      if (cancelled) {
        return;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      // Adopt/start tracking the current login segment for this page.
      const marker = adoptAuthSessionIfMissing(user.uid);
      if (marker) capturedEpochRef.current = marker.epoch;

      await loadProfile(user);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [router]);

  // Back/forward-cache restores do not re-fire auth listeners: revalidate
  // on pageshow. Restores within the SAME login (epoch captured at mount
  // still matches) proceed and refresh the profile — the user's in-session
  // state/pages are preserved. Restores from an EARLIER login (epoch or uid
  // mismatch, e.g. after Back reached the login page and a new login — or a
  // sign-out — happened since) are signed out and sent to /login, so a
  // previous login's dashboard/pages can never reappear.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      const user = getFirebaseAuth().currentUser;
      const marker = getAuthSessionMarker();

      const belongsToCurrentLogin =
        !!user &&
        !!marker &&
        marker.uid === user.uid &&
        capturedEpochRef.current !== null &&
        marker.epoch === capturedEpochRef.current;

      if (!belongsToCurrentLogin) {
        clearAuthSessionMarker();
        if (user) {
          void signOut(getFirebaseAuth()).catch(() => undefined);
        }
        router.replace("/login");
        return;
      }

      void loadProfileRef.current?.(user);
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [router]);

  return { displayName, loading, needsOnboarding, markOnboardingComplete };
}
