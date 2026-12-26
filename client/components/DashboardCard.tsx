"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Dumbbell, Map, Timer, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  DashboardCardConfig,
  DashboardCardId,
} from "@/lib/dashboardCards";

function CardIcon({ id }: { id: DashboardCardId }) {
  switch (id) {
    case "court": return <Map aria-hidden="true" className="size-[18px]" />;
    case "gym": return <Dumbbell aria-hidden="true" className="size-[18px]" />;
    case "trainer": return <Timer aria-hidden="true" className="size-[18px]" />;
    case "player": return <UsersRound aria-hidden="true" className="size-[18px]" />;
  }
}

export function DashboardCard({
  card,
  onActiveChange,
}: {
  card: DashboardCardConfig;
  onActiveChange?: (active: boolean) => void;
}) {
  const [isActive, setIsActive] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const reduceMotion = useReducedMotion();

  const photos = (card.images ?? []).filter((src) => !failedPhotos.includes(src));

  function activateCard() {
    setIsActive(true);
    onActiveChange?.(true);
  }

  function deactivateCard() {
    setIsActive(false);
    onActiveChange?.(false);
    // Resting state always shows the first photo.
    setPhotoIndex(0);
  }

  // Slow photo slideshow while hovered/focused: crossfade to the next photo
  // every ~2.6s. When the card is not active it rests on photo #1 (reset in
  // deactivateCard above).
  useEffect(() => {
    if (!isActive || reduceMotion || photos.length < 2) {
      return;
    }

    const id = window.setInterval(() => {
      setPhotoIndex((current) => (current + 1) % photos.length);
    }, 2600);

    return () => window.clearInterval(id);
  }, [isActive, reduceMotion, photos.length]);

  const sharedClassName = `group relative flex h-[300px] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-[28px] border p-5 text-left outline-none transition-[transform,border-color,box-shadow] duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 sm:h-[320px] sm:p-6 lg:h-full lg:min-h-0 ${
    isActive ? "-translate-y-1.5" : "translate-y-0"
  }`;

  const sharedStyle = {
    borderColor: isActive ? `${card.accent}B3` : `${card.accent}40`,
    backgroundColor: "#1B101B",
    backgroundImage: `radial-gradient(120% 90% at 18% 12%, ${card.accent}66 0%, transparent 55%), radial-gradient(100% 85% at 88% 95%, ${card.accent}33 0%, transparent 58%), linear-gradient(155deg, #351235 0%, #1B101B 55%, #120712 100%)`,
    boxShadow: isActive
      ? `0 28px 70px -28px ${card.accent}80, 0 0 0 1px ${card.accent}26 inset`
      : `0 22px 50px -36px ${card.accent}66`,
    outlineColor: card.accent,
  };

  const cardBody = (
    <>
      {/* Gradient fallback layer (visible if a photo is missing/fails). */}
      <span
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(ellipse at 78% 24%, ${card.accent}2B 0%, transparent 38%), linear-gradient(135deg, transparent 28%, ${card.accent}12 100%)`,
        }}
      />

      {/* Photo layer: the first photo shows at rest; while the card is
          hovered/focused the photos crossfade one after another in a slow
          slideshow (Motion opacity + gentle Ken Burns zoom). Leaving the
          card returns it to the first photo. */}
      {photos.map((src, index) => {
        const isVisible = index === Math.min(photoIndex, photos.length - 1);
        return (
          <motion.img
            key={src}
            src={src}
            alt=""
            aria-hidden="true"
            initial={false}
            animate={{
              opacity: isVisible ? 1 : 0,
              scale: isVisible ? 1.06 : 1,
            }}
            transition={{
              opacity: { duration: 0.9, ease: "easeInOut" },
              scale: { duration: 3.2, ease: "linear" },
            }}
            onError={() => setFailedPhotos((current) => [...current, src])}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        );
      })}

      {/* Readability gradient */}
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#120712] via-[#120712]/45 to-[#120712]/5"
      />

      {/* Category badge */}
      <span
        className="absolute left-5 top-5 z-10 flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] backdrop-blur-md sm:text-[11px]"
        style={{
          borderColor: `${card.accent}55`,
          backgroundColor: "rgba(18, 7, 18, 0.55)",
          color: card.accent,
        }}
      >
        <CardIcon id={card.id} />
        {card.category}
      </span>

      {/* Bottom content */}
      <span className="relative z-10 block">
        <span
          aria-hidden="true"
          className={`mb-3 block h-1 rounded-full transition-all duration-300 ${
            isActive ? "w-16" : "w-10"
          }`}
          style={{
            backgroundColor: card.accent,
            boxShadow: `0 0 14px ${card.accent}99`,
          }}
        />

        <span className="flex items-end justify-between gap-3">
          <span className="block min-w-0">
            <span
              className="block text-[1.55rem] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[1.7rem] xl:text-[1.75rem]"
              style={{ color: card.accent }}
            >
              {card.title}
            </span>
            <span className="mt-2 block text-base leading-relaxed text-[#EDCAEB]/80">
              {card.description}
            </span>
          </span>

          <span
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-transform duration-300 ${
              isActive ? "translate-x-1" : "translate-x-0"
            }`}
            style={{
              borderColor: `${card.accent}66`,
              backgroundColor: `${card.accent}1F`,
              color: card.accent,
            }}
          >
            <ArrowUpRight className="size-4" />
          </span>
        </span>
      </span>
    </>
  );

  if (card.href) {
    return (
      <Link
        href={card.href}
        onMouseEnter={activateCard}
        onMouseLeave={deactivateCard}
        onFocus={activateCard}
        onBlur={deactivateCard}
        aria-label={`${card.title} — ${card.description}`}
        className={sharedClassName}
        style={sharedStyle}
      >
        {cardBody}
      </Link>
    );
  }

  return (
    <Button
      variant="ghost"
      type="button"
      onMouseEnter={activateCard}
      onMouseLeave={deactivateCard}
      onFocus={activateCard}
      onBlur={deactivateCard}
      aria-label={`${card.title} — ${card.description}`}
      className={sharedClassName}
      style={sharedStyle}
    >
      {cardBody}
    </Button>
  );
}
