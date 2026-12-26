"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, animate as motionAnimate, motion } from "motion/react";
import { toast } from "react-toastify";
import { MessageCircle, UserRoundCheck } from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageLoading, AppPageShell } from "@/components/AppPageShell";
import { Button } from "@/components/ui/button";
import { FacilityPagination } from "@/components/FacilityPagination";
import { useAuthenticatedDisplayName } from "@/hooks/useAuthenticatedDisplayName";
import { fetchWithAuth } from "@/lib/api";
import { UserAvatar } from "@/components/UserAvatar";
import type { PeoplePage, Player, Trainer } from "@/lib/people";
import { PeopleChatPanel, type PeopleChatTarget } from "@/components/PeopleChatPanel";

type PeopleMode = "trainer" | "player";

export function PeopleDiscoveryPage({ mode }: { mode: PeopleMode }) {
  const { displayName, loading } = useAuthenticatedDisplayName();
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);
  const [chatTarget, setChatTarget] = useState<PeopleChatTarget | null>(null);
  const requestKey = `${mode}:${page}:${retryKey}`;
  const [requestResult, setRequestResult] = useState<{ key: string; status: "ready" | "error"; data: PeoplePage<Trainer | Player> | null; error: string }>({ key: "", status: "ready", data: null, error: "" });

  useEffect(() => {
    let cancelled = false;
    fetchWithAuth(`/api/${mode === "trainer" ? "trainers" : "players"}?page=${page}`)
      .then(async (response) => {
        const result = await response.json().catch(() => null) as (PeoplePage<Trainer | Player> & { success?: boolean; message?: string }) | null;
        if (!response.ok || !result?.success) throw new Error(result?.message || "Could not load profiles.");
        if (!cancelled) setRequestResult({ key: requestKey, status: "ready", data: result, error: "" });
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setRequestResult({ key: requestKey, status: "error", data: null, error: loadError instanceof Error && loadError.message !== "AUTH_REQUIRED" ? loadError.message : "Could not load profiles. Please sign in again and retry." });
      });
    return () => { cancelled = true; };
  }, [mode, page, retryKey, requestKey]);

  if (loading || !displayName) return <AppPageLoading label={mode === "trainer" ? "Loading trainers..." : "Loading players..."} />;

  const currentResult = requestResult.key === requestKey ? requestResult : null;
  const requestState = currentResult?.status ?? "loading";
  const data = currentResult?.data ?? null;
  const error = currentResult?.error ?? "";
  const people = data?.items ?? [];
  const trainerMode = mode === "trainer";

  return (
    <AppPageShell constrained>
      <AppNavbar displayName={displayName} />
      <motion.main
        className="relative z-10 mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-hidden px-4 py-5 sm:px-6 lg:px-8"
        animate={{ x: chatTarget && typeof window !== "undefined" ? -Math.min(220, Math.max(0, (window.innerWidth - 1280) / 2 - 24)) : 0 }}
        transition={{ type: "spring", stiffness: 240, damping: 30 }}
      >
        <header className="mb-5 shrink-0 sm:mb-7">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#D585D0]">Let&apos;s Play</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-4xl">{trainerMode ? "Book Trainer" : "Find Player"}</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#EDCAEB]/65">{trainerMode ? "Find a coach whose experience and training focus fit your goals." : "Meet players across sports and experience levels."}</p>
        </header>

        {requestState === "loading" ? (
          <div className="grid min-h-80 place-items-center rounded-2xl border border-white/[0.07] bg-white/[0.02] text-base text-[#EDCAEB]/65" role="status">Loading {trainerMode ? "trainers" : "players"}...</div>
        ) : requestState === "error" ? (
          <div className="grid min-h-80 place-items-center rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 text-center">
            <div><p role="alert" className="text-base text-[#FFB8C1]">{error}</p><Button variant="outline" className="mt-4" onClick={() => setRetryKey((value) => value + 1)}>Try again</Button></div>
          </div>
        ) : people.length === 0 ? (
          <div className="grid min-h-80 place-items-center rounded-2xl border border-white/[0.07] bg-white/[0.02] text-base text-[#EDCAEB]/65">No {trainerMode ? "trainers" : "players"} are available right now.</div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
              <section aria-label={trainerMode ? "Trainer profiles" : "Player profiles"} className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {people.map((person) => trainerMode
                  ? <TrainerProfileCard key={person.id} trainer={person as Trainer} onChat={(origin) => { const trainer = person as Trainer; setChatTarget({ kind: "trainer", id: trainer.id, name: trainer.name, image: trainer.profileImage, subtitle: trainer.specialization, origin }); }} />
                  : <PlayerProfileCard key={person.id} player={person as Player} onChat={(origin) => { const player = person as Player; setChatTarget({ kind: "player", id: player.id, name: player.name, image: player.profileImage, subtitle: `${player.primarySport} · ${player.skillLevel}`, origin }); }} />)}
              </section>
            </div>
            <FacilityPagination totalItems={data?.total ?? people.length} currentPage={data?.page ?? page} accent={trainerMode ? "#E6B56B" : "#5EDBEA"} onPageChange={setPage} />
          </>
        )}
      </motion.main>
      <AnimatePresence>{chatTarget && <PeopleChatPanel key={`${chatTarget.kind}:${chatTarget.id}`} target={chatTarget} onClose={() => setChatTarget(null)} />}</AnimatePresence>
    </AppPageShell>
  );
}

function ProfileImage({ src, name, tint }: { src: string | null; name: string; tint: string }) {
  // Fallback chain: DB profile photo -> first letter of the person's name
  // (trainers/players have no Google photo stored, so a missing/broken DB
  // image lands on the initial).
  return (
    <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-[#120A13]" style={{ borderColor: `${tint}35` }}>
      <UserAvatar
        name={name}
        imageUrl={src}
        className="h-full w-full"
        letterClassName="text-4xl font-bold text-[#EDCAEB]/70"
      />
    </div>
  );
}

function TrainerProfileCard({ trainer, onChat }: { trainer: Trainer; onChat: (origin: { x: number; y: number }) => void }) {
  const [selecting, setSelecting] = useState(false);
  async function handleSelect() {
    if (selecting) return;
    setSelecting(true);
    try {
      const response = await fetchWithAuth(`/api/trainers/${encodeURIComponent(trainer.id)}/select`, { method: "POST" });
      const result = await response.json().catch(() => null) as { success?: boolean; message?: string; notificationSent?: boolean } | null;
      if (!response.ok || !result?.success) throw new Error(result?.message || "Could not select this trainer.");
      if (result.notificationSent === false) {
        toast.warning(`Selected trainer: ${trainer.name}. The email notification could not be sent.`);
        return;
      }
      toast.success(`Selected trainer: ${trainer.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not select this trainer.");
    } finally { setSelecting(false); }
  }

  return (
    <article className="flex min-h-[440px] flex-col rounded-2xl border border-[#E6B56B]/20 bg-[#1B101B] p-5 shadow-[0_12px_32px_rgba(0,0,0,0.18)] transition-colors hover:border-[#E6B56B]/40">
      <div className="flex items-start gap-4"><ProfileImage src={trainer.profileImage} name={trainer.name} tint="#E6B56B" /><div className="min-w-0 pt-1"><p className="text-sm font-medium text-[#EDCAEB]/55">{trainer.gender}</p><h2 className="mt-1 line-clamp-2 text-xl font-bold text-[#F7EDF7]">{trainer.name}</h2></div></div>
      <p className="mt-5 text-base font-semibold text-[#E6B56B]">{trainer.specialization}</p>
      <p className="mt-2 text-sm font-medium text-[#EDCAEB]/60">{trainer.experienceYears} years of experience</p>
      <p className="mt-4 line-clamp-4 text-base leading-relaxed text-[#EDCAEB]/75">{trainer.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">{trainer.trainingCategories.map((category) => <span key={category} className="rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-1 text-[11px] text-[#EDCAEB]/70">{category}</span>)}</div>
      <div className="mt-auto min-h-6 pt-3" />
      <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-4">
        <Button onClick={handleSelect} disabled={selecting} className="bg-[#A86F2B] hover:bg-[#BD813B]">{selecting ? "Saving..." : <><UserRoundCheck />Select</>}</Button>
        <Button variant="outline" onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); motionAnimate(event.currentTarget, { scale: [1, 0.88, 1.1, 1] }, { duration: 0.48, ease: "easeOut" }); onChat({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }); }}><MessageCircle />Chat</Button>
      </div>
    </article>
  );
}

function PlayerProfileCard({ player, onChat }: { player: Player; onChat: (origin: { x: number; y: number }) => void }) {
  const [selecting, setSelecting] = useState(false);
  async function handleSelect() {
    if (selecting) return;
    setSelecting(true);
    try {
      const response = await fetchWithAuth(`/api/players/${encodeURIComponent(player.id)}/select`, { method: "POST" });
      const result = await response.json().catch(() => null) as { success?: boolean; message?: string; notificationSent?: boolean } | null;
      if (!response.ok || !result?.success) throw new Error(result?.message || "Could not select this player.");
      if (result.notificationSent === false) {
        toast.warning(`Selected player: ${player.name}. The email notification could not be sent.`);
        return;
      }
      toast.success(`Selected player: ${player.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not select this player.");
    } finally { setSelecting(false); }
  }

  return (
    <article className="flex min-h-[440px] flex-col rounded-2xl border border-[#5EDBEA]/20 bg-[#1B101B] p-5 shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
      <div className="flex items-start gap-4"><ProfileImage src={player.profileImage} name={player.name} tint="#5EDBEA" /><div className="min-w-0 pt-1"><p className="text-sm font-medium text-[#EDCAEB]/55">{player.gender}</p><h2 className="mt-1 line-clamp-2 text-xl font-bold text-[#F7EDF7]">{player.name}</h2></div></div>
      <p className="mt-5 text-base font-semibold text-[#5EDBEA]">{player.primarySport}</p>
      <p className="mt-2 text-sm font-medium text-[#EDCAEB]/60">{player.experienceYears} years · {player.skillLevel}</p>
      <div className="mt-4"><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#EDCAEB]/45">Also interested in</p><div className="flex flex-wrap gap-2">{player.preferredSports.map((sport) => <span key={sport} className="rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-1 text-[11px] text-[#EDCAEB]/70">{sport}</span>)}</div></div>
      <p className="mt-4 line-clamp-4 text-base leading-relaxed text-[#EDCAEB]/75">{player.description}</p>
      <div className="mt-auto min-h-6 pt-3" />
      <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-4">
        <Button onClick={handleSelect} disabled={selecting} className="bg-[#168FA0] hover:bg-[#18A6B8]">{selecting ? "Saving..." : <><UserRoundCheck />Select</>}</Button>
        <Button variant="outline" onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); motionAnimate(event.currentTarget, { scale: [1, 0.88, 1.1, 1] }, { duration: 0.48, ease: "easeOut" }); onChat({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }); }}><MessageCircle />Chat</Button>
      </div>
    </article>
  );
}
