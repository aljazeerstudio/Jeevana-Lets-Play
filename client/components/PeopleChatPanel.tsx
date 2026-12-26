"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { interpolate } from "flubber";
import { Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchWithAuth } from "@/lib/api";
import { UserAvatar } from "@/components/UserAvatar";

const GENIE_DOT = "M .49 .5 C .49 .492 .496 .49 .5 .49 C .504 .49 .51 .492 .51 .5 C .51 .508 .504 .51 .5 .51 C .496 .51 .49 .508 .49 .5 Z";
const GENIE_RIBBON = "M 0 .3 C .26 .06 .74 .54 1 .3 C .78 .43 .78 .57 1 .7 C .74 .46 .26 .94 0 .7 C .22 .57 .22 .43 0 .3 Z";
const GENIE_FULL = "M 0 0 C .33 0 .67 0 1 0 C 1 .33 1 .67 1 1 C .67 1 .33 1 0 1 C 0 .67 0 .33 0 0 Z";
const GENIE_TOP = "M 0 0 C .33 0 .67 0 1 0 C 1 .18 1 .37 1 .56 C .67 .53 .33 .53 0 .56 C 0 .37 0 .18 0 0 Z";
const OPEN_DOT_TO_RIBBON = interpolate(GENIE_DOT, GENIE_RIBBON, { maxSegmentLength: 0.035 });
const OPEN_RIBBON_TO_FULL = interpolate(GENIE_RIBBON, GENIE_FULL, { maxSegmentLength: 0.035 });
const CLOSE_FULL_TO_TOP = interpolate(GENIE_FULL, GENIE_TOP, { maxSegmentLength: 0.035 });
const CLOSE_TOP_TO_DOT = interpolate(GENIE_TOP, GENIE_DOT, { maxSegmentLength: 0.035 });

function openingGeniePath(progress: number): string {
  return progress < 0.5 ? OPEN_DOT_TO_RIBBON(progress * 2) : OPEN_RIBBON_TO_FULL((progress - 0.5) * 2);
}

function closingGeniePath(progress: number): string {
  return progress < 0.5 ? CLOSE_FULL_TO_TOP(progress * 2) : CLOSE_TOP_TO_DOT((progress - 0.5) * 2);
}

export interface PeopleChatTarget {
  kind: "trainer" | "player";
  id: string;
  name: string;
  image: string | null;
  subtitle: string;
  origin: { x: number; y: number };
}

interface ChatMessage {
  id: string;
  senderType: "user" | "trainer" | "player";
  message: string;
  createdAt: string;
}

export function PeopleChatPanel({ target, onClose }: {
  target: PeopleChatTarget;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const reduceMotion = useReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const openAnimationRef = useRef<{ stop: () => void } | null>(null);
  const closeStartedRef = useRef(false);
  const openProgress = useMotionValue(0);
  const closeProgress = useMotionValue(0);
  const openPath = useTransform(openProgress, openingGeniePath);
  const closePath = useTransform(closeProgress, closingGeniePath);
  const clipId = `people-chat-genie-${useId().replace(/:/g, "")}`;
  const duration = reduceMotion ? 0.12 : 0.46;
  const basePath = `/api/${target.kind === "trainer" ? "trainers" : "players"}/${encodeURIComponent(target.id)}`;

  useEffect(() => {
    const controls = animate(openProgress, 1, { duration, ease: [0.22, 0.78, 0.24, 1] });
    openAnimationRef.current = controls;
    return () => controls.stop();
  }, [duration, openProgress]);

  useEffect(() => {
    let cancelled = false;
    // A newly opened panel should always load the latest conversation from the API.
    fetchWithAuth(`${basePath}/conversation`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null) as { success?: boolean; message?: string; messages?: ChatMessage[] } | null;
        if (!response.ok || !result?.success) throw new Error(result?.message || "Could not load this chat.");
        if (!cancelled) setMessages(result.messages ?? []);
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load this chat."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [basePath]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);

  async function closeChat() {
    if (closeStartedRef.current) return;
    closeStartedRef.current = true;
    openAnimationRef.current?.stop();
    setClosing(true);
    const controls = animate(closeProgress, 1, { duration, ease: [0.22, 0.78, 0.24, 1] });
    await controls.finished;
    onClose();
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true); setError("");
    try {
      // Conversations are not stored server-side: the panel keeps the last
      // bot replies in memory (latest first) so the rule engine can avoid
      // repeats and understand context within this open session only.
      const botSender = target.kind === "trainer" ? "trainer" : "player";
      const recentReplies = messages
        .filter((item) => item.senderType === botSender)
        .slice(-8)
        .reverse()
        .map((item) => item.message);
      const response = await fetchWithAuth(`${basePath}/messages`, { method: "POST", body: JSON.stringify({ message, recentReplies }) });
      const result = await response.json().catch(() => null) as { success?: boolean; message?: string; messages?: ChatMessage[] } | null;
      if (!response.ok || !result?.success) throw new Error(result?.message || "Could not send your message.");
      setMessages((current) => [...current, ...(result.messages ?? [])]);
      setDraft("");
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Could not send your message."); }
    finally { setSending(false); }
  }

  const panelWidth = typeof window === "undefined" ? 440 : Math.min(440, window.innerWidth - 32);
  const panelHeight = typeof window === "undefined" ? 680 : Math.min(760, window.innerHeight - 120);
  const transformOrigin = typeof window === "undefined" ? "50% 50%" : `${target.origin.x - (window.innerWidth - 24 - panelWidth)}px ${target.origin.y - (window.innerHeight - 24 - panelHeight)}px`;

  return <motion.aside
      ref={panelRef}
      initial={reduceMotion ? false : { opacity: 0.94, scaleX: 0.12, scaleY: 0.12, skewX: 5 }}
      animate={closing ? { opacity: 0.96, scaleX: 0.12, scaleY: 0.12, skewX: 9 } : { opacity: 1, scaleX: 1, scaleY: 1, skewX: 0 }}
      transition={{ duration, ease: [0.22, 0.78, 0.24, 1] }}
      style={{ transformOrigin, clipPath: `url(#${clipId})` }}
      aria-label={`Chat with ${target.name}`}
      className={`fixed bottom-6 right-6 z-[70] flex h-[calc(100dvh-120px)] max-h-[760px] w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-[#1B101B] shadow-[0_28px_90px_rgba(0,0,0,0.65)] will-change-transform ${target.kind === "trainer" ? "border-[#E6B56B]/35" : "border-[#5EDBEA]/35"}`}
    >
      <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden"><defs><clipPath id={clipId} clipPathUnits="objectBoundingBox"><motion.path d={closing ? closePath : openPath} /></clipPath></defs></svg>
      <header className="flex shrink-0 items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
        <div className={`flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#120A13] ${target.kind === "trainer" ? "border-[#E6B56B]/30" : "border-[#5EDBEA]/30"}`}>
          <UserAvatar name={target.name} imageUrl={target.image} className="h-full w-full" letterClassName="text-lg font-bold text-[#EDCAEB]/80" />
        </div>
        <div className="min-w-0 flex-1"><h2 className="truncate text-base font-bold text-[#F7EDF7]">{target.name}</h2><p className="truncate text-sm text-[#EDCAEB]/55">{target.subtitle}</p><p className="truncate text-[10px] leading-tight text-[#EDCAEB]/45">Automated assistant — rule-based replies, not {target.name} replying live</p></div>
        <Button variant="ghost" size="icon" type="button" aria-label="Close chat" onClick={() => void closeChat()} className="size-8 text-[#EDCAEB]/70"><X /></Button>
      </header>
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3.5" aria-live="polite">
        {loading ? <p className="m-auto text-sm text-[#EDCAEB]/55">Loading conversation…</p> : messages.length === 0 ? <p className="m-auto max-w-[250px] text-center text-sm leading-relaxed text-[#EDCAEB]/55">Say hello to {target.name} and start a conversation.</p> : messages.map((item) => <div key={item.id} className={`max-w-[88%] rounded-2xl px-4 py-3 text-base leading-relaxed ${item.senderType === "user" ? "ml-auto rounded-br-md bg-[#AE42AD] text-white" : "mr-auto rounded-bl-md border border-white/[0.08] bg-[#251A26] text-[#F7EDF7]"}`}><p>{item.message}</p><time className="mt-1 block text-[9px] opacity-55">{new Date(item.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>)}
        {error && <p role="alert" className="text-sm text-[#FFB8C1]">{error}</p>}
      </div>
      <form onSubmit={sendMessage} onClick={(event) => event.stopPropagation()} className="flex shrink-0 items-center gap-2 border-t border-white/[0.08] p-3">
        <Input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} placeholder="Write a message…" aria-label="Message" disabled={loading || sending} className="h-11 flex-1 text-base" />
        <Button type="submit" size="icon" aria-label="Send message" disabled={!draft.trim() || sending || loading} className="size-10 shrink-0"><Send className="size-4" /></Button>
      </form>
    </motion.aside>;
}
