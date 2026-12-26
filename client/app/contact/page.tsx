"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  BadgeCheck,
  LifeBuoy,
  Lightbulb,
  LoaderCircle,
  Mail,
  MessageSquareText,
  Send,
  ShieldCheck,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageLoading, AppPageShell } from "@/components/AppPageShell";
import { useAuthenticatedDisplayName } from "@/hooks/useAuthenticatedDisplayName";
import { fetchWithAuth } from "@/lib/api";

/* ---------------------------------- types ---------------------------------- */

type SubjectCode = "GENERAL_ENQUIRY" | "SUPPORT" | "FEEDBACK" | "COMPLAINT";

const SUBJECTS: Array<{ code: SubjectCode; label: string }> = [
  { code: "GENERAL_ENQUIRY", label: "General Enquiry" },
  { code: "SUPPORT", label: "Support" },
  { code: "FEEDBACK", label: "Feedback" },
  { code: "COMPLAINT", label: "Complaint" },
];

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;

interface Channel {
  icon: LucideIcon;
  title: string;
  description: string;
  subject: SubjectCode;
  accent: string;
  detail: string;
}

const CHANNELS: Channel[] = [
  {
    icon: Mail,
    title: "Email Us",
    description: "A general question or anything else on your mind.",
    subject: "GENERAL_ENQUIRY",
    accent: "#5EDBEA",
    detail: SUPPORT_EMAIL ?? "Send us a message below — it lands in our support inbox.",
  },
  {
    icon: LifeBuoy,
    title: "Support",
    description: "Help with bookings, trainers, players or technical issues.",
    subject: "SUPPORT",
    accent: "#D585D0",
    detail: "Tell us what happened and we'll reply to your email.",
  },
  {
    icon: Lightbulb,
    title: "Feedback",
    description: "Share suggestions and improvements for Let's Play.",
    subject: "FEEDBACK",
    accent: "#E6B56B",
    detail: "Ideas and impressions — all of it helps us improve.",
  },
];

const wordContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } },
};

const wordReveal: Variants = {
  hidden: { y: "115%" },
  show: { y: "0%", transition: { type: "spring", stiffness: 120, damping: 20 } },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 90, damping: 20 } },
};

const viewportOnce = { once: true, margin: "-60px" } as const;

/* --------------------------------- fields ---------------------------------- */

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EDCAEB]/70"
      >
        {label} <span className="text-[#D585D0]">*</span>
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-[#FFB8C1]">
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3 text-base text-[#F7EDF7] placeholder:text-[#EDCAEB]/35 outline-none transition focus:border-[#D585D0]/60 focus:ring-2 focus:ring-[#D585D0]/25 disabled:opacity-60";

/* ----------------------------------- page ----------------------------------- */

export default function ContactPage() {
  const { displayName, loading } = useAuthenticatedDisplayName();
  const reduceMotion = useReducedMotion();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState<SubjectCode>("GENERAL_ENQUIRY");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot — must stay empty
  const [errors, setErrors] = useState<{ name?: string; email?: string; message?: string }>({});
  const [submitState, setSubmitState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);

  // Prefill name/email from the signed-in user's profile (once, without
  // overwriting anything they have already typed).
  useEffect(() => {
    let cancelled = false;
    fetchWithAuth("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as {
          user?: { username?: string; email?: string | null };
        };
        if (cancelled) return;
        if (data.user?.username) setName((prev) => prev || data.user!.username!);
        if (data.user?.email) setEmail((prev) => prev || data.user!.email!);
      })
      .catch(() => {
        // Prefill is a convenience only; the form works without it.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || !displayName) {
    return <AppPageLoading label="Loading Contact Us..." />;
  }

  function chooseChannel(channel: Channel) {
    setSubject(channel.subject);
    setErrors({});
    document.getElementById("contact-form")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
    window.setTimeout(() => nameInputRef.current?.focus({ preventScroll: true }), reduceMotion ? 0 : 500);
  }

  function validate() {
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Please enter your name.";
    else if (name.trim().length > 100) next.name = "Name must be up to 100 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Please enter a valid email address.";
    if (!message.trim()) next.message = "Please write a message.";
    else if (message.trim().length > 4000) next.message = "Message must be up to 4000 characters.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitState === "sending" || submitState === "success") return;
    if (!validate()) return;

    setSubmitState("sending");
    setErrorMessage(null);

    try {
      const response = await fetchWithAuth("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject,
          message: message.trim(),
          website,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        emailSent?: boolean;
      } | null;

      if (!response.ok || !data?.success) {
        throw new Error(data?.message || "Unable to send your message right now. Please try again.");
      }

      setEmailSent(Boolean(data.emailSent));
      setSubmitState("success");
    } catch (error) {
      setSubmitState("error");
      setErrorMessage(
        error instanceof Error && error.message !== "AUTH_REQUIRED"
          ? error.message
          : "Unable to send your message right now. Please try again."
      );
    }
  }

  function resetForm() {
    setMessage("");
    setWebsite("");
    setSubject("GENERAL_ENQUIRY");
    setErrors({});
    setErrorMessage(null);
    setEmailSent(false);
    setSubmitState("idle");
  }

  const sending = submitState === "sending";
  const subjectLabel = SUBJECTS.find((item) => item.code === subject)?.label ?? "General Enquiry";

  return (
    <AppPageShell scrollable>
      <AppNavbar displayName={displayName} />

      <main className="relative z-10 w-full flex-1">
        {/* floodlight glows (the page shell already draws the pitch lines) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden">
          <motion.div
            className="absolute -top-24 left-[6%] h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(255,227,163,0.14),transparent)] blur-2xl"
            animate={reduceMotion ? undefined : { opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute -top-24 right-[6%] h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(255,227,163,0.12),transparent)] blur-2xl"
            animate={reduceMotion ? undefined : { opacity: [1, 0.75, 1] }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1.2 }}
          />
          <span className="absolute left-[10%] top-5 h-2.5 w-16 -rotate-6 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
          <span className="absolute right-[10%] top-5 h-2.5 w-16 rotate-6 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
        </div>

        {/* ------------------------------------ hero ------------------------------------ */}
        <section className="relative w-full px-4 pb-10 pt-16 sm:px-8 lg:px-12 xl:px-16">
          <motion.div variants={wordContainer} initial="hidden" animate="show">
            <motion.p variants={fadeUp} className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D585D0]">
              Get in Touch
            </motion.p>
            <h1 className="mt-4 max-w-4xl text-5xl font-bold leading-[1.04] tracking-[-0.03em] text-[#F7EDF7] sm:text-6xl xl:text-7xl">
              {["Let's", "Start", "a", "Conversation."].map((word, index, arr) => (
                <span key={`${word}-${index}`} className="inline-block overflow-hidden pb-2 align-bottom">
                  <motion.span
                    variants={wordReveal}
                    className={`inline-block ${
                      word === "Conversation."
                        ? "font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent"
                        : ""
                    }`}
                  >
                    {word}
                    {index < arr.length - 1 ? "\u00A0" : ""}
                  </motion.span>
                </span>
              ))}
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, type: "spring", stiffness: 90, damping: 20 }}
            className="mt-5 max-w-2xl text-lg leading-relaxed text-[#EDCAEB]/75 sm:text-xl"
          >
            Have a question, suggestion, or need assistance? We&apos;d love to hear from you.
            Reach out to us and we&apos;ll do our best to help.
          </motion.p>
        </section>

        {/* ------------------------------ contact channels ------------------------------ */}
        <section aria-label="Ways to reach us" className="relative w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={viewportOnce}
            transition={{ staggerChildren: 0.12 }}
            className="grid w-full gap-5 md:grid-cols-3"
          >
            {CHANNELS.map((channel) => {
              const Icon = channel.icon;
              const isEmailCard = channel.subject === "GENERAL_ENQUIRY";
              return (
                <motion.button
                  key={channel.title}
                  type="button"
                  variants={fadeUp}
                  whileHover={reduceMotion ? undefined : { y: -6, scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => chooseChannel(channel)}
                  className="group relative overflow-hidden rounded-[26px] border bg-[#1B101B]/85 p-6 text-left backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  style={{ borderColor: `${channel.accent}40` }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -right-10 -top-10 size-32 rounded-full opacity-20 blur-3xl transition-opacity duration-300 group-hover:opacity-45"
                    style={{ backgroundColor: channel.accent }}
                  />
                  <motion.span
                    whileHover={reduceMotion ? undefined : { rotate: -8, scale: 1.12 }}
                    transition={{ type: "spring", stiffness: 300, damping: 16 }}
                    className="relative flex size-12 items-center justify-center rounded-2xl border"
                    style={{
                      borderColor: `${channel.accent}55`,
                      backgroundColor: `${channel.accent}1A`,
                      color: channel.accent,
                    }}
                  >
                    <Icon className="size-6" aria-hidden="true" />
                  </motion.span>
                  <h2 className="relative mt-5 text-xl font-bold text-[#F7EDF7]">{channel.title}</h2>
                  <p className="relative mt-2 text-base leading-relaxed text-[#EDCAEB]/70">{channel.description}</p>
                  <p className="relative mt-4 break-all text-base font-semibold" style={{ color: channel.accent, wordBreak: "break-all" }}>
                    {isEmailCard && SUPPORT_EMAIL ? SUPPORT_EMAIL : channel.detail}
                  </p>
                  <p className="relative mt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#EDCAEB]/45 transition-colors group-hover:text-white/80">
                    Tap to choose this subject ↓
                  </p>
                </motion.button>
              );
            })}
          </motion.div>
        </section>

        {/* ----------------------------------- the form ----------------------------------- */}
        <section
          id="contact-form"
          aria-label="Send us a message"
          className="relative w-full scroll-mt-28 px-4 pb-24 pt-14 sm:px-8 lg:px-12 xl:px-16"
        >
          <div className="grid w-full gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            {/* left rail */}
            <motion.div
              initial={{ opacity: 0, x: -36 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={viewportOnce}
              transition={{ type: "spring", stiffness: 85, damping: 20 }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D585D0]">We reply by email</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-4xl">
                Send Us a{" "}
                <em className="font-display italic text-[#D585D0]">Message</em>
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[#EDCAEB]/70 sm:text-lg">
                Fill in the form and your message is saved and emailed straight to our support
                inbox. Include anything that helps us understand — a booking, a trainer or a
                player name, what happened, and what you&apos;d like instead.
              </p>
              <ul className="mt-7 space-y-4">
                {[
                  { icon: Mail, text: "We reply to the email address you provide below." },
                  { icon: ShieldCheck, text: "Your details are only used to respond to this message." },
                  { icon: MessageSquareText, text: "Questions, suggestions, complaints and technical issues all belong here." },
                ].map((point) => {
                  const PointIcon = point.icon;
                  return (
                    <li key={point.text} className="flex max-w-md items-start gap-3 text-base leading-relaxed text-[#EDCAEB]/75">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#D585D0]/40 bg-[#AE42AD]/12 text-[#D585D0]">
                        <PointIcon className="size-4" aria-hidden="true" />
                      </span>
                      {point.text}
                    </li>
                  );
                })}
              </ul>
            </motion.div>

            {/* form / success card */}
            <motion.div
              initial={{ opacity: 0, x: 36 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={viewportOnce}
              transition={{ type: "spring", stiffness: 85, damping: 20 }}
              className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#1B101B]/85 p-6 backdrop-blur-md sm:p-8"
            >
              <AnimatePresence mode="wait">
                {submitState === "success" ? (
                  <motion.div
                    key="success"
                    role="status"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 160, damping: 22 }}
                    className="flex min-h-[420px] flex-col items-center justify-center py-10 text-center"
                  >
                    <motion.span
                      initial={{ scale: 0, rotate: -30 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 220, damping: 15, delay: 0.1 }}
                      className="flex size-20 items-center justify-center rounded-full border border-[#7DE3A1]/45 bg-[#7DE3A1]/12 text-[#7DE3A1] shadow-[0_0_44px_rgba(125,227,161,0.3)]"
                    >
                      <BadgeCheck className="size-10" aria-hidden="true" />
                    </motion.span>
                    <h3 className="mt-7 text-2xl font-bold text-[#F7EDF7]">Message sent!</h3>
                    <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-[#EDCAEB]/75">
                      Thanks{name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ""} — your{" "}
                      <em className="font-display italic text-[#D585D0]">{subjectLabel.toLowerCase()}</em>{" "}
                      message has been received
                      {emailSent ? " and emailed to our support inbox" : ""}. We&apos;ll reply to{" "}
                      <span className="break-all font-semibold text-white">{email.trim()}</span>.
                    </p>
                    <motion.button
                      type="button"
                      whileHover={reduceMotion ? undefined : { scale: 1.04 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={resetForm}
                      className="mt-8 inline-flex h-11 items-center rounded-full border border-white/20 bg-white/[0.04] px-6 text-base font-semibold text-white transition hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
                    >
                      Send another message
                    </motion.button>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleSubmit}
                    noValidate
                  >
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="Your Name" htmlFor="contact-name" error={errors.name}>
                        <input
                          ref={nameInputRef}
                          id="contact-name"
                          type="text"
                          autoComplete="name"
                          maxLength={100}
                          placeholder="e.g. Alex Morgan"
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          disabled={sending}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Email Address" htmlFor="contact-email" error={errors.email}>
                        <input
                          id="contact-email"
                          type="email"
                          autoComplete="email"
                          maxLength={254}
                          placeholder="you@example.com"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          disabled={sending}
                          className={inputClass}
                        />
                      </Field>
                    </div>

                    <fieldset className="mt-6">
                      <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EDCAEB]/70">
                        Subject <span className="text-[#D585D0]">*</span>
                      </legend>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Subject">
                        {SUBJECTS.map((option) => {
                          const selected = option.code === subject;
                          return (
                            <button
                              key={option.code}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={sending}
                              onClick={() => setSubject(option.code)}
                              className={`relative overflow-hidden rounded-full border px-4 py-2 text-sm font-semibold uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                                selected
                                  ? "border-transparent text-white"
                                  : "border-white/15 bg-white/[0.03] text-[#EDCAEB]/60 hover:border-white/35 hover:text-white"
                              }`}
                            >
                              {selected && (
                                <motion.span
                                  layoutId="contact-subject-pill"
                                  aria-hidden="true"
                                  className="absolute inset-0 bg-gradient-to-r from-[#AE42AD] to-[#792B75]"
                                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 28 }}
                                />
                              )}
                              <span className="relative">{option.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div className="mt-6">
                      <Field label="Message" htmlFor="contact-message" error={errors.message}>
                        <textarea
                          id="contact-message"
                          rows={6}
                          maxLength={4000}
                          placeholder="Tell us what's on your mind…"
                          value={message}
                          onChange={(event) => setMessage(event.target.value)}
                          disabled={sending}
                          className={`${inputClass} resize-y leading-relaxed`}
                        />
                      </Field>
                      <p className="mt-1.5 text-right text-[11px] text-[#EDCAEB]/45">
                        {message.length}/4000
                      </p>
                    </div>

                    {/* honeypot — hidden from humans, catches bots */}
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                      className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden opacity-0"
                    />

                    {submitState === "error" && errorMessage && (
                      <motion.p
                        role="alert"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#FF8F9E]/30 bg-[#FF8F9E]/10 px-4 py-3 text-sm leading-relaxed text-[#FFC3CB]"
                      >
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        {errorMessage}
                      </motion.p>
                    )}

                    <motion.button
                      type="submit"
                      disabled={sending}
                      whileHover={sending ? undefined : { scale: 1.02 }}
                      whileTap={sending ? undefined : { scale: 0.98 }}
                      className="group relative mt-2 inline-flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-full border border-[#D585D0]/45 bg-gradient-to-r from-[#AE42AD]/40 to-[#792B75]/40 px-7 text-base font-bold text-white shadow-[0_16px_44px_rgba(174,66,173,0.35)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60 disabled:cursor-wait disabled:opacity-80 sm:w-auto"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]"
                      />
                      {sending ? (
                        <>
                          <LoaderCircle className="relative size-5 animate-spin" aria-hidden="true" />
                          <span className="relative">Sending…</span>
                        </>
                      ) : (
                        <>
                          <span className="relative">Send Message</span>
                          <Send className="relative size-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5" aria-hidden="true" />
                        </>
                      )}
                    </motion.button>
                    <p className="mt-3 text-[11px] leading-relaxed text-[#EDCAEB]/45">
                      By sending, you agree we may reply to the email you provide. Your message
                      is saved securely and emailed to our support inbox.
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        </section>
      </main>
    </AppPageShell>
  );
}
