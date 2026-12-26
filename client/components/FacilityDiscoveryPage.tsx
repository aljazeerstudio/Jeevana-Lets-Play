"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageLoading, AppPageShell } from "@/components/AppPageShell";
import { FacilityCard } from "@/components/FacilityCard";
import { DirectionsModal } from "@/components/DirectionsModal";
import { FacilityPagination } from "@/components/FacilityPagination";
import {
  AlertIcon,
  ArrowLeftIcon,
  FacilityKindIcon,
  InfoIcon,
  LocationPinIcon,
  RefreshIcon,
} from "@/components/FacilityIcons";
import { useAuthenticatedDisplayName } from "@/hooks/useAuthenticatedDisplayName";
import { useGeolocation } from "@/hooks/useGeolocation";
import { fetchWithAuth } from "@/lib/api";
import {
  FACILITIES_PER_PAGE,
  getBookingRequestMessage,
  FACILITY_KIND_CONFIG,
  type DiscoveryMeta,
  type DiscoveryResponse,
  type FacilityKind,
  type FacilitySummary,
  getFacilityCategory,
} from "@/lib/facilities";

interface FacilityDiscoveryPageProps {
  kind: FacilityKind;
}

function Spinner({ accent }: { accent: string }) {
  return (
    <span
      aria-hidden="true"
      className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#F7EDF7]/10"
      style={{ borderTopColor: accent, borderRightColor: accent }}
    />
  );
}

function StatePanel({
  children,
  testId,
  accent,
}: {
  children: React.ReactNode;
  testId?: string;
  accent: string;
}) {
  return (
    <div
      data-testid={testId}
      className="mx-auto mt-10 flex w-full max-w-2xl flex-col items-center rounded-[28px] border bg-[#1A0E1A]/80 px-5 py-10 text-center shadow-[0_18px_60px_rgba(0,0,0,0.3)] backdrop-blur-md sm:px-8 sm:py-12"
      style={{ borderColor: `${accent}2E` }}
    >
      {children}
    </div>
  );
}

function PrimaryStateButton({
  children,
  onClick,
  accent,
}: {
  children: React.ReactNode;
  onClick: () => void;
  accent: string;
}) {
  return (
    <Button
      variant="outline"
      type="button"
      onClick={onClick}
      className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-base font-bold transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
      style={{
        borderColor: `${accent}66`,
        backgroundColor: `${accent}20`,
        color: accent,
      }}
    >
      {children}
    </Button>
  );
}

export function FacilityDiscoveryPage({ kind }: FacilityDiscoveryPageProps) {
  const { displayName, loading } = useAuthenticatedDisplayName();

  if (loading || !displayName) {
    return (
      <AppPageLoading
        label={
          kind === "gym" ? "Loading Book Gym..." : "Loading Book Court..."
        }
      />
    );
  }

  return <DiscoveryExperience kind={kind} displayName={displayName} />;
}

function DiscoveryExperience({
  kind,
  displayName,
}: {
  kind: FacilityKind;
  displayName: string;
}) {
  const config = FACILITY_KIND_CONFIG[kind];
  const reduceMotion = useReducedMotion();
  const { status: geoStatus, coords, error: geoError, requestLocation } =
    useGeolocation();

  interface SearchResultState {
    key: string;
    status: "success" | "error";
    facilities: FacilitySummary[];
    meta: DiscoveryMeta | null;
    error: string | null;
  }

  const [searchResult, setSearchResult] = useState<SearchResultState | null>(
    null
  );
  const [searchNonce, setSearchNonce] = useState(0);
  const [directionsFacility, setDirectionsFacility] = useState<FacilitySummary | null>(null);
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: "",
    page: 1,
  });
  const facilityListRef = useRef<HTMLDivElement | null>(null);

  // Always start on page 1 when Book Gym/Book Court is (re)opened — even if
  // the Next.js client router cache preserved this page's previous state
  // (including a page-2 selection) during navigation away and back.
  useEffect(() => {
    const id = window.setTimeout(() => setPageState({ key: "", page: 1 }), 0);
    return () => window.clearTimeout(id);
  }, []);

  const currentRequestKey =
    geoStatus === "success" && coords
      ? `${kind}:${coords.latitude}:${coords.longitude}:${searchNonce}`
      : null;

  useEffect(() => {
    if (geoStatus !== "success" || !coords) {
      return;
    }

    const requestKey = `${kind}:${coords.latitude}:${coords.longitude}:${searchNonce}`;
    const params = new URLSearchParams({
      category: kind,
      lat: String(coords.latitude),
      lng: String(coords.longitude),
    });

    let cancelled = false;

    fetchWithAuth(`/api/facilities/nearby?${params.toString()}`)
      .then(async (response) => {
        let data: DiscoveryResponse | null = null;

        try {
          data = (await response.json()) as DiscoveryResponse;
        } catch {
          // Handled below with a safe generic message.
        }

        if (!response.ok || !data?.success) {
          throw new Error(
            data?.message || "Unable to search nearby facilities right now."
          );
        }

        if (cancelled) {
          return;
        }

        setSearchResult({
          key: requestKey,
          status: "success",
          facilities: data.facilities ?? [],
          meta: data.meta ?? null,
          error: null,
        });

        // Fresh results always start on page 1 (re-entry, refresh-location,
        // and retry all land here; changing pages never refetches).
        setPageState({ key: requestKey, page: 1 });
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }

        setSearchResult({
          key: requestKey,
          status: "error",
          facilities: [],
          meta: null,
          error:
            error instanceof Error && error.message !== "AUTH_REQUIRED"
              ? error.message
              : "Unable to search nearby facilities right now.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [geoStatus, coords, kind, searchNonce]);

  const resultIsCurrent = Boolean(
    currentRequestKey && searchResult && searchResult.key === currentRequestKey
  );
  const searchStatus: "idle" | "loading" | "success" | "error" =
    !currentRequestKey
      ? "idle"
      : !resultIsCurrent || !searchResult
        ? "loading"
        : searchResult.status;
  const facilities =
    resultIsCurrent && searchResult ? searchResult.facilities : [];
  const meta = resultIsCurrent && searchResult ? searchResult.meta : null;
  const searchError =
    resultIsCurrent && searchResult ? searchResult.error : null;

  const totalPages = Math.max(
    1,
    Math.ceil(facilities.length / FACILITIES_PER_PAGE)
  );
  const currentPage =
    currentRequestKey && pageState.key === currentRequestKey
      ? pageState.page
      : 1;
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (safePage - 1) * FACILITIES_PER_PAGE;
  const visibleFacilities = facilities.slice(
    startIndex,
    startIndex + FACILITIES_PER_PAGE
  );

  function goToPage(page: number) {
    const nextPage = Math.min(Math.max(page, 1), totalPages);

    if (nextPage === safePage || !currentRequestKey) {
      return;
    }

    setPageState({ key: currentRequestKey, page: nextPage });

    window.requestAnimationFrame(() => {
      if (facilityListRef.current) facilityListRef.current.scrollTop = 0;
    });
  }

  async function bookFacility(facility: FacilitySummary) {
    try {
      const response = await fetchWithAuth("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          facilityId: facility.id,
          facilityName: facility.name,
          facilityCategory: getFacilityCategory(kind),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result?.success) throw new Error(result?.message || "Unable to book this place right now.");
      toast.success(getBookingRequestMessage(facility.name));
    } catch (error) {
      toast.error(error instanceof Error && error.message !== "AUTH_REQUIRED" ? error.message : "Unable to send your booking request right now.");
    }
  }

  function retrySearch() {
    setSearchNonce((value) => value + 1);
  }

  function refreshLocation() {
    setSearchNonce((value) => value + 1);
    requestLocation();
  }

  const isWaitingForLocation =
    geoStatus === "idle" || geoStatus === "requesting";

  return (
    <AppPageShell constrained>
      <AppNavbar displayName={displayName} />

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1500px] flex-1 flex-col overflow-hidden px-4 pb-3 pt-4 sm:px-6 sm:pt-5 lg:px-8 xl:px-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#EDCAEB]/60 transition hover:text-[#F7EDF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              Back to Dashboard
            </Link>

            <div className="mt-3 flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border"
                style={{
                  borderColor: config.accentBorder,
                  backgroundColor: config.accentSoft,
                  color: config.accent,
                }}
              >
                <FacilityKindIcon kind={kind} className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p
                  className="text-[11px] font-semibold uppercase tracking-[0.22em]"
                  style={{ color: config.accent }}
                >
                  {config.eyebrow}
                </p>
                <h1 className="text-2xl font-bold leading-tight tracking-[-0.03em] text-[#F7EDF7] sm:text-3xl lg:text-[2.35rem]">
                  {config.title}
                </h1>
              </div>
            </div>

            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#EDCAEB]/65">
              {config.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {geoStatus === "success" && (
              <>
                <span
                  data-testid="location-active"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#F7EDF7]/12 bg-[#1B101B]/70 px-3 py-2 text-sm text-[#EDCAEB]/70 backdrop-blur-md"
                  title={coords ? `Browser coordinates: ${coords.latitude}, ${coords.longitude}; reported accuracy: ${coords.accuracy === null ? "unknown" : `${Math.round(coords.accuracy)} m`}` : "Waiting for browser coordinates"}
                >
                  <span className="relative flex h-2 w-2">
                    <span
                      className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50"
                      style={{ backgroundColor: config.accent }}
                    />
                    <span
                      className="relative inline-flex h-2 w-2 rounded-full"
                      style={{ backgroundColor: config.accent }}
                    />
                  </span>
                  <span>Using your current location</span>
                  {coords && <span className="border-l border-white/15 pl-2 font-mono text-[10px] text-[#F7EDF7]/65" data-testid="location-coordinates">
                    {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
                    {coords.accuracy !== null && ` · ±${Math.round(coords.accuracy)} m`}
                  </span>}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  data-testid="refresh-location-button"
                  onClick={refreshLocation}
                  className="inline-flex h-[34px] items-center justify-center gap-1.5 rounded-full border border-[#F7EDF7]/12 bg-[#1B101B]/70 px-3 text-sm font-medium text-[#EDCAEB]/70 backdrop-blur-md transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.06] hover:text-[#F7EDF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
                >
                  <RefreshIcon className="h-3.5 w-3.5" />
                  Refresh location
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 flex min-h-0 flex-1 flex-col overflow-hidden">
          {isWaitingForLocation && (
            <StatePanel testId="location-loading" accent={config.accent}>
              <Spinner accent={config.accent} />
              <h2 className="mt-4 text-xl font-bold text-[#F7EDF7] sm:text-xl">
                Getting your current location...
              </h2>
              <p className="mt-2 max-w-md text-base leading-relaxed text-[#EDCAEB]/60">
                Allow location access in your browser so we can find the nearest{" "}
                {kind === "gym" ? "gyms" : "sports courts"} and calculate
                straight-line distances from you.
              </p>
            </StatePanel>
          )}

          {geoStatus === "error" && (
            <StatePanel testId="location-error" accent={config.accent}>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FF8F9E]/30 bg-[#FF8F9E]/10 text-[#FF8F9E]">
                <AlertIcon className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-[#F7EDF7] sm:text-xl">
                Location access needed
              </h2>
              <p className="mt-2 max-w-md text-base leading-relaxed text-[#EDCAEB]/65">
                {geoError ||
                  "Your current location is needed to find nearby facilities."}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <PrimaryStateButton
                  onClick={refreshLocation}
                  accent={config.accent}
                >
                  Allow location &amp; try again
                </PrimaryStateButton>
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-4 text-base font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08]"
                >
                  Back to Dashboard
                </Link>
              </div>
            </StatePanel>
          )}

          {geoStatus === "success" &&
            (searchStatus === "idle" || searchStatus === "loading") && (
              <StatePanel testId="discovery-loading" accent={config.accent}>
                <Spinner accent={config.accent} />
                <h2 className="mt-4 text-xl font-bold text-[#F7EDF7] sm:text-xl">
                  {config.searchingLabel}
                </h2>
                <p className="mt-2 max-w-md text-base leading-relaxed text-[#EDCAEB]/60">
                  Finding nearby places and calculating distances from your current location.
                </p>
              </StatePanel>
            )}

          {geoStatus === "success" && searchStatus === "error" && (
            <StatePanel testId="discovery-error" accent={config.accent}>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FF8F9E]/30 bg-[#FF8F9E]/10 text-[#FF8F9E]">
                <AlertIcon className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-[#F7EDF7] sm:text-xl">
                Could not load nearby facilities
              </h2>
              <p className="mt-2 max-w-md text-base leading-relaxed text-[#EDCAEB]/65">
                {searchError ||
                  "Something went wrong while searching near you. Please try again."}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <PrimaryStateButton
                  onClick={retrySearch}
                  accent={config.accent}
                >
                  Try again
                </PrimaryStateButton>
                <Button
                  variant="outline"
                  type="button"
                  onClick={refreshLocation}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-4 text-base font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08]"
                >
                  Refresh location
                </Button>
              </div>
            </StatePanel>
          )}

          {geoStatus === "success" &&
            searchStatus === "success" &&
            facilities.length === 0 && (
              <StatePanel testId="empty-state" accent={config.accent}>
                <span
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border"
                  style={{
                    borderColor: config.accentBorder,
                    backgroundColor: config.accentSoft,
                    color: config.accent,
                  }}
                >
                  <LocationPinIcon className="h-6 w-6" />
                </span>
                <h2 className="mt-4 text-xl font-bold text-[#F7EDF7] sm:text-xl">
                  {config.emptyTitle}
                </h2>
                <p className="mt-2 max-w-md text-base leading-relaxed text-[#EDCAEB]/65">
                  {config.emptyDescription}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <PrimaryStateButton
                    onClick={retrySearch}
                    accent={config.accent}
                  >
                    Search again
                  </PrimaryStateButton>
                  <Button
                    variant="outline"
                    type="button"
                    onClick={refreshLocation}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-4 text-base font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08]"
                  >
                    Refresh location
                  </Button>
                </div>
              </StatePanel>
            )}

          {geoStatus === "success" &&
            searchStatus === "success" &&
            facilities.length > 0 && (
              <section className="flex min-h-0 flex-1 flex-col overflow-hidden" aria-label={`Nearby ${kind === "gym" ? "gyms" : "courts"}`}>
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="inline-flex items-center gap-2 text-base text-[#EDCAEB]/70">
                    <span style={{ color: config.accent }}>
                      <LocationPinIcon className="h-4 w-4" />
                    </span>
                    Nearest {facilities.length}{" "}
                    {kind === "gym" ? "gyms" : "sports courts/facilities"} ·
                    sorted nearest first
                  </p>
                  <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#F7EDF7]/10 bg-[#1B101B]/60 px-3 py-1.5 text-[11px] text-[#EDCAEB]/55">
                    {FACILITIES_PER_PAGE} places per page
                  </span>
                </div>

                {meta?.notice && (
                  <div
                    data-testid="fallback-notice"
                    className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#E6B56B]/25 bg-[#E6B56B]/[0.08] px-4 py-3 text-sm leading-relaxed text-[#F0D7AE]"
                  >
                    <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p>{meta.notice}</p>
                      <p className="mt-1 text-[#F0D7AE]/65">
                        {meta.attribution}
                      </p>
                    </div>
                  </div>
                )}

                <div
                  ref={facilityListRef}
                  data-testid="facility-results-scroll"
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 pb-2"
                >
                  <div className="grid grid-cols-1 justify-items-center gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:gap-6">
                  {visibleFacilities.map((facility, index) => (
                    <motion.div key={facility.id} className="w-full max-w-[360px]" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: reduceMotion ? 0 : index * 0.025 }}>
                      <FacilityCard
                        facility={facility}
                        kind={kind}
                        cardIndex={startIndex + index}
                        onBook={() => void bookFacility(facility)}
                        onDirections={() => setDirectionsFacility(facility)}
                      />
                    </motion.div>
                  ))}
                  </div>
                </div>

                <FacilityPagination
                  totalItems={facilities.length}
                  currentPage={safePage}
                  accent={config.accent}
                  onPageChange={goToPage}
                />

              </section>
            )}
        </div>
      </main>

      <AnimatePresence>
        {directionsFacility && coords && (
          <DirectionsModal
            key={directionsFacility.id}
            facility={directionsFacility}
            kind={kind}
            userLocation={coords}
            onClose={() => setDirectionsFacility(null)}
          />
        )}
      </AnimatePresence>

    </AppPageShell>
  );
}
