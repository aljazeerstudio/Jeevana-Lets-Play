"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageLoading, AppPageShell } from "@/components/AppPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthenticatedDisplayName } from "@/hooks/useAuthenticatedDisplayName";
import { fetchWithAuth } from "@/lib/api";
import { UserAvatar } from "@/components/UserAvatar";
import type { TrainerMessage } from "@/lib/people";

interface ConversationResponse {
  success: boolean;
  message?: string;
  trainer?: { id: string; name: string; gender: string; profileImage: string | null; specialization: string };
  messages?: TrainerMessage[];
}

export function TrainerChatPage({ trainerId }: { trainerId: string }) {
  const { displayName, loading } = useAuthenticatedDisplayName();
  const [trainer, setTrainer] = useState<ConversationResponse["trainer"]>(undefined);
  const [messages, setMessages] = useState<TrainerMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loadingChat, setLoadingChat] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchWithAuth(`/api/trainers/${encodeURIComponent(trainerId)}/conversation`)
      .then(async (response) => {
        const result = await response.json().catch(() => null) as ConversationResponse | null;
        if (!response.ok || !result?.success || !result.trainer) throw new Error(result?.message || "Could not load this conversation.");
        if (!cancelled) { setTrainer(result.trainer); setMessages(result.messages ?? []); }
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load this conversation."); })
      .finally(() => { if (!cancelled) setLoadingChat(false); });
    return () => { cancelled = true; };
  }, [trainerId]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    try {
      // Stateless chat: keep only this page session's recent bot replies in
      // memory (latest first) for the rule engine; nothing is stored in DB.
      const recentReplies = messages
        .filter((item) => item.senderType === "trainer")
        .slice(-8)
        .reverse()
        .map((item) => item.message);
      const response = await fetchWithAuth(`/api/trainers/${encodeURIComponent(trainerId)}/messages`, { method: "POST", body: JSON.stringify({ message, recentReplies }) });
      const result = await response.json().catch(() => null) as ConversationResponse | null;
      if (!response.ok || !result?.success) throw new Error(result?.message || "Could not send message.");
      setMessages((current) => [...current, ...(result.messages ?? [])]);
      setDraft("");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send message.");
    } finally { setSending(false); }
  }

  if (loading || !displayName) return <AppPageLoading label="Loading trainer chat..." />;

  return (
    <AppPageShell scrollable>
      <AppNavbar displayName={displayName} />
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8">
        <Link href="/book/trainer" className="mb-4 inline-flex w-fit items-center gap-2 text-base text-[#EDCAEB]/65 transition hover:text-white"><ArrowLeft className="size-4" />Back to trainers</Link>
        <section className="flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B101B] shadow-[0_16px_48px_rgba(0,0,0,0.22)]">
          <header className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-4 sm:px-6">
            <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E6B56B]/25 bg-[#120A13]">
              <UserAvatar name={trainer?.name ?? "Trainer"} imageUrl={trainer?.profileImage} className="h-full w-full" letterClassName="text-xl font-bold text-[#EDCAEB]/80" />
            </div>
            <div className="min-w-0"><h1 className="truncate font-bold text-[#F7EDF7]">{loadingChat ? "Loading trainer..." : trainer?.name ?? "Trainer chat"}</h1><p className="truncate text-sm text-[#EDCAEB]/60">{trainer?.specialization ?? "Trainer conversation"}</p><p className="truncate text-[10px] leading-tight text-[#EDCAEB]/45">Automated assistant — rule-based replies, not the trainer replying live</p></div>
          </header>
          <div ref={listRef} className="flex min-h-[360px] flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {loadingChat ? <p className="m-auto text-base text-[#EDCAEB]/55">Loading conversation...</p> : error && !trainer ? <p role="alert" className="m-auto text-base text-[#FFB8C1]">{error}</p> : messages.length === 0 ? <p className="m-auto max-w-sm text-center text-base leading-relaxed text-[#EDCAEB]/55">Start a conversation with {trainer?.name} about {trainer?.specialization.toLowerCase()}.</p> : messages.map((message) => <div key={message.id} className={`max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed sm:max-w-[72%] ${message.senderType === "user" ? "ml-auto rounded-br-md bg-[#AE42AD] text-white" : "mr-auto rounded-bl-md border border-white/[0.08] bg-[#251A26] text-[#F7EDF7]"}`}><p>{message.message}</p><time className="mt-1 block text-[10px] opacity-55">{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>)}
          </div>
          {error && trainer && <p role="alert" className="px-4 text-sm text-[#FFB8C1]">{error}</p>}
          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-white/[0.08] p-3 sm:p-4">
            <Input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} placeholder="Write a message..." aria-label="Message" disabled={!trainer || loadingChat || sending} className="flex-1" />
            <Button type="submit" size="icon" aria-label="Send message" disabled={!trainer || !draft.trim() || sending} className="shrink-0"><Send className="size-4" /></Button>
          </form>
        </section>
      </main>
    </AppPageShell>
  );
}
