"use client";

import { useState, type RefObject } from "react";
import { ChevronsUpDown } from "lucide-react";
import { FACILITY_KIND_CONFIG, formatDistance, getGoogleDirectionsEmbedUrl, type FacilityKind, type FacilitySummary } from "@/lib/facilities";
import { haversineDistanceKm } from "@/lib/haversine";
import type { BrowserCoordinates } from "@/hooks/useGeolocation";
import { CloseIcon, LocationPinIcon, NavigationIcon } from "./FacilityIcons";

interface DirectionsModalProps {
  facility: FacilitySummary;
  kind: FacilityKind;
  userLocation: BrowserCoordinates;
  onClose: () => void;
  closeButtonRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Centered in-app directions box (opened by clicking a facility card's map).
 *
 * The box contains an embedded Google Map only (no Leaflet, no API key):
 * the blue road route from the user's location to the facility via the
 * keyless directions embed, with Google's route/steps panel rendered
 * inside the frame — all within our application, with no navigation away
 * to Google Maps. Our chrome around it is the Directions expand/collapse
 * toggle and Close; the straight-line distance chip remains our own
 * Haversine value.
 */
export function DirectionsModal({
  facility,
  kind,
  userLocation,
  onClose,
  closeButtonRef,
}: DirectionsModalProps) {
  const config = FACILITY_KIND_CONFIG[kind];
  const [expanded, setExpanded] = useState(false);

  const distanceKm =
    haversineDistanceKm(userLocation, {
      latitude: facility.latitude,
      longitude: facility.longitude,
    }) ?? facility.distanceKm;

  const directionsUrl = getGoogleDirectionsEmbedUrl(userLocation, facility);

  return (
    <div
      data-testid="directions-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="directions-title"
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#060306]/85 p-3 backdrop-blur-md sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="facility-modal-enter flex max-h-[93dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border bg-[#1B101B] shadow-[0_30px_100px_rgba(0,0,0,0.65)]"
        style={{ borderColor: `${config.accent}44` }}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#F7EDF7]/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D585D0]">
              <NavigationIcon className="h-3.5 w-3.5" />
              Directions
            </p>
            <h2
              id="directions-title"
              className="mt-1 line-clamp-2 text-lg font-bold leading-snug text-[#F7EDF7] sm:text-xl"
            >
              {facility.name}
            </h2>
            <p className="mt-1 text-xs text-[#EDCAEB]/60">
              Road route from your current location to this facility
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close directions"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F7EDF7]/15 bg-[#0D060D]/70 text-[#EDCAEB] transition hover:border-[#EDCAEB]/40 hover:bg-[#F7EDF7]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </header>

        <div
          className={`relative w-full overflow-hidden bg-[#150A15] transition-[height] duration-500 ease-in-out ${expanded ? "h-[68vh]" : "h-[50vh] min-h-[320px] max-h-[520px]"}`}
        >
          <iframe
            data-testid="directions-google-embed"
            title={`Google Maps directions from your location to ${facility.name}`}
            src={directionsUrl}
            className="absolute inset-0 h-full w-full border-0"
            loading="eager"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>

        <footer className="flex shrink-0 flex-col gap-3 border-t border-[#F7EDF7]/10 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#EDCAEB]/75">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-[#F7EDF7] bg-[#D585D0]" />
              Your location
            </span>
            <span className="inline-flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-full border-2"
                style={{ borderColor: config.accent, backgroundColor: "#1B101B" }}
              />
              <span className="max-w-[200px] truncate">{facility.name}</span>
            </span>
            <span
              data-testid="directions-distance"
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold"
              style={{
                borderColor: `${config.accent}55`,
                backgroundColor: `${config.accent}16`,
                color: config.accent,
              }}
            >
              <LocationPinIcon className="h-3.5 w-3.5" />
              {formatDistance(distanceKm)} straight-line
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="directions-expand-button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              aria-label={expanded ? "Collapse directions map" : "Expand directions map"}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-4 text-xs font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
            >
              <ChevronsUpDown className="size-4" aria-hidden="true" />
              Directions
            </button>
            <button
              type="button"
              data-testid="directions-close-button"
              onClick={onClose}
              className="ml-auto inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-4 text-xs font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
            >
              Close
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
