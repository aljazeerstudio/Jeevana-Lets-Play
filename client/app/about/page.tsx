"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type Variants,
} from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Dumbbell,
  Eye,
  MapPin,
  MoveHorizontal,
  Sparkles,
  Target,
  Trophy,
  Users,
  Volleyball,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageShell } from "@/components/AppPageShell";

/* ---------------------------------- data ---------------------------------- */

const HERO_CHIPS: Array<{ icon: LucideIcon; label: string; className: string; delay: number }> = [
  { icon: MapPin, label: "Nearby courts & gyms", className: "right-[4%] top-[16%]", delay: 0 },
  { icon: Dumbbell, label: "Train with guidance", className: "right-[15%] top-[46%]", delay: 1.2 },
  { icon: Users, label: "Find your team", className: "right-[5%] bottom-[18%]", delay: 2 },
  { icon: Trophy, label: "Just play", className: "right-[20%] bottom-[6%]", delay: 0.6 },
];

/**
 * Hero visual photo: the neon sports image kept in `public/photos/`
 * as `image-about.jpg`. Swap this single path to change the hero frame.
 */
const HERO_PHOTO = "/photos/image-about.jpg";

const SERVICE_OVERVIEW: Array<{
  title: string;
  description: string;
  href: string;
  image: string;
  accent: string;
}> = [
  {
    title: "Find Your Gym",
    description: "Discover nearby fitness centres and explore their facilities.",
    href: "/book/gym",
    image: "/dashboard-images/gym-images/gym1.jpg",
    accent: "#B6E879",
  },
  {
    title: "Book a Court",
    description: "Explore sports courts and find places to play.",
    href: "/book/court",
    image: "/dashboard-images/court-images/court1.jpg",
    accent: "#FF9A5A",
  },
  {
    title: "Find a Trainer",
    description: "Discover trainers and connect with them.",
    href: "/book/trainer",
    image: "/dashboard-images/trainer-images/trainer1.jpg",
    accent: "#E6B56B",
  },
  {
    title: "Find Your Players",
    description: "Connect with people who share your sporting interests.",
    href: "/find-player",
    image: "/dashboard-images/player-images/player1.jpg",
    accent: "#5EDBEA",
  },
];

const HOW_IT_WORKS: Array<{ title: string; description: string; accent: string }> = [
  {
    title: "Create Your Account",
    description: "Register and set up your profile to get started.",
    accent: "#D585D0",
  },
  {
    title: "Discover Your Opportunities",
    description: "Explore nearby facilities, trainers, and other players.",
    accent: "#FF9A5A",
  },
  {
    title: "Connect and Play",
    description: "Choose your sporting activity and start connecting with the sporting community.",
    accent: "#5EDBEA",
  },
];

/** Only sports actually present in our facility/player data. */
const SPORT_TILES: Array<{ name: string; image: string; icon: LucideIcon; accent: string }> = [
  { name: "Badminton", image: "/Book-court-images/badminton-image1.jpg", icon: Zap, accent: "#5EDBEA" },
  { name: "Cricket", image: "/Book-court-images/cricket-image1.jpg", icon: Target, accent: "#FF9A5A" },
  { name: "Football", image: "/Book-court-images/football-image.jpg", icon: Volleyball, accent: "#B6E879" },
];

const STORY_SECTIONS: Array<{
  number: string;
  eyebrow: string;
  title: string;
  body: string[];
  icon: LucideIcon;
  accent: string;
}> = [
  {
    number: "01",
    eyebrow: "Our Story",
    title: "Why We Started",
    body: [
      "Finding the right place to play, a suitable trainer, or people to play with can sometimes be difficult. We wanted to bring these opportunities together in one platform.",
      "Let's Play aims to simplify the way people discover sports opportunities and connect with their local sporting community.",
    ],
    icon: BookOpen,
    accent: "#D585D0",
  },
  {
    number: "02",
    eyebrow: "Our Mission",
    title: "Making Sports Accessible to Everyone",
    body: [
      "Our mission is to make discovering and participating in sports easier by connecting individuals with nearby facilities, trainers, and fellow players.",
    ],
    icon: Target,
    accent: "#A99AFF",
  },
  {
    number: "03",
    eyebrow: "Our Vision",
    title: "A More Connected Sporting Community",
    body: [
      "We envision a community where finding a place to play, learning a new sport, and meeting fellow sports enthusiasts becomes simple and accessible.",
    ],
    icon: Eye,
    accent: "#5EDBEA",
  },
];

const VALUES: Array<{
  image: string;
  title: string;
  description: string;
  accent: string;
}> = [
  {
    image: "/dashboard-images/court-images/court1.jpg",
    title: "Accessibility",
    description: "Making sports opportunities easier to discover.",
    accent: "#5EDBEA",
  },
  {
    image: "/dashboard-images/player-images/player1.jpg",
    title: "Community",
    description: "Connecting people through shared interests.",
    accent: "#D585D0",
  },
  {
    image: "/dashboard-images/gym-images/gym1.jpg",
    title: "Wellness",
    description: "Encouraging active and healthy lifestyles.",
    accent: "#7DE3A1",
  },
  {
    image: "/dashboard-images/trainer-images/trainer1.jpg",
    title: "Convenience",
    description: "Bringing sports-related opportunities together.",
    accent: "#E6B56B",
  },
];

/* -------------------------------- animations ------------------------------- */

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 90, damping: 20 } },
};

const viewportOnce = { once: true, margin: "-80px" } as const;

/* --------------------------------- pieces ---------------------------------- */

function Eyebrow({ children, accent = "#D585D0" }: { children: ReactNode; accent?: string }) {
  // A span (not a <p>) so the eyebrow stays valid wherever it is placed.
  return (
    <span
      className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em]"
      style={{ color: accent }}
    >
      <Sparkles className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

function ValueCard({ value, index }: { value: (typeof VALUES)[number]; index: number }) {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  return (
    <motion.article
      variants={fadeUp}
      whileHover={{ y: -8, scale: 1.03, rotate: index % 2 === 0 ? -0.6 : 0.6 }}
      transition={{ type: "spring", stiffness: 240, damping: 20 }}
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setSpot({ x: event.clientX - rect.left, y: event.clientY - rect.top });
      }}
      onMouseLeave={() => setSpot(null)}
      className="group relative overflow-hidden rounded-[26px] border bg-[#1B101B]/80 p-6 backdrop-blur-md"
      style={{ borderColor: `${value.accent}38` }}
    >
      {/* cursor spotlight that follows the mouse inside the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: spot
            ? `radial-gradient(240px circle at ${spot.x}px ${spot.y}px, ${value.accent}30, transparent 70%)`
            : undefined,
        }}
      />
      <motion.span
        aria-hidden="true"
        className="absolute -right-8 -top-8 size-28 rounded-full opacity-20 blur-2xl transition-opacity duration-300 group-hover:opacity-45"
        style={{ backgroundColor: value.accent }}
      />
      <span
        className="relative block size-16 overflow-hidden rounded-2xl border shadow-[0_14px_36px_rgba(0,0,0,0.4)]"
        style={{ borderColor: `${value.accent}55` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={value.image}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
      </span>
      <h3 className="relative mt-5 text-xl font-bold text-[#F7EDF7]">{value.title}</h3>
      <p className="relative mt-2 text-base leading-relaxed text-[#EDCAEB]/70">{value.description}</p>
    </motion.article>
  );
}

/* --------------------------- how it works (child) --------------------------- */
/**
 * Owns its scroll-target ref so the drawing path + travelling dot are
 * scrubbed by this section's own scroll progress.
 */
function HowItWorks() {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start 78%", "end 45%"] });
  const pathScaleX = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  const dotLeft = useTransform(scrollYProgress, [0, 1], ["4%", "96%"]);

  return (
    <section ref={sectionRef} aria-label="How it works" className="relative w-full px-4 py-16 sm:px-6 sm:py-24 lg:px-10 xl:px-14">
      <motion.div
        initial={{ opacity: 0, y: 32 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={viewportOnce}
        transition={{ type: "spring", stiffness: 90, damping: 20 }}
      >
        <Eyebrow>How It Works</Eyebrow>
        <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-5xl">
          Getting Started Is{" "}
          <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
            Simple.
          </em>
        </h2>
      </motion.div>

      {/* travelling path with a ball/dot scrubbed by scroll progress */}
      <div aria-hidden="true" className="relative mt-12 hidden h-16 md:block">
        <svg viewBox="0 0 1000 64" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M0 34 C 220 6, 420 58, 640 30 C 780 14, 900 44, 1000 28" fill="none" stroke="rgba(247,237,247,0.12)" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <motion.path
            d="M0 34 C 220 6, 420 58, 640 30 C 780 14, 900 44, 1000 28"
            fill="none"
            stroke="#D585D0"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: reduceMotion ? 1 : pathScaleX }}
          />
        </svg>
        {!reduceMotion && (
          <motion.span
            aria-hidden="true"
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_16px_rgba(213,133,208,0.95)] ring-4 ring-[#D585D0]/30"
            style={{ left: dotLeft }}
          />
        )}
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-3">
        {HOW_IT_WORKS.map((step, index) => {
          return (
            <motion.article
              key={step.title}
              initial={{ opacity: 0, scale: 0.82, rotate: index === 1 ? 2 : -2 }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
              viewport={viewportOnce}
              transition={{ delay: index * 0.16, type: "spring", stiffness: 140, damping: 18 }}
              whileHover={reduceMotion ? undefined : { y: -6 }}
              className="group relative overflow-hidden rounded-[26px] border bg-[#1B101B]/80 p-6 backdrop-blur-md sm:p-7"
              style={{ borderColor: `${step.accent}38` }}
            >
              <span
                aria-hidden="true"
                className="absolute -right-8 -top-8 size-28 rounded-full opacity-20 blur-2xl transition-opacity duration-300 group-hover:opacity-45"
                style={{ backgroundColor: step.accent }}
              />
              <span className="relative flex items-center gap-3">
                <span
                  className="font-display flex size-14 shrink-0 items-center justify-center rounded-full border text-2xl font-bold italic transition-transform duration-300 group-hover:scale-110"
                  style={{ borderColor: `${step.accent}55`, backgroundColor: `${step.accent}14`, color: step.accent }}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  aria-hidden="true"
                  className="h-px flex-1"
                  style={{ background: `linear-gradient(90deg, ${step.accent}66, transparent)` }}
                />
              </span>
              <h3 className="relative mt-5 text-xl font-bold text-[#F7EDF7]">{step.title}</h3>
              <p className="relative mt-2 text-base leading-relaxed text-[#EDCAEB]/70">{step.description}</p>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------- story timeline (child) ------------------------- */
/**
 * Owns the scroll-target ref for the timeline progress line. Rendered only
 * after the auth loading state, so the target element always exists when
 * useScroll reads it (calling useScroll({ target }) in the page component
 * throws "Target ref is defined but not hydrated" during loading renders).
 */
function StoryTimeline() {
  const reduceMotion = useReducedMotion();
  const storyRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: storyProgress } = useScroll({
    target: storyRef,
    offset: ["start 75%", "end 55%"],
  });
  const storyLineScale = useSpring(storyProgress, { stiffness: 90, damping: 24 });

  return (
        <section id="story" ref={storyRef} className="relative w-full px-4 py-16 sm:px-6 sm:py-24 lg:px-10 xl:px-14">
          <div aria-hidden="true" className="absolute bottom-0 left-[27px] top-0 w-px bg-white/[0.07] sm:left-[31px]" />
          <motion.div
            aria-hidden="true"
            className="absolute bottom-0 left-[27px] top-0 w-px origin-top bg-gradient-to-b from-[#D585D0] via-[#A99AFF] to-[#5EDBEA] sm:left-[31px]"
            style={{ scaleY: reduceMotion ? 1 : storyLineScale }}
          />

          <div className="space-y-10 sm:space-y-14">
            {STORY_SECTIONS.map((section, index) => {
              const SectionIcon = section.icon;
              return (
                <motion.article
                  key={section.number}
                  initial={{ opacity: 0, y: 44, x: index % 2 === 0 ? -24 : 24 }}
                  whileInView={{ opacity: 1, y: 0, x: 0 }}
                  viewport={viewportOnce}
                  transition={{ type: "spring", stiffness: 85, damping: 20 }}
                  className="relative pl-16 sm:pl-24"
                >
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0 }}
                    whileInView={{ scale: 1 }}
                    viewport={viewportOnce}
                    transition={{ type: "spring", stiffness: 220, damping: 15, delay: 0.15 }}
                    className="absolute left-0 top-8 flex size-14 items-center justify-center rounded-2xl border bg-[#1B101B] shadow-[0_14px_40px_rgba(0,0,0,0.45)] sm:size-16"
                    style={{ borderColor: `${section.accent}55`, color: section.accent }}
                  >
                    <SectionIcon className="size-6 sm:size-7" aria-hidden="true" />
                  </motion.span>

                  <motion.div
                    whileHover={reduceMotion ? undefined : { y: -4 }}
                    transition={{ type: "spring", stiffness: 240, damping: 20 }}
                    className="group relative overflow-hidden rounded-[28px] border border-white/10 bg-[#1B101B]/75 p-6 backdrop-blur-md transition-colors duration-300 sm:p-9"
                    style={{ ["--story-accent" as string]: section.accent }}
                    onMouseEnter={(event) => {
                      event.currentTarget.style.borderColor = `${section.accent}66`;
                    }}
                    onMouseLeave={(event) => {
                      event.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute right-4 top-2 select-none text-[4.5rem] font-black leading-none text-white/[0.06] transition-transform duration-500 group-hover:scale-110 sm:text-[6rem] lg:text-[7rem]"
                    >
                      {section.number}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-gradient-to-r transition-transform duration-500 group-hover:scale-x-100"
                      style={{ backgroundImage: `linear-gradient(90deg, ${section.accent}, transparent)` }}
                    />
                    <Eyebrow accent={section.accent}>{section.eyebrow}</Eyebrow>
                    <h2 className="relative mt-3 max-w-xl text-2xl font-bold tracking-tight text-[#F7EDF7] sm:text-[2rem] sm:leading-tight">
                      {section.title}
                    </h2>
                    {section.body.map((paragraph) => (
                      <p key={paragraph} className="relative mt-4 max-w-2xl text-[15px] leading-relaxed text-[#EDCAEB]/75 sm:text-lg">
                        {paragraph}
                      </p>
                    ))}
                  </motion.div>
                </motion.article>
              );
            })}
          </div>
        </section>
  );
}

/* ---------------------------------- page ----------------------------------- */

export default function AboutPage() {
  const reduceMotion = useReducedMotion();

  // Public landing page: visitors are welcome; signed-in users get their
  // name in the navbar and CTAs that lead into the app. No redirect gate.
  const [authUser, setAuthUser] = useState<User | null>(null);
  useEffect(
    () =>
      onAuthStateChanged(getFirebaseAuth(), (user) => {
        setAuthUser(user);
      }),
    []
  );
  const displayName = authUser?.displayName?.trim().split(/\s+/)[0] || (authUser ? "Player" : "");
  const startHref = authUser ? "/dashboard" : "/register";

  // Fixed footer year: reading the current date during render is unstable
  // for prerendered client components in Next 16 Cache Components.
  const footerYear = 2026;

  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  const watermarkY = useTransform(scrollYProgress, [0, 0.4], [0, 140]);

  return (
    <AppPageShell scrollable>
      <AppNavbar displayName={displayName} />

      {/* scroll progress */}
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-[#CA63C3] via-[#D585D0] to-[#A99AFF]"
        style={{ scaleX: reduceMotion ? 1 : progressScaleX }}
      />

      <main className="relative z-10 w-full flex-1 overflow-x-clip">
        {/* ------------------------------ animated background ------------------------------ */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* arena floodlights: warm glows at the top corners, gently pulsing */}
          <motion.div
            className="absolute -top-24 left-[4%] h-[380px] w-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(255,227,163,0.13),transparent)] blur-2xl"
            animate={reduceMotion ? undefined : { opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute -top-24 right-[4%] h-[380px] w-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(255,227,163,0.11),transparent)] blur-2xl"
            animate={reduceMotion ? undefined : { opacity: [1, 0.75, 1] }}
            transition={{ duration: 11, repeat: Infinity, ease: "easeInOut", delay: 1.6 }}
          />
          <span className="absolute left-[9%] top-6 h-2.5 w-16 -rotate-6 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
          <span className="absolute right-[9%] top-6 h-2.5 w-16 rotate-6 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
          {/* chalk pitch markings across the whole page width */}
          <span className="absolute left-1/2 top-24 size-[640px] -translate-x-1/2 rounded-full border border-white/[0.05]" />
          <span className="absolute left-1/2 top-24 size-[200px] -translate-x-1/2 translate-y-[220px] rounded-full border border-white/[0.045]" />
          <span className="absolute inset-x-0 top-24 h-px translate-y-[320px] bg-white/[0.04]" />
          <span
            className="absolute inset-x-0 bottom-0 h-24 opacity-50 [mask-image:linear-gradient(to_top,black,transparent)]"
            style={{
              background:
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.10) 0 2px, transparent 2px 34px)",
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage: "radial-gradient(rgba(247,237,247,0.9) 1px, transparent 1px)",
              backgroundSize: "34px 34px",
            }}
          />
          <motion.span
            className="absolute left-1/2 top-16 -translate-x-1/2 whitespace-nowrap text-[19vw] font-black uppercase leading-none tracking-tight text-transparent [-webkit-text-stroke:1px_rgba(247,237,247,0.08)] lg:text-[13rem]"
            style={{ y: reduceMotion ? undefined : watermarkY }}
          >
            Let&apos;s Play
          </motion.span>
        </div>

        {/* ------------------------------------ hero ------------------------------------ */}
        <section className="relative grid w-full items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:min-h-[92svh] lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-24 lg:pt-10 xl:px-14">
          <div className="relative z-10">
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 110, damping: 20 }}
            >
              <Eyebrow>Let&apos;s Play</Eyebrow>
            </motion.p>

            <h1 className="mt-6 max-w-3xl text-5xl font-bold leading-[1.04] tracking-[-0.03em] text-[#F7EDF7] sm:text-6xl xl:text-7xl">
              <motion.span
                className="block"
                initial={{ opacity: 0, y: 28, filter: "blur(14px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: 0.15, duration: 0.9, ease: "easeOut" }}
              >
                Your Game. Your People.
              </motion.span>
              <motion.span
                className="font-display block bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent"
                initial={{ opacity: 0, y: 28, filter: "blur(14px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: 0.42, duration: 0.9, ease: "easeOut" }}
              >
                Your Playground.
              </motion.span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.65, type: "spring", stiffness: 90, damping: 20 }}
              className="mt-6 text-xl font-semibold text-white sm:text-2xl"
            >
              Find Your Game.{" "}
              <em className="font-display italic text-[#D585D0]">Live Your Game.</em>
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8, type: "spring", stiffness: 90, damping: 20 }}
              className="mt-4 max-w-xl text-lg leading-relaxed text-[#EDCAEB]/75"
            >
              Discover sports facilities, connect with trainers, and find people who love playing just like you.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.95, type: "spring", stiffness: 90, damping: 20 }}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href={startHref}
                  className="group relative inline-flex h-12 items-center gap-2 overflow-hidden rounded-full border border-[#D585D0]/45 bg-gradient-to-r from-[#AE42AD]/40 to-[#792B75]/40 px-7 text-base font-bold text-white shadow-[0_16px_44px_rgba(174,66,173,0.35)] backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]"
                  />
                  <span className="relative">Get Started</span>
                  <ArrowRight className="relative size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </motion.div>
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/services"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-7 text-base font-semibold text-[#EDCAEB] backdrop-blur-md transition hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
                >
                  Explore Services
                </Link>
              </motion.div>
            </motion.div>
          </div>

          {/* neon sports visual: photo in a glowing frame, chips orbiting it */}
          <div className="relative z-0 mx-auto aspect-square w-full max-w-[680px]" aria-hidden="true">
            <motion.div
              className="absolute inset-0 m-auto aspect-square w-[min(620px,96%)] rounded-full border border-dashed border-white/12"
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
            >
              {HERO_CHIPS.map((chip, index) => {
                const ChipIcon = chip.icon;
                const positions = [
                  "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2",
                  "right-0 top-1/2 translate-x-1/2 -translate-y-1/2",
                  "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2",
                  "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2",
                ];
                return (
                  <span key={chip.label} className={`absolute ${positions[index % positions.length]}`}>
                    <motion.span
                      className="flex items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-[#1B101B]/90 px-3.5 py-2 text-xs font-semibold text-[#EDCAEB]/85 shadow-[0_14px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
                      animate={reduceMotion ? undefined : { rotate: -360 }}
                      transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
                    >
                      <ChipIcon className="size-4 text-[#D585D0]" aria-hidden="true" />
                      {chip.label}
                    </motion.span>
                  </span>
                );
              })}
            </motion.div>

            <motion.div
              className="group absolute left-1/2 top-1/2 w-[86%] -translate-x-1/2 -translate-y-1/2 rotate-2"
              initial={{ opacity: 0, scale: 0.9, rotate: 6 }}
              animate={{ opacity: 1, scale: 1, rotate: 2 }}
              transition={{ delay: 0.35, type: "spring", stiffness: 80, damping: 18 }}
              whileHover={reduceMotion ? undefined : { rotate: 0, scale: 1.03 }}
            >
              <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#D585D0]/70 via-white/15 to-[#5EDBEA]/50 p-1.5 shadow-[0_34px_90px_rgba(0,0,0,0.6)]">
                <div className="relative aspect-[1915/1000] overflow-hidden rounded-[22px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={HERO_PHOTO}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-108"
                  />
                  <motion.span
                    aria-hidden="true"
                    className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/15"
                    animate={reduceMotion ? undefined : { x: ["0%", "420%"] }}
                    transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120712]/45 via-transparent to-transparent" />
                </div>
              </div>
              <span className="absolute -bottom-4 left-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md">
                <Trophy className="size-4 text-[#E6B56B]" aria-hidden="true" />
                Neon nights. Real games.
              </span>
            </motion.div>
          </div>

          <motion.span
            aria-hidden="true"
            className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[#EDCAEB]/50 lg:flex"
            animate={reduceMotion ? undefined : { y: [0, 8, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.28em]">Scroll</span>
            <span className="h-8 w-px bg-gradient-to-b from-[#D585D0] to-transparent" />
          </motion.span>
        </section>

        {/* ------------------------- more than a place to play ------------------------- */}
        <section className="relative grid w-full items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:px-10 xl:px-14">
          <motion.div
            initial={{ opacity: 0, x: -36 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={viewportOnce}
            transition={{ type: "spring", stiffness: 85, damping: 20 }}
          >
            <Eyebrow>About</Eyebrow>
            <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-5xl sm:leading-tight">
              More Than Just a{" "}
              <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
                Place to Play.
              </em>
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#EDCAEB]/75">
              Let&apos;s Play brings sports opportunities together in one place. Whether you want
              to discover a nearby gym, find a sports court, connect with a trainer, or meet
              people to play with, we&apos;re making it easier to get started.
            </p>
            <Link
              href="/services"
              className="group mt-7 inline-flex items-center gap-2 text-base font-bold text-[#D585D0] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
            >
              See everything you can do
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </motion.div>

          <div className="group relative h-[380px] sm:h-[440px]" aria-hidden="true">
            <motion.div
              className="absolute right-0 top-0 w-[72%] overflow-hidden rounded-[26px] border border-white/15 shadow-[0_30px_80px_rgba(0,0,0,0.55)] transition-transform duration-700 group-hover:rotate-0"
              style={{ rotate: 3 }}
              initial={{ opacity: 0, x: 60 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={viewportOnce}
              transition={{ type: "spring", stiffness: 80, damping: 20 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/dashboard-images/court-images/court1.jpg" alt="" className="aspect-[4/3] w-full object-cover" />
            </motion.div>
            <motion.div
              className="absolute bottom-4 left-0 w-[54%] overflow-hidden rounded-[26px] border border-white/15 shadow-[0_30px_80px_rgba(0,0,0,0.55)] transition-transform duration-700 group-hover:-rotate-1"
              style={{ rotate: -4 }}
              initial={{ opacity: 0, x: -60 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={viewportOnce}
              transition={{ delay: 0.15, type: "spring", stiffness: 80, damping: 20 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/dashboard-images/gym-images/gym1.jpg" alt="" className="aspect-[4/3] w-full object-cover" />
            </motion.div>
            <motion.div
              className="absolute bottom-0 right-[30%] w-[42%] overflow-hidden rounded-[26px] border border-white/15 shadow-[0_30px_80px_rgba(0,0,0,0.55)] transition-transform duration-700 group-hover:rotate-2"
              style={{ rotate: 6 }}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={viewportOnce}
              transition={{ delay: 0.3, type: "spring", stiffness: 80, damping: 20 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/dashboard-images/trainer-images/trainer1.jpg" alt="" className="aspect-[4/3] w-full object-cover" />
            </motion.div>
          </div>
        </section>

        {/* ------------------------------ services overview ------------------------------ */}
        <section aria-label="What you can do" className="relative w-full px-4 py-16 sm:px-6 sm:py-24 lg:px-10 xl:px-14">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ type: "spring", stiffness: 90, damping: 20 }}
          >
            <Eyebrow>Our Services</Eyebrow>
            <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-5xl">
              Everything You Need to Get in the{" "}
              <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
                Game.
              </em>
            </h2>
            <p className="mt-3 text-lg text-[#EDCAEB]/65">Four ways to make your sporting experience better.</p>
          </motion.div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {SERVICE_OVERVIEW.map((card, index) => (
              <motion.article
                key={card.title}
                initial={{ opacity: 0, y: 36, rotate: index % 2 === 0 ? -1.5 : 1.5 }}
                whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                viewport={viewportOnce}
                transition={{ delay: index * 0.1, type: "spring", stiffness: 100, damping: 20 }}
                whileHover={reduceMotion ? undefined : { y: -8, scale: 1.03 }}
                className="group relative overflow-hidden rounded-[26px] border bg-[#1B101B]/85 backdrop-blur-md transition-shadow duration-300"
                style={{
                  borderColor: `${card.accent}38`,
                  boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
                }}
              >
                <Link href={card.href} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
                  <div className="relative h-44 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.image}
                      alt=""
                      aria-hidden="true"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-115"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#1B101B] via-transparent to-transparent" />
                    <span
                      aria-hidden="true"
                      className="absolute right-4 top-4 size-2.5 rounded-full shadow-[0_0_14px_currentColor]"
                      style={{ backgroundColor: card.accent, color: card.accent }}
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="text-xl font-bold text-[#F7EDF7]">{card.title}</h3>
                    <p className="mt-2 translate-y-1 text-base leading-relaxed text-[#EDCAEB]/55 transition-all duration-500 group-hover:translate-y-0 group-hover:text-[#F7EDF7]/90">
                      {card.description}
                    </p>
                    <span
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold opacity-0 transition-all duration-500 group-hover:opacity-100"
                      style={{ color: card.accent }}
                    >
                      Explore
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </motion.article>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ delay: 0.2, type: "spring", stiffness: 90, damping: 20 }}
            className="mt-10 flex justify-center"
          >
            <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
              <Link
                href="/services"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-7 text-base font-semibold text-white backdrop-blur-md transition hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
              >
                Explore All Services
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </motion.div>
          </motion.div>
        </section>

        <HowItWorks />

        {/* ------------------------------ sports showcase ------------------------------ */}
        <section aria-label="Sports we bring together" className="relative w-full overflow-hidden py-16 sm:py-24">
          <div className="px-4 sm:px-6 lg:px-10 xl:px-14">
            <motion.div
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={viewportOnce}
              transition={{ type: "spring", stiffness: 90, damping: 20 }}
            >
              <Eyebrow>Sports We Bring Together</Eyebrow>
              <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-5xl">
                One Platform.{" "}
                <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
                  Multiple Ways to Play.
                </em>
              </h2>
              <p className="mt-4 inline-flex items-center gap-2 text-sm text-[#EDCAEB]/55">
                <MoveHorizontal className="size-4" aria-hidden="true" />
                Drag to explore
              </p>
            </motion.div>
          </div>

          <motion.div
            drag="x"
            dragConstraints={{ left: -560, right: 0 }}
            dragElastic={0.06}
            whileDrag={{ cursor: "grabbing", scale: 1.01 }}
            className="mt-8 flex w-max cursor-grab gap-5 px-4 sm:px-6 lg:px-10 xl:px-14"
          >
            {[...SPORT_TILES, ...SPORT_TILES, ...SPORT_TILES].map((sport, index) => {
              const SportIcon = sport.icon;
              return (
                <div
                  key={`${sport.name}-${index}`}
                  className="group relative h-52 w-72 shrink-0 select-none overflow-hidden rounded-[26px] border shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
                  style={{ borderColor: `${sport.accent}45` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sport.image}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                  <span
                    aria-hidden="true"
                    className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/45 backdrop-blur-md"
                    style={{ color: sport.accent }}
                  >
                    <SportIcon className="size-4" />
                  </span>
                  <span className="absolute bottom-4 left-5 text-2xl font-bold text-white">{sport.name}</span>
                </div>
              );
            })}
          </motion.div>
        </section>

        <StoryTimeline />

        {/* ----------------------------------- values ----------------------------------- */}
        <section className="relative w-full px-4 pb-20 pt-4 sm:px-6 sm:pb-28 lg:px-10 xl:px-14">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ type: "spring", stiffness: 90, damping: 20 }}
            className="text-left"
          >
            <Eyebrow>Our Values</Eyebrow>
            <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-4xl">
              What We Stand For
            </h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#EDCAEB]/65 sm:text-lg">
              Four simple ideas guide everything we build.
            </p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={viewportOnce}
            transition={{ staggerChildren: 0.12 }}
            className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {VALUES.map((value, index) => (
              <ValueCard key={value.title} value={value} index={index} />
            ))}
          </motion.div>

          {/* closing call to action */}
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ type: "spring", stiffness: 90, damping: 20 }}
            className="group relative mt-16 overflow-hidden rounded-[32px] border border-[#D585D0]/25 bg-gradient-to-br from-[#2E1430]/90 via-[#1B101B]/90 to-[#120712]/90 px-6 py-12 text-center backdrop-blur-md sm:px-12"
          >
            <span
              aria-hidden="true"
              className="absolute -left-16 -top-20 size-64 rounded-full bg-[#AE42AD]/25 blur-[70px] transition-opacity duration-500 group-hover:opacity-70"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-24 -right-12 size-64 rounded-full bg-[#5EDBEA]/15 blur-[80px] transition-opacity duration-500 group-hover:opacity-70"
            />
            <motion.span
              aria-hidden="true"
              className="relative mx-auto flex size-14 items-center justify-center rounded-2xl border border-[#D585D0]/40 bg-[#AE42AD]/15 text-[#D585D0]"
              whileHover={reduceMotion ? undefined : { rotate: [0, -8, 8, 0], scale: 1.08 }}
              transition={{ duration: 0.5 }}
            >
              <Trophy className="size-7" aria-hidden="true" />
            </motion.span>
            <p className="relative mt-6 text-[11px] font-bold uppercase tracking-[0.3em] text-[#D585D0]">
              Ready to make your move?
            </p>
            <h2 className="relative mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-4xl">
              Your{" "}
              <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
                Next Game
              </em>{" "}
              Starts Here.
            </h2>
            <p className="relative mx-auto mt-3 max-w-lg text-base leading-relaxed text-[#EDCAEB]/70 sm:text-lg">
              Discover new places, meet new people, and bring your passion for sports to life.
            </p>
            <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href={startHref}
                  className="group/btn relative inline-flex h-12 items-center gap-2 overflow-hidden rounded-full border border-[#D585D0]/45 bg-gradient-to-r from-[#AE42AD]/40 to-[#792B75]/40 px-7 text-base font-bold text-white shadow-[0_16px_44px_rgba(174,66,173,0.35)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/20 transition-transform duration-700 group-hover/btn:translate-x-[420%]"
                  />
                  <span className="relative">{authUser ? "Go to Dashboard" : "Join Let's Play"}</span>
                  <ArrowRight className="relative size-4 transition-transform duration-300 group-hover/btn:translate-x-1" aria-hidden="true" />
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ----------------------------------- footer ----------------------------------- */}
        <footer className="relative w-full border-t border-white/[0.07] px-4 py-12 sm:px-6 lg:px-10 xl:px-14">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Link href="/dashboard" className="group inline-flex items-center gap-2.5" aria-label="Let's Play home">
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl shadow-[0_0_20px_rgba(174,66,173,0.35)] ring-1 ring-inset ring-[#F7EDF7]/20 transition duration-300 group-hover:scale-105">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/photos/logo.svg" alt="" aria-hidden="true" className="h-full w-full object-cover" />
                </span>
                <span className="text-lg font-bold uppercase tracking-[0.08em] text-[#F7EDF7]">
                  Let&apos;s <span className="text-[#D585D0]">Play</span>
                </span>
              </Link>
              <p className="mt-4 max-w-xs text-base leading-relaxed text-[#EDCAEB]/65">
                Bringing people together through sports.
              </p>
            </div>

            <nav aria-label="Explore">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#D585D0]">Explore</h3>
              <ul className="mt-4 space-y-2.5 text-base font-medium text-[#EDCAEB]/70">
                <li><Link href="/dashboard" className="transition hover:text-white">Home</Link></li>
                <li><Link href="/about" className="transition hover:text-white">About Us</Link></li>
                <li><Link href="/services" className="transition hover:text-white">Our Services</Link></li>
              </ul>
            </nav>

            <nav aria-label="Get in touch">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#D585D0]">Get in Touch</h3>
              <ul className="mt-4 space-y-2.5 text-base font-medium text-[#EDCAEB]/70">
                <li><Link href="/contact" className="transition hover:text-white">Contact Us</Link></li>
                <li><Link href="/contact#contact-form" className="transition hover:text-white">Support</Link></li>
              </ul>
            </nav>
          </div>

          <div className="mt-10 border-t border-white/[0.07] pt-6">
            <p className="text-sm text-[#EDCAEB]/50">© {footerYear} Let&apos;s Play. All rights reserved.</p>
          </div>
        </footer>
      </main>
    </AppPageShell>
  );
}
