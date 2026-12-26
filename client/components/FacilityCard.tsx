"use client";

import { useState } from "react";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { resolveApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { FACILITY_KIND_CONFIG, formatDistance, formatReviewCount, type FacilityKind, type FacilitySummary } from "@/lib/facilities";
import { getCourtCardImage, getGymCardImages } from "@/lib/cardImages";
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, FacilityKindIcon, LocationPinIcon, NavigationIcon, StarIcon } from "./FacilityIcons";

interface FacilityCardProps {
  facility: FacilitySummary;
  kind: FacilityKind;
  /** Position in the full sorted results list (drives local photo assignment). */
  cardIndex?: number;
  onBook: () => void;
  onDirections: () => void;
}

export function FacilityCard({ facility, kind, cardIndex = 0, onBook, onDirections }: FacilityCardProps) {
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const [gymPhotoIndex, setGymPhotoIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const config = FACILITY_KIND_CONFIG[kind];

  const markPhotoFailed = (src: string) =>
    setFailedPhotos((current) => (current.includes(src) ? current : [...current, src]));

  // Courts: one sport-matched local photo (football/cricket/badminton/ground),
  // falling back to the facility's own Google photo.
  const courtLocalImage = kind === "court" ? getCourtCardImage(facility, cardIndex) : null;
  const courtImageSrc =
    courtLocalImage && !failedPhotos.includes(courtLocalImage)
      ? courtLocalImage
      : facility.photoUrl && !failedPhotos.includes(facility.photoUrl)
        ? resolveApiUrl(facility.photoUrl)
        : null;

  // Gyms: a 3-photo carousel from the frontend folder (served statically,
  // never stored in the DB), starting on a different photo per card.
  const gymImages = (kind === "gym" ? getGymCardImages(cardIndex) : []).filter(
    (src) => !failedPhotos.includes(src)
  );
  const activeGymIndex = gymImages.length ? gymPhotoIndex % gymImages.length : 0;
  const showPreviousGymPhoto = () =>
    setGymPhotoIndex((current) => (current - 1 + gymImages.length) % gymImages.length);
  const showNextGymPhoto = () =>
    setGymPhotoIndex((current) => (current + 1) % gymImages.length);
  const mapUrl = facility.mapEmbedUrl || `https://www.google.com/maps?q=${facility.latitude},${facility.longitude}&z=15&output=embed`;
  const description = facility.description?.trim() || (facility.sportTypes.length
    ? `${facility.categoryLabel} offering ${facility.sportTypes.join(", ")}.`
    : `Explore this nearby ${facility.categoryLabel.toLowerCase()} for your next workout or game.`);
  const summary = <>
    <h2 data-testid="facility-name" className="line-clamp-2 text-xl font-bold leading-snug text-[#F7EDF7]">{facility.name}</h2>
    <p data-testid="facility-description" className="line-clamp-2 text-sm leading-relaxed text-[#EDCAEB]/70">{description}</p>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {facility.rating !== null ? <span className="inline-flex items-center gap-1 font-semibold text-[#F7EDF7]"><StarIcon filled className="h-3.5 w-3.5 text-[#F6C453]" />{facility.rating.toFixed(1)}{facility.userRatingCount !== null && <span className="font-normal text-[#EDCAEB]/55">({formatReviewCount(facility.userRatingCount)})</span>}</span> : <span className="text-[#EDCAEB]/45">Rating unavailable</span>}
      {facility.openNow !== null ? <span className={facility.openNow ? "text-[#7DE3A1]" : "text-[#FF8F9E]"}>{facility.openNow ? "Open now" : "Closed now"}</span> : <span className="inline-flex items-center gap-1 text-[#EDCAEB]/45"><ClockIcon className="h-3.5 w-3.5" />Hours unavailable</span>}
    </div>
    {facility.sportTypes.length > 0 && <p className="line-clamp-1 text-sm text-[#EDCAEB]/60">{facility.sportTypes.join(" · ")}</p>}
  </>;

  return <article data-testid="facility-card" data-facility-id={facility.id} data-facility-source={facility.source} data-facility-category={facility.category} data-distance-km={facility.distanceKm.toFixed(6)} className="facility-flip-card min-w-0" style={{ perspective: "1200px" }}>
    <div className={`facility-flip-inner relative h-[430px] transition-transform duration-700 [transform-style:preserve-3d] ${flipped ? "[transform:rotateY(180deg)]" : ""}`}>
      <section className="group absolute inset-0 flex flex-col overflow-hidden rounded-[24px] border bg-gradient-to-b from-[#211321] to-[#150B15] shadow-[0_14px_40px_rgba(5,2,5,0.34)] [backface-visibility:hidden]" style={{ borderColor: `${config.accent}2E` }}>
        <div className="relative h-48 shrink-0 overflow-hidden bg-[#160B16]">
          {kind === "gym" ? (
            gymImages.length ? (
              <>
                {gymImages.map((src, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt={index === activeGymIndex ? `${facility.name} photo` : ""} aria-hidden={index !== activeGymIndex} loading="lazy" onError={() => markPhotoFailed(src)} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${index === activeGymIndex ? "opacity-100" : "opacity-0"}`} />
                ))}
                {gymImages.length > 1 && (
                  <>
                    <button type="button" data-testid="gym-photo-prev" aria-label={`Previous photo for ${facility.name}`} onClick={(event) => { event.stopPropagation(); showPreviousGymPhoto(); }} className="absolute left-2 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white opacity-0 backdrop-blur-md transition-opacity duration-300 hover:bg-black/75 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 group-hover:opacity-100 max-lg:opacity-90">
                      <ChevronLeftIcon className="size-4" />
                    </button>
                    <button type="button" data-testid="gym-photo-next" aria-label={`Next photo for ${facility.name}`} onClick={(event) => { event.stopPropagation(); showNextGymPhoto(); }} className="absolute right-2 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white opacity-0 backdrop-blur-md transition-opacity duration-300 hover:bg-black/75 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none group-hover:opacity-100 max-lg:opacity-90">
                      <ChevronRightIcon className="size-4" />
                    </button>
                    <span aria-hidden="true" className="absolute bottom-3.5 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
                      {gymImages.map((src, index) => (
                        <span key={src} className={`size-1.5 rounded-full transition-colors ${index === activeGymIndex ? "bg-white" : "bg-white/45"}`} />
                      ))}
                    </span>
                  </>
                )}
              </>
            ) : <div className="flex h-full items-center justify-center" style={{ background: `radial-gradient(circle at 24% 18%, ${config.accentSoft}, transparent 58%), linear-gradient(135deg, #231423, #150A15)` }}><FacilityKindIcon kind={kind} className="h-14 w-14" /></div>
          ) : courtImageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={courtImageSrc} alt={`${facility.name} photo`} loading="lazy" onError={() => markPhotoFailed(courtImageSrc)} className="h-full w-full object-cover transition duration-500" />
          ) : (
            <div className="flex h-full items-center justify-center" style={{ background: `radial-gradient(circle at 24% 18%, ${config.accentSoft}, transparent 58%), linear-gradient(135deg, #231423, #150A15)` }}><FacilityKindIcon kind={kind} className="h-14 w-14" /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#160B16]/85 to-transparent" />
          <span className="absolute left-4 top-4 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md" style={{ borderColor: `${config.accent}66`, backgroundColor: `${config.accent}1F`, color: config.accent }}>{facility.categoryLabel}</span>
          <span className="absolute bottom-3 left-4 rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur-md">{formatDistance(facility.distanceKm)}</span>
          <Button variant="secondary" size="icon" type="button" onClick={() => setFlipped(true)} aria-label={`Show map for ${facility.name}`} className="absolute bottom-3 right-3 rounded-full border-white/25 bg-black/70 shadow-lg backdrop-blur-md hover:border-white/50 hover:bg-black/85 hover:text-white"><NavigationIcon className="h-4 w-4" /></Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-4">{summary}<div className="mt-auto grid grid-cols-1 gap-2 pt-1"><Button variant="outline" size="sm" type="button" onClick={onBook} className="h-10 border-white/10 text-sm text-[#EDCAEB]"><CalendarDays className="size-3.5" />Book</Button></div></div>
      </section>
      <section className="absolute inset-0 flex flex-col overflow-hidden rounded-[24px] border bg-[#150B15] shadow-[0_14px_40px_rgba(5,2,5,0.34)] [backface-visibility:hidden] [transform:rotateY(180deg)]" style={{ borderColor: `${config.accent}2E` }}>
        <div className="relative h-48 shrink-0 overflow-hidden bg-[#160B16]">
          <iframe title={`Google Maps showing ${facility.name}`} src={mapUrl} className="pointer-events-none h-full w-full border-0" loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade" />
          <button type="button" onClick={onDirections} aria-label={`Show in-app directions to ${facility.name}`} className="absolute inset-0 flex items-end justify-end bg-transparent p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F7EDF7]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-2 text-[11px] font-semibold text-white shadow-lg"><NavigationIcon className="size-3.5" />Directions</span>
          </button>
          <Button variant="secondary" size="icon" type="button" onClick={() => setFlipped(false)} aria-label={`Return to photos for ${facility.name}`} className="absolute left-3 top-3 z-10 rounded-full border-white/25 bg-black/75 shadow-lg backdrop-blur-md hover:border-white/50 hover:bg-black/85 hover:text-white"><ArrowLeft className="size-4" /></Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-4">{summary}<div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm text-[#EDCAEB]/65"><span className="inline-flex items-center gap-1"><LocationPinIcon className="h-3.5 w-3.5" />{formatDistance(facility.distanceKm)}</span><Button variant="ghost" size="sm" type="button" onClick={onBook} className="h-8 px-2 text-sm text-[#F7EDF7]">Book</Button></div></div>
      </section>
    </div>
  </article>;
}
