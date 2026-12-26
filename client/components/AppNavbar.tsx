"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { clearAuthSessionMarker, fetchWithAuth, PROFILE_UPDATED_EVENT } from "@/lib/api";
import { UserAvatar } from "@/components/UserAvatar";
import { CircleUserRound, LogOut, Menu, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const NAV_ITEMS = [
  { label: "Home", href: "/dashboard" },
  { label: "About Us", href: "/about" },
  { label: "Our Services", href: "/services" },
  { label: "Contact Us", href: "/contact" },
] as const;

export function AppNavbar({ displayName }: { displayName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [storedProfilePhoto, setStoredProfilePhoto] = useState<string | null>(null);
  // null = auth state not known yet (keep showing the avatar placeholder to
  // avoid a Login-button flash for signed-in users); false = signed out.
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const activeHref =
    NAV_ITEMS.find((item) =>
      item.href === "/dashboard"
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    )?.href ?? null;

  // The lamp sits above the hovered/focused item, otherwise above the
  // current page's item — Motion's shared layout animation glides it between.
  const lampHref = hoveredHref ?? activeHref;

  useEffect(() => onAuthStateChanged(getFirebaseAuth(), async (user) => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    setLoggingOut(false);
    if (!user) { setIsAuthenticated(false); setProfileIncomplete(false); setStoredProfilePhoto(null); return; }
    setIsAuthenticated(true);
    try {
      const response = await fetchWithAuth("/api/auth/me");
      const data = await response.json();
      setProfileIncomplete(data?.profileComplete !== true);
      setStoredProfilePhoto(data?.user?.profile_picture || null);
    } catch { setProfileIncomplete(false); }
  }), []);

  // Reflect profile saves made elsewhere on the page (e.g. the Profile
  // page's "Save changes") in the account circle immediately, without a
  // remount or navigation. Also revalidate on bfcache restore (pageshow).
  useEffect(() => {
    async function refreshStoredPhoto() {
      try {
        const response = await fetchWithAuth("/api/auth/me");
        if (!response.ok) return;
        const data = await response.json();
        setStoredProfilePhoto(data?.user?.profile_picture || null);
      } catch {
        // Keep the current avatar if the refresh fails.
      }
    }

    function handleProfileUpdated(event: Event) {
      const detail = (event as CustomEvent<{ profilePicture?: string | null }>).detail;
      if (detail && "profilePicture" in detail) {
        setStoredProfilePhoto(detail.profilePicture || null);
      }
      void refreshStoredPhoto();
    }

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) void refreshStoredPhoto();
    }

    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    setLoggingOut(true);

    try {
      clearAuthSessionMarker();
      await signOut(getFirebaseAuth());
      setLoggingOut(false);
      router.replace("/login");
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 shrink-0 bg-transparent">
      <div className="relative flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:h-[76px] lg:px-8 xl:px-10 2xl:px-12">
        {/* Brand */}
        <Link
          href="/dashboard"
          aria-label="Let's Play home"
          className="group flex shrink-0 items-center gap-2.5"
        >
          <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl shadow-[0_0_24px_rgba(174,66,173,0.42)] ring-1 ring-inset ring-[#F7EDF7]/20 transition duration-300 group-hover:scale-[1.03]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/logo.svg" alt="" aria-hidden="true" className="h-full w-full object-cover" />
          </span>
          <span className="text-[1.15rem] font-bold tracking-[-0.02em] text-[#F7EDF7] sm:text-xl">
            Let&apos;s <span className="text-[#D585D0]">Play</span>
          </span>
        </Link>

        {/* Desktop navigation — pill bar with a white lamp glow along its top
            edge (app-plum instead of the reference image's black). */}
        <nav
          aria-label="Main navigation"
          data-testid="primary-navigation"
          onMouseLeave={() => setHoveredHref(null)}
          className="absolute left-1/2 hidden -translate-x-1/2 items-center rounded-full border border-white/10 bg-gradient-to-b from-[#2B1632] via-[#1B101B] to-[#120712] px-2 shadow-[0_18px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] lg:flex"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
          {NAV_ITEMS.map((item) => {
            const isActive = item.href === activeHref;
            const hasLamp = item.href === lampHref;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onMouseEnter={() => setHoveredHref(item.href)}
                onFocus={() => setHoveredHref(item.href)}
                className={`relative whitespace-nowrap px-5 py-[15px] text-[13px] font-semibold uppercase tracking-[0.18em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 xl:px-7 xl:text-sm ${
                  hasLamp ? "text-white" : "text-[#EDCAEB]/45 hover:text-white/85"
                }`}
              >
                {hasLamp && (
                  <motion.span
                    aria-hidden="true"
                    layoutId="navbar-lamp"
                    className="pointer-events-none absolute inset-x-0 top-[3px] z-0 flex justify-center"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 260, damping: 28 }
                    }
                  >
                    <span className="relative block w-[240px]">
                      {/* light falling from the lamp over the whole word:
                          starts at the bar and widens to cover the full
                          label width by the bottom of the pill */}
                      <span className="absolute left-1/2 top-[4px] h-[48px] w-full -translate-x-1/2 bg-gradient-to-b from-white/25 via-white/10 to-transparent blur-[4px] [clip-path:polygon(37%_0,63%_0,100%_100%,0_100%)]" />
                      {/* thin, short lamp bar attached inside the top edge of the pill */}
                      <span className="relative mx-auto block h-[3px] w-9 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
                    </span>
                  </motion.span>
                )}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="icon"
            type="button"
            onClick={() => {
              setMobileMenuOpen((open) => !open);
              setProfileMenuOpen(false);
            }}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            className="rounded-xl border-[#D585D0]/20 bg-[#241524]/70 text-[#F7EDF7] hover:border-[#D585D0]/45 hover:bg-[#351235] lg:hidden"
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>

          {/* Signed-out visitors (e.g. the public About landing page) get a
              Login option instead of the account circle. */}
          {isAuthenticated === false ? (
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-full border border-[#D585D0]/45 bg-gradient-to-r from-[#AE42AD]/35 to-[#792B75]/35 px-5 text-base font-bold text-white shadow-[0_0_0_4px_rgba(174,66,173,0.12)] backdrop-blur-md transition hover:border-[#EDCAEB]/70 hover:from-[#AE42AD]/55 hover:to-[#792B75]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
            >
              Login
            </Link>
          ) : (
          /* Profile circle + dropdown */
          <div>
            <DropdownMenu open={profileMenuOpen} onOpenChange={(open) => { setProfileMenuOpen(open); if (open) setMobileMenuOpen(false); }}>
            <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              type="button"
              aria-label="Open profile menu"
              className="size-10 rounded-full border-[#D585D0]/45 bg-gradient-to-br from-[#AE42AD] via-[#792B75] to-[#351235] text-sm font-bold text-[#F7EDF7] shadow-[0_0_0_4px_rgba(174,66,173,0.12)] hover:border-[#EDCAEB]/75 hover:bg-[#792B75]"
            >
              <UserAvatar
                name={displayName}
                imageUrl={storedProfilePhoto}
                className="size-full rounded-full"
                letterClassName="text-sm font-bold"
              />
            </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="truncate">{displayName}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link href="/profile" onClick={() => setProfileMenuOpen(false)}><CircleUserRound className="size-4" />Profile</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={(event) => { event.preventDefault(); void handleLogout(); }} disabled={loggingOut}><LogOut className="size-4" />{loggingOut ? "Logging out..." : "Logout"}</DropdownMenuItem>
            </DropdownMenuContent>
            </DropdownMenu>
          </div>
          )}
        </div>
      </div>

      {profileIncomplete && <div className="mx-4 mb-2 rounded-full bg-[#241524]/80 px-4 py-2 text-center text-xs text-[#EDCAEB]/75 backdrop-blur-md sm:mx-6 sm:text-sm lg:mx-8">
        Complete your profile for a better experience. <Link href="/profile" className="ml-1 font-semibold text-[#D585D0] underline underline-offset-2">Complete profile</Link>
      </div>}

      {/* Mobile navigation */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-[#D585D0]/15 bg-[#120712] px-4 pb-4 pt-2 shadow-2xl shadow-black/50 lg:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="flex w-full flex-col gap-1 sm:px-2"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/dashboard"
                  ? pathname === item.href
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between rounded-xl px-4 py-3 text-[13px] font-semibold uppercase tracking-[0.16em] transition duration-200 ${
                    isActive
                      ? "bg-[#AE42AD]/18 text-[#F7EDF7] shadow-[inset_0_0_0_1px_rgba(213,133,208,0.2)]"
                      : "text-[#EDCAEB]/70 hover:bg-[#351235]/65 hover:text-[#F7EDF7]"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#D585D0] shadow-[0_0_8px_#D585D0]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
