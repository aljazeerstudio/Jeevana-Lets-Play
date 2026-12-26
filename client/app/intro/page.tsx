"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AppPageLoading } from "@/components/AppPageShell";
import { FootballLoadingBar } from "@/components/FootballLoading";
import { fetchWithAuth } from "@/lib/api";
import { getFirebaseAuth } from "@/lib/firebase";
import { DASHBOARD_CARDS } from "@/lib/dashboardCards";
import { preloadDashboardMedia } from "@/lib/dashboardPreload";

const INTRO_FADE_MS = 450;
/** The ball always gets a moment to roll, even on a fast connection. */
const INTRO_MIN_MS = 1100;
/** Safety cap: never trap the user on the intro screen. */
const INTRO_SAFETY_TIMEOUT_MS = 10000;
/** Each preparation step gives up after this long so progress can never hang. */
const INTRO_STEP_TIMEOUT_MS = 6000;
/** If the soft navigation to /dashboard hasn't happened, hard-navigate (like a refresh). */
const INTRO_NAV_WATCHDOG_MS = 1800;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms)),
  ]);
}

/**
 * Post-login intro step: Authentication → Intro → Dashboard.
 *
 * A loading bar with a soccer ball rolling along it fills as background
 * preparation completes (profile fetch, fonts, dashboard route prefetch,
 * and any configured dashboard media). When the ball reaches the end of
 * the bar, the screen fades into the dashboard.
 *
 * This page deliberately does NOT depend on the shared display-name hook:
 * phone sign-ins can change that hook's displayName mid-preparation
 * (Firebase name → profile username), which used to cancel and restart
 * the preparation effect. Here preparation starts exactly once, driven by
 * a local auth listener, every step is time-boxed, and a watchdog
 * hard-navigates to /dashboard if the soft transition ever stalls.
 */
export default function IntroPage() {
  const router = useRouter();

  const [authUser, setAuthUser] = useState<User | null | undefined>(undefined);
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const finishedRef = useRef(false);
  const prepStartedRef = useRef(false);

  useEffect(
    () =>
      onAuthStateChanged(getFirebaseAuth(), (user) => {
        setAuthUser(user);
      }),
    []
  );

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setProgress(100);
    setFading(true);
    window.setTimeout(() => router.replace("/dashboard"), INTRO_FADE_MS);

    // Watchdog: if the soft navigation hasn't taken effect (router-cache
    // limbo after fresh phone sign-ins), do what a manual refresh did.
    window.setTimeout(() => {
      if (window.location.pathname.startsWith("/intro")) {
        window.location.replace("/dashboard");
      }
    }, INTRO_FADE_MS + INTRO_NAV_WATCHDOG_MS);
  }, [router]);

  // ---- background preparation: starts exactly once, never restarts ----
  useEffect(() => {
    if (!authUser || prepStartedRef.current) return;
    prepStartedRef.current = true;

    let cancelled = false;
    let completed = 0;
    const startedAt = Date.now();

    const stepDone = () => {
      if (cancelled) return;
      completed += 1;
      setProgress(Math.round((completed / 3) * 100));
    };

    Promise.allSettled([
      withTimeout(
        fetchWithAuth("/api/auth/me")
          .then((response) => response.json())
          .catch(() => null),
        INTRO_STEP_TIMEOUT_MS
      ).then(stepDone),
      withTimeout(
        Promise.allSettled([document.fonts.ready, Promise.resolve(router.prefetch("/dashboard"))]),
        INTRO_STEP_TIMEOUT_MS
      ).then(stepDone),
      withTimeout(preloadDashboardMedia(DASHBOARD_CARDS), INTRO_STEP_TIMEOUT_MS).then(stepDone),
    ]).then(() => {
      if (cancelled) return;
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, INTRO_MIN_MS - elapsed);
      window.setTimeout(() => {
        if (!cancelled) finish();
      }, remaining);
    });

    return () => {
      cancelled = true;
    };
  }, [authUser, router, finish]);

  // ---- safety timeout ----
  useEffect(() => {
    const id = window.setTimeout(finish, INTRO_SAFETY_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [finish]);

  // Signed-out arrivals (e.g. Back after the login boundary) go to login.
  useEffect(() => {
    if (authUser === null) {
      router.replace("/login");
    }
  }, [authUser, router]);

  if (!authUser) {
    return <AppPageLoading label="Getting things ready..." />;
  }

  return (
    <motion.main
      role="status"
      aria-label="Preparing your dashboard"
      className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-[#120712] px-4 text-[#F7EDF7]"
      animate={{ opacity: fading ? 0 : 1 }}
      transition={{ duration: INTRO_FADE_MS / 1000, ease: "easeInOut" }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#D585D0]">
        Let&apos;s Play
      </p>

      <FootballLoadingBar progress={progress} />

      <p className="text-sm text-[#EDCAEB]/70">
        {progress >= 100 ? "You're in!" : "Preparing your dashboard…"}
      </p>
      <span className="sr-only" aria-live="polite">
        {progress >= 100 ? "Your dashboard is ready." : `Preparing your dashboard, ${progress} percent complete.`}
      </span>
    </motion.main>
  );
}
