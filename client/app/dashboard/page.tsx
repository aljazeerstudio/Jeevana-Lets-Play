"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageLoading, AppPageShell } from "@/components/AppPageShell";
import { DashboardCard } from "@/components/DashboardCard";
import { ProfileOnboardingDialog } from "@/components/ProfileOnboardingDialog";
import { useAuthenticatedDisplayName } from "@/hooks/useAuthenticatedDisplayName";
import { DASHBOARD_CARDS, type DashboardCardId } from "@/lib/dashboardCards";

export default function DashboardPage() {
  const { displayName, loading, needsOnboarding, markOnboardingComplete } = useAuthenticatedDisplayName();
  const [hoveredCardId, setHoveredCardId] = useState<DashboardCardId | null>(null);
  const reduceMotion = useReducedMotion();

  if (loading || !displayName) {
    // Brief session check (the post-login intro video plays on /intro,
    // before the dashboard; direct visits here just show the spinner).
    return <AppPageLoading label="Loading your dashboard..." />;
  }

  return (
    <AppPageShell>
      <AppNavbar displayName={displayName} />

      <main className="relative z-10 flex w-full flex-1 flex-col px-4 pb-8 pt-6 sm:px-6 sm:pt-8 lg:min-h-0 lg:px-8 lg:pb-8 lg:pt-8 xl:px-10 2xl:px-12">
        <h1 className="shrink-0 text-[1.85rem] font-bold leading-tight tracking-[-0.03em] text-[#F7EDF7] sm:text-4xl lg:text-[2.35rem] xl:text-[2.65rem]">
          Welcome{" "}
          <span className="bg-linear-to-r from-[#F7EDF7] via-[#EDCAEB] to-[#D585D0] bg-clip-text text-transparent">
            {displayName}
          </span>
        </h1>

        <section
          aria-label="Quick actions"
          className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:mt-6 lg:flex lg:h-[clamp(370px,54vh,530px)] lg:flex-row lg:gap-6 xl:gap-8 2xl:gap-10"
          onMouseLeave={() => setHoveredCardId(null)}
        >
          {DASHBOARD_CARDS.map((card) => {
            const isHovered = hoveredCardId === card.id;
            const isShrunk = hoveredCardId !== null && !isHovered;

            return (
              <motion.div
                key={card.id}
                className="min-w-0 lg:basis-0 lg:self-stretch"
                style={{ zIndex: isHovered ? 2 : 1 }}
                initial={false}
                animate={
                  reduceMotion
                    ? { flexGrow: 1, scale: 1 }
                    : {
                        // The hovered card expands a little; its siblings
                        // shrink slightly to make room. On the mobile/tablet
                        // grid flexGrow has no effect and only the scale
                        // transition applies.
                        flexGrow: isHovered ? 1.55 : isShrunk ? 0.85 : 1,
                        scale: isHovered ? 1.03 : isShrunk ? 0.97 : 1,
                      }
                }
                transition={{ type: "spring", stiffness: 140, damping: 24, mass: 0.9 }}
              >
                <DashboardCard
                  card={card}
                  onActiveChange={(active) =>
                    setHoveredCardId(active ? card.id : null)
                  }
                />
              </motion.div>
            );
          })}
        </section>
      </main>

      {needsOnboarding && (
        <ProfileOnboardingDialog onComplete={() => markOnboardingComplete(displayName)} />
      )}
    </AppPageShell>
  );
}
