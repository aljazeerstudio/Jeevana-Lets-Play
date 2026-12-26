"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Dumbbell,
  ListOrdered,
  MapPin,
  MessageCircle,
  Navigation,
  Sparkles,
  Trophy,
  UserRoundCheck,
  Users,
  Volleyball,
  type LucideIcon,
} from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { SoccerBall } from "@/components/FootballLoading";
import { AppPageLoading, AppPageShell } from "@/components/AppPageShell";
import { useAuthenticatedDisplayName } from "@/hooks/useAuthenticatedDisplayName";

/* ---------------------------------- data ---------------------------------- */

interface Service {
  id: string;
  number: string;
  title: string;
  /** last word rendered in italic serif accent styling */
  accentWord: string;
  shortTitle: string;
  description: string;
  href: string;
  icon: LucideIcon;
  accent: string;
  /** Dashboard photos reused here (first is the main visual, next two are inset collage photos). */
  images: string[];
  features: Array<{ icon: LucideIcon; text: string }>;
}

const SERVICES: Service[] = [
  {
    id: "gym",
    number: "01",
    title: "Find & Book Gyms",
    accentWord: "Gyms",
    shortTitle: "Book Gym",
    description:
      "Discover nearby gyms, explore their facilities, amenities, and available information to find a suitable place to work out.",
    href: "/book/gym",
    icon: Dumbbell,
    accent: "#B6E879",
    images: [1, 2, 3].map((n) => `/dashboard-images/gym-images/gym${n}.jpg`),
    features: [
      { icon: MapPin, text: "The nearest gyms from your current location, sorted by distance" },
      { icon: ListOrdered, text: "Facility details, photos, ratings and reviews when available" },
      { icon: Navigation, text: "In-app directions and a booking request when you're ready" },
    ],
  },
  {
    id: "court",
    number: "02",
    title: "Find & Book Sports Courts",
    accentWord: "Courts",
    shortTitle: "Book Court",
    description:
      "Discover nearby sports courts, explore different sports facilities, and find places to enjoy your favourite games.",
    href: "/book/court",
    icon: Volleyball,
    accent: "#FF9A5A",
    images: [1, 2, 3].map((n) => `/dashboard-images/court-images/court${n}.jpg`),
    features: [
      { icon: MapPin, text: "The nearest courts from you, all sports in one sorted list" },
      { icon: ListOrdered, text: "Badminton, cricket, tennis, football and more — together, nearest first" },
      { icon: Navigation, text: "Facility details, in-app directions and booking" },
    ],
  },
  {
    id: "trainer",
    number: "03",
    title: "Connect with Trainers",
    accentWord: "Trainers",
    shortTitle: "Book Trainer",
    description:
      "Explore trainers across different sports and fitness activities, learn about their expertise, and connect with trainers.",
    href: "/book/trainer",
    icon: UserRoundCheck,
    accent: "#E6B56B",
    images: [1, 2, 3].map((n) => `/dashboard-images/trainer-images/trainer${n}.jpg`),
    features: [
      { icon: MapPin, text: "Browse trainer profiles by sport, focus and experience" },
      { icon: MessageCircle, text: "Chat with the automated trainer assistant about goals and training" },
      { icon: CalendarCheck, text: "Select the trainer you want to continue with" },
    ],
  },
  {
    id: "player",
    number: "04",
    title: "Find Players",
    accentWord: "Players",
    shortTitle: "Find Player",
    description:
      "Connect with other sports enthusiasts, discover people interested in the same games, and build your sporting community.",
    href: "/find-player",
    icon: Users,
    accent: "#5EDBEA",
    images: [1, 2, 3].map((n) => `/dashboard-images/player-images/player${n}.jpg`),
    features: [
      { icon: MapPin, text: "Discover players by sport, skill level and experience" },
      { icon: MessageCircle, text: "Chat about games, playing levels and where to play" },
      { icon: CalendarCheck, text: "Select a player to connect and arrange a game" },
    ],
  },
];

const TYPEWRITER_WORDS = ["gym.", "court.", "trainer.", "playing partner."];

const viewportOnce = { once: true, margin: "-70px" } as const;

/* ------------------------------ serif accent ------------------------------- */

function AccentTitle({ title, accentWord, accent, className = "" }: { title: string; accentWord: string; accent: string; className?: string }) {
  const words = title.split(" ");
  const accentIndex = words.lastIndexOf(accentWord);
  return (
    <span className={className}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`}>
          {index === accentIndex ? (
            <em className="font-display italic" style={{ color: accent }}>
              {word}
            </em>
          ) : (
            word
          )}
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

/* -------------------------------- typewriter ------------------------------- */

function useTypewriter(reduceMotion: boolean | null) {
  const [wordIndex, setWordIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      const id = window.setInterval(
        () => setWordIndex((value) => (value + 1) % TYPEWRITER_WORDS.length),
        2400
      );
      return () => window.clearInterval(id);
    }

    const word = TYPEWRITER_WORDS[wordIndex]!;
    let delay = deleting ? 38 : 85;
    if (!deleting && typed === word) delay = 1600;
    if (deleting && typed === "") delay = 320;

    const id = window.setTimeout(() => {
      if (!deleting && typed === word) {
        setDeleting(true);
      } else if (deleting && typed === "") {
        setDeleting(false);
        setWordIndex((value) => (value + 1) % TYPEWRITER_WORDS.length);
      } else {
        setTyped(word.slice(0, typed.length + (deleting ? -1 : 1)));
      }
    }, delay);

    return () => window.clearInterval(id);
  }, [typed, deleting, wordIndex, reduceMotion]);

  return reduceMotion ? TYPEWRITER_WORDS[wordIndex]! : typed;
}

/* --------------------------- scroll-linked ball ---------------------------- */
/**
 * A glowing ball travels along a curved dashed path across the whole page,
 * scrubbed strictly by the user's vertical scroll — the "ball flying across
 * the court as you scroll" effect. Two trailing ghosts lag behind it.
 */
const BALL_PATH =
  "M8 -20 C 38 90, 76 170, 54 290 C 34 400, 16 490, 42 610 C 64 715, 84 800, 58 920 C 38 1010, 22 1090, 48 1220";

function ScrollBallTrail({ progress }: { progress: MotionValue<number> }) {
  const pathRef = useRef<SVGPathElement>(null);
  const frameRef = useRef(false);
  const [points, setPoints] = useState({
    main: { x: 8, y: 0 },
    trail1: { x: 8, y: 0 },
    trail2: { x: 8, y: 0 },
  });

  useMotionValueEvent(progress, "change", (value) => {
    if (frameRef.current) return;
    frameRef.current = true;
    requestAnimationFrame(() => {
      const path = pathRef.current;
      if (path) {
        const length = path.getTotalLength();
        const sample = (p: number) => {
          const point = path.getPointAtLength(length * Math.min(Math.max(p, 0), 1));
          return { x: point.x, y: point.y };
        };
        setPoints({ main: sample(value), trail1: sample(value - 0.014), trail2: sample(value - 0.028) });
      }
      frameRef.current = false;
    });
  });

  // The football spins as it travels: rotation is scrubbed by scroll progress.
  const ballRotate = useSpring(useTransform(progress, [0, 1], [0, 720]), { stiffness: 70, damping: 22 });

  const balls = [
    { point: points.trail2, size: 7, opacity: 0.35 },
    { point: points.trail1, size: 10, opacity: 0.55 },
    { point: points.main, size: 28, opacity: 1 },
  ];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] hidden overflow-hidden sm:block">
      <svg viewBox="0 0 100 1200" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="services-ball-trail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F7EDF7" />
            <stop offset="45%" stopColor="#FFE3A3" />
            <stop offset="75%" stopColor="#B6E879" />
            <stop offset="100%" stopColor="#FF9A5A" />
          </linearGradient>
        </defs>
        <path
          ref={pathRef}
          d={BALL_PATH}
          fill="none"
          stroke="url(#services-ball-trail)"
          strokeWidth="2"
          strokeDasharray="0.5 6"
          strokeLinecap="round"
          opacity="0.55"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* chalk-dust puffs trailing the kick */}
      {balls.slice(0, 2).map((ball, index) => (
        <span
          key={index}
          className="absolute rounded-full bg-white/60 blur-[1px]"
          style={{
            left: `${ball.point.x}%`,
            top: `${(ball.point.y / 1200) * 100}%`,
            width: ball.size,
            height: ball.size,
            opacity: ball.opacity,
            transform: "translate(-50%, -50%)",
          }}
        />
      ))}
      {/* the football itself, spinning as scroll scrubbing sends it along the path */}
      <motion.span
        aria-hidden="true"
        className="absolute drop-shadow-[0_6px_16px_rgba(0,0,0,0.55)]"
        style={{
          left: `${points.main.x}%`,
          top: `${(points.main.y / 1200) * 100}%`,
          x: "-50%",
          y: "-50%",
          rotate: ballRotate,
        }}
      >
        <SoccerBall className="size-7" />
      </motion.span>
    </div>
  );
}

/* ------------------------------ floodlights ---------------------------------- */
/** Arena floodlight cones shining down from the top corners of the hero. */
function FloodlightCones() {
  const cone =
    "absolute -top-8 h-[460px] w-[300px] bg-gradient-to-b from-[#FFE3A3]/16 via-white/[0.05] to-transparent blur-[3px] [clip-path:polygon(44%_0,56%_0,100%_100%,0_100%)]";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.span
        className={`${cone} left-[3%]`}
        animate={{ opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.span
        className={`${cone} right-[3%]`}
        animate={{ opacity: [1, 0.8, 1] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay: 1.4 }}
      />
      {/* lamp heads */}
      <span className="absolute left-[7%] top-4 h-2.5 w-16 -rotate-6 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
      <span className="absolute right-[7%] top-4 h-2.5 w-16 rotate-6 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
      {/* chalk pitch markings behind the artwork */}
      <span className="absolute -right-24 top-1/2 size-[520px] -translate-y-1/2 rounded-full border border-white/[0.06]" />
      <span className="absolute -right-24 top-1/2 size-[180px] -translate-y-1/2 translate-x-[170px] rounded-full border border-white/[0.05]" />
      {/* running-track lane lines along the bottom edge, fading upward */}
      <span
        className="absolute inset-x-0 bottom-0 h-20 opacity-60 [mask-image:linear-gradient(to_top,black,transparent)]"
        style={{
          background:
            "repeating-linear-gradient(90deg, rgba(255,255,255,0.10) 0 2px, transparent 2px 30px)",
        }}
      />
    </div>
  );
}

/* -------------------------------- artwork ---------------------------------- */

const drawLine = {
  initial: { pathLength: 0, opacity: 0 },
  whileInView: { pathLength: 1, opacity: 1 },
  viewport: viewportOnce,
} as const;

function CourtArtwork() {
  return (
    <svg viewBox="0 0 420 260" className="absolute inset-0 h-full w-full p-8 text-white/70 sm:p-12" fill="none" aria-hidden="true">
      <motion.rect x="14" y="14" width="392" height="232" rx="18" stroke="currentColor" strokeWidth="2.5" {...drawLine} transition={{ duration: 1.4, ease: "easeInOut" }} />
      <motion.path d="M210 14 V246" stroke="currentColor" strokeWidth="2.5" {...drawLine} transition={{ duration: 0.9, delay: 0.5 }} />
      <motion.circle cx="210" cy="130" r="44" stroke="currentColor" strokeWidth="2.5" {...drawLine} transition={{ duration: 1, delay: 0.8 }} />
      <motion.path d="M14 82 H120 M14 178 H120 M406 82 H300 M406 178 H300" stroke="currentColor" strokeWidth="2" {...drawLine} transition={{ duration: 0.9, delay: 1 }} />
      <motion.circle cx="210" cy="130" r="5" fill="currentColor" initial={{ scale: 0, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={viewportOnce} transition={{ delay: 1.4, type: "spring", stiffness: 260, damping: 14 }} />
    </svg>
  );
}

function GymArtwork() {
  return (
    <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <Dumbbell className="absolute size-64 text-white/[0.06]" strokeWidth={0.6} />
      <svg viewBox="0 0 420 160" className="h-40 w-full max-w-md px-8 text-white/80" fill="none">
        <motion.path
          d="M8 80 H130 L158 80 L178 34 L206 126 L228 80 H286 L306 52 L326 80 H412"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={viewportOnce}
          transition={{ duration: 2, ease: "easeInOut" }}
        />
      </svg>
    </div>
  );
}

function TrainerArtwork() {
  return (
    <svg viewBox="0 0 420 260" className="absolute inset-0 h-full w-full p-8 text-white/70 sm:p-12" fill="none" aria-hidden="true">
      {[96, 68, 42].map((r, index) => (
        <motion.circle
          key={r}
          cx="200"
          cy="130"
          r={r}
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray={index === 1 ? "6 8" : undefined}
          {...drawLine}
          transition={{ duration: 1.3, delay: index * 0.25, ease: "easeInOut" }}
        />
      ))}
      <motion.path d="M60 220 C 150 120, 250 90, 340 52" stroke="currentColor" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" {...drawLine} transition={{ duration: 1.2, delay: 0.8 }} />
      <motion.circle cx="200" cy="130" r="6" fill="currentColor" initial={{ scale: 0, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={viewportOnce} transition={{ delay: 1.1, type: "spring", stiffness: 260, damping: 13 }} />
    </svg>
  );
}

function PlayerArtwork() {
  const reduceMotion = useReducedMotion();
  return (
    <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <motion.div
        className="relative size-56 rounded-full border border-dashed border-white/25 sm:size-64"
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 26, repeat: Infinity, ease: "linear" }}
      >
        <span className="absolute -top-2 left-1/2 size-3.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.9)]" />
        <span className="absolute -bottom-1.5 right-8 size-2.5 rounded-full bg-[#5EDBEA] shadow-[0_0_10px_rgba(94,219,234,0.9)]" />
      </motion.div>
      <motion.div
        className="absolute size-40 rounded-full border border-white/15 sm:size-48"
        animate={reduceMotion ? undefined : { rotate: -360 }}
        transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
      >
        <span className="absolute -left-1 top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-[#D585D0] shadow-[0_0_10px_rgba(213,133,208,0.9)]" />
      </motion.div>
      <span className="absolute flex size-20 items-center justify-center rounded-full border border-white/25 bg-white/[0.06] backdrop-blur-sm">
        <Users className="size-9 text-white/85" />
      </span>
    </div>
  );
}

function ServiceVisual({ service }: { service: Service }) {
  const Icon = service.icon;
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const photos = service.images.filter((src) => !failedPhotos.includes(src));
  const markFailed = (src: string) =>
    setFailedPhotos((current) => (current.includes(src) ? current : [...current, src]));

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(120% 120% at 20% 0%, ${service.accent}38 0%, transparent 55%), radial-gradient(100% 100% at 90% 100%, ${service.accent}24 0%, transparent 50%), linear-gradient(150deg, #2A1530 0%, #1B101B 55%, #120712 100%)`,
      }}
    >
      {/* artwork underlay — shows while photos load or if one fails */}
      {service.id === "court" && <CourtArtwork />}
      {service.id === "gym" && <GymArtwork />}
      {service.id === "trainer" && <TrainerArtwork />}
      {service.id === "player" && <PlayerArtwork />}

      {/* main photo (dashboard images reused here — not profile photos) */}
      {photos[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photos[0]}
          alt=""
          aria-hidden="true"
          onError={() => markFailed(photos[0]!)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {/* two tilted inset photos that straighten and lift on hover */}
      {photos[1] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photos[1]}
          alt=""
          aria-hidden="true"
          onError={() => markFailed(photos[1]!)}
          className="absolute bottom-16 right-5 w-36 rotate-6 rounded-2xl border-[3px] border-white/25 object-cover shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-transform duration-500 group-hover:rotate-2 group-hover:scale-105 sm:w-48"
        />
      )}
      {photos[2] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photos[2]}
          alt=""
          aria-hidden="true"
          onError={() => markFailed(photos[2]!)}
          className="absolute left-5 top-16 w-28 -rotate-6 rounded-2xl border-[3px] border-white/25 object-cover shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-transform duration-500 group-hover:-rotate-2 group-hover:scale-105 sm:w-40"
        />
      )}

      {!photos.length && (
        <span className="absolute inset-0 flex items-center justify-center text-white/10">
          <Icon className="size-56" strokeWidth={0.5} aria-hidden="true" />
        </span>
      )}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#120712]/85 via-transparent to-[#120712]/25" />
    </div>
  );
}

/* ------------------------------ explore button ------------------------------ */

function ExploreButton({ service }: { service: Service }) {
  return (
    <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} className="inline-flex">
      <Link
        href={service.href}
        className="group inline-flex h-12 items-center gap-2.5 rounded-full border px-6 text-base font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        style={{
          borderColor: `${service.accent}70`,
          backgroundColor: `${service.accent}26`,
          boxShadow: `0 14px 36px ${service.accent}30`,
        }}
      >
        Explore {service.shortTitle}
        <span className="relative size-[18px]" aria-hidden="true">
          <ArrowRight className="absolute inset-0 size-[18px] transition-all duration-300 group-hover:translate-x-2 group-hover:opacity-0" />
          <ArrowUpRight className="absolute inset-0 size-[18px] -translate-x-2 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
        </span>
      </Link>
    </motion.div>
  );
}

/* ------------------------------ service section ----------------------------- */

function ServiceSection({ service, index }: { service: Service; index: number }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const imageY = useTransform(scrollYProgress, [0, 1], [-36, 36]);
  const ringRotate = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const Icon = service.icon;
  const flipped = index % 2 === 1;
  const fromX = flipped ? 48 : -48;

  return (
    <section ref={ref} aria-label={service.title} className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
      {/* one unified card per service: artwork inset inside the card, text
          beside it — a single piece, with clear space between services */}
      <div
        className="group relative grid overflow-hidden rounded-[32px] border bg-[#1B101B]/70 p-3 shadow-[0_24px_70px_rgba(0,0,0,0.35)] backdrop-blur-md transition-transform duration-500 hover:-translate-y-1 sm:p-4 lg:grid-cols-2"
        style={{
          borderColor: `${service.accent}30`,
          backgroundImage: `linear-gradient(150deg, ${service.accent}12, transparent 45%)`,
        }}
      >
      <div className={`relative min-h-[300px] overflow-hidden rounded-[24px] lg:min-h-[440px] ${flipped ? "lg:order-2" : ""}`}>
        <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { y: imageY }}>
          <ServiceVisual service={service} />
        </motion.div>
        {/* glass ring that rotates with scroll */}
        <motion.span
          aria-hidden="true"
          className="absolute right-6 top-6 size-24 rounded-full border border-white/25 bg-white/[0.04] backdrop-blur-[2px]"
          style={reduceMotion ? undefined : { rotate: ringRotate }}
        >
          <span className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
        </motion.span>
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={viewportOnce}
          transition={{ delay: 0.2, type: "spring", stiffness: 180, damping: 16 }}
          className="absolute bottom-5 left-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md"
        >
          <Icon className="size-4" style={{ color: service.accent }} aria-hidden="true" />
          {service.title}
        </motion.span>
      </div>

      <div className={`relative flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-10 ${flipped ? "lg:order-1" : ""}`}>
        <span aria-hidden="true" className="pointer-events-none absolute right-4 top-2 select-none text-[6rem] font-black leading-none text-white/[0.04] lg:text-[9rem]">
          {service.number}
        </span>
        <motion.div
          initial={{ opacity: 0, x: fromX }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={viewportOnce}
          transition={{ type: "spring", stiffness: 85, damping: 20 }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: service.accent }}>
            {service.number} — {service.shortTitle}
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-4xl">
            <AccentTitle title={service.title} accentWord={service.accentWord} accent={service.accent} />
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#EDCAEB]/75">{service.description}</p>

          <ul className="mt-7 space-y-3.5">
            {service.features.map((feature, featureIndex) => {
              const FeatureIcon = feature.icon;
              return (
                <motion.li
                  key={feature.text}
                  initial={{ opacity: 0, x: fromX * 0.6 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={viewportOnce}
                  transition={{ delay: 0.15 + featureIndex * 0.12, type: "spring", stiffness: 110, damping: 20 }}
                  className="flex max-w-xl items-start gap-3 text-base leading-relaxed text-[#EDCAEB]/75"
                >
                  <span
                    className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border"
                    style={{ borderColor: `${service.accent}45`, backgroundColor: `${service.accent}14`, color: service.accent }}
                  >
                    <FeatureIcon className="size-4" aria-hidden="true" />
                  </span>
                  {feature.text}
                </motion.li>
              );
            })}
          </ul>

          <div className="mt-9">
            <ExploreButton service={service} />
          </div>
        </motion.div>
      </div>
      </div>
    </section>
  );
}

/* ----------------------------------- page ----------------------------------- */

export default function ServicesPage() {
  const { displayName, loading } = useAuthenticatedDisplayName();
  const reduceMotion = useReducedMotion();
  const typed = useTypewriter(reduceMotion);

  const { scrollYProgress } = useScroll();

  // velocity-driven spin for the floating glass ball in the hero
  const scrollVelocity = useVelocity(scrollYProgress);
  const smoothVelocity = useSpring(scrollVelocity, { stiffness: 120, damping: 30 });
  const ballRotate = useTransform(smoothVelocity, [-8, 8], [-140, 140]);

  // mouse-parallax layers for the hero artwork cards
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 55, damping: 18 });
  const springY = useSpring(mouseY, { stiffness: 55, damping: 18 });
  const layer1X = useTransform(springX, [-0.5, 0.5], [-12, 12]);
  const layer1Y = useTransform(springY, [-0.5, 0.5], [-8, 8]);
  const layer2X = useTransform(springX, [-0.5, 0.5], [18, -18]);
  const layer2Y = useTransform(springY, [-0.5, 0.5], [12, -12]);
  const layer3X = useTransform(springX, [-0.5, 0.5], [-24, 24]);
  const layer3Y = useTransform(springY, [-0.5, 0.5], [-16, 16]);

  if (loading || !displayName) {
    return <AppPageLoading label="Loading Our Services..." />;
  }

  return (
    <AppPageShell scrollable>
      <AppNavbar displayName={displayName} />

      <main className="relative z-10 w-full flex-1">
        {/* glowing ball scrubbed along its path by page scroll */}
        {!reduceMotion && <ScrollBallTrail progress={scrollYProgress} />}

        {/* ------------------------------------ hero ------------------------------------ */}
        <section
          className="relative grid w-full items-center gap-10 px-4 py-20 sm:px-8 lg:min-h-[92svh] lg:grid-cols-[1.05fr_0.95fr] lg:px-12 xl:px-16"
          onMouseMove={(event) => {
            if (reduceMotion) return;
            mouseX.set(event.clientX / window.innerWidth - 0.5);
            mouseY.set(event.clientY / window.innerHeight - 0.5);
          }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {/* pools of floodlight where the cones land on the pitch */}
            <div className="absolute inset-0 bg-[radial-gradient(34%_22%_at_13%_82%,rgba(255,227,163,0.13),transparent_70%),radial-gradient(34%_22%_at_87%_82%,rgba(255,227,163,0.11),transparent_70%),radial-gradient(42%_30%_at_50%_108%,rgba(182,232,121,0.06),transparent_70%)]" />
          </div>
          <FloodlightCones />

          <div className="relative">
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 110, damping: 20 }}
              className="inline-flex items-center gap-2 rounded-full border border-[#D585D0]/35 bg-[#1B101B]/80 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D585D0]"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              What We Offer
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, type: "spring", stiffness: 85, damping: 20 }}
              className="mt-6 text-5xl font-bold leading-[1.02] tracking-[-0.03em] text-[#F7EDF7] sm:text-6xl xl:text-7xl"
            >
              Our{" "}
              <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
                Services
              </em>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, type: "spring", stiffness: 85, damping: 20 }}
              className="mt-5 text-2xl font-medium leading-snug text-[#EDCAEB]/80 sm:text-3xl"
            >
              Find your next{" "}
              <span className="relative inline-block min-w-[7ch]">
                <em className="font-display bg-gradient-to-r from-[#EDCAEB] via-[#D585D0] to-[#A99AFF] bg-clip-text italic text-transparent">
                  {typed}
                </em>
                <motion.span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-[1em] w-[3px] translate-y-[0.14em] rounded bg-[#D585D0]"
                  animate={reduceMotion ? undefined : { opacity: [1, 0, 1] }}
                  transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                />
              </span>
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.44, type: "spring", stiffness: 85, damping: 20 }}
              className="mt-5 max-w-xl text-lg leading-relaxed text-[#EDCAEB]/70"
            >
              Everything you can do on Let&apos;s Play — discover facilities near you, connect
              with trainers and players, and take the next step, all in one place. Scroll down
              and watch the ball fly.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.58, type: "spring", stiffness: 85, damping: 20 }}
              className="mt-8 flex flex-wrap gap-3"
            >
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/dashboard"
                  className="group relative inline-flex h-12 items-center gap-2 overflow-hidden rounded-full border border-[#D585D0]/45 bg-gradient-to-r from-[#AE42AD]/40 to-[#792B75]/40 px-7 text-base font-bold text-white shadow-[0_16px_44px_rgba(174,66,173,0.35)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
                >
                  <span aria-hidden="true" className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]" />
                  <span className="relative">Go to Dashboard</span>
                  <ArrowRight className="relative size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </motion.div>
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/about"
                  className="inline-flex h-12 items-center rounded-full border border-white/15 bg-white/[0.04] px-7 text-base font-semibold text-[#EDCAEB] backdrop-blur-md transition hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
                >
                  About Us
                </Link>
              </motion.div>
            </motion.div>
          </div>

          {/* mouse-parallax artwork collage (desktop) — no profile photos */}
          <div className="relative hidden h-[540px] lg:block" aria-hidden="true">
            <motion.div
              className="group absolute right-6 top-2 w-[340px]"
              style={reduceMotion ? undefined : { x: layer2X, y: layer2Y, rotate: 3 }}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, type: "spring", stiffness: 80, damping: 20 }}
            >
              <div className="relative h-64 overflow-hidden rounded-[26px] border border-[#E6B56B]/30 shadow-[0_30px_80px_rgba(0,0,0,0.55)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/dashboard-images/trainer-images/trainer1.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
              </div>
              <span className="absolute -bottom-4 left-5 rounded-full border border-white/15 bg-black/55 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-md">
                Connect with Trainers
              </span>
            </motion.div>

            <motion.div
              className="group absolute bottom-24 left-0 w-[300px]"
              style={reduceMotion ? undefined : { x: layer1X, y: layer1Y, rotate: -4 }}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, type: "spring", stiffness: 80, damping: 20 }}
            >
              <div className="relative h-56 overflow-hidden rounded-[26px] border border-[#5EDBEA]/30 shadow-[0_30px_80px_rgba(0,0,0,0.55)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/dashboard-images/player-images/player1.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
              </div>
              <span className="absolute -bottom-4 left-5 rounded-full border border-white/15 bg-black/55 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-md">
                Find Players
              </span>
            </motion.div>

            <motion.div
              className="group absolute bottom-0 right-24 w-[300px]"
              style={reduceMotion ? undefined : { x: layer3X, y: layer3Y, rotate: 2 }}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, type: "spring", stiffness: 80, damping: 20 }}
            >
              <div className="relative h-44 overflow-hidden rounded-[26px] border border-[#FF9A5A]/30 bg-gradient-to-br from-[#2A1530] to-[#120712] shadow-[0_30px_80px_rgba(0,0,0,0.55)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/dashboard-images/court-images/court1.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                <span className="absolute bottom-3 left-4 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-sm font-semibold text-white backdrop-blur-md">
                  Book Courts
                </span>
              </div>
            </motion.div>

            {/* velocity-reactive glass ball: spins with scroll speed, settles when you stop */}
            <motion.span
              aria-hidden="true"
              className="absolute left-1/2 top-6 flex size-16 items-center justify-center rounded-full border border-white/25 bg-white/[0.06] text-white/85 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-md"
              style={reduceMotion ? undefined : { rotate: ballRotate }}
            >
              <Volleyball className="size-8" />
            </motion.span>
          </div>
        </section>

        {/* ---------------------------------- marquee ---------------------------------- */}
        <div aria-hidden="true" className="relative overflow-hidden border-y border-white/[0.07] bg-white/[0.02] py-4">
          {/* Seamless loop: four identical copies, each with the same trailing
              spacing; translating by exactly half (two copies) lands copy 3
              precisely where copy 1 started — no gap, no jump, on any width. */}
          <motion.div
            className="flex w-max items-center"
            animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }}
            transition={{ duration: 26, repeat: Infinity, ease: "linear" }}
          >
            {[0, 1, 2, 3].map((copy) => (
              <span key={copy} className="flex shrink-0 items-center">
                {["Book Gym", "Book Court", "Connect with Trainers", "Find Players", "In-App Directions", "Booking"].map((label) => (
                  <span key={`${copy}-${label}`} className="flex items-center gap-10 whitespace-nowrap pr-10 text-base font-semibold uppercase tracking-[0.24em] text-[#EDCAEB]/55">
                    {label}
                    <SoccerBall className="size-4 shrink-0 opacity-80" />
                  </span>
                ))}
              </span>
            ))}
          </motion.div>
        </div>

        {/* ------------------------------ the four services ------------------------------ */}
        <div className="flex w-full flex-col gap-14 py-20 lg:gap-20 lg:py-24">
          {SERVICES.map((service, index) => (
            <ServiceSection key={service.id} service={service} index={index} />
          ))}
        </div>

        {/* ------------------------------------ CTA ------------------------------------ */}
        <section className="relative w-full overflow-hidden border-t border-white/[0.06] px-4 py-24 text-center sm:px-8 lg:px-12 xl:px-16">
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(55%_60%_at_50%_0%,rgba(255,227,163,0.12),transparent_70%)]" />
          <span aria-hidden="true" className="absolute left-1/2 top-0 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.05]" />
          <span aria-hidden="true" className="absolute left-1/2 top-0 h-2 w-24 -translate-x-1/2 rounded-full bg-[#FFE9B8] shadow-[0_0_24px_rgba(255,227,163,0.9)]" />
          {/* ambient morphing waves along the bottom */}
          <svg aria-hidden="true" viewBox="0 0 1440 140" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-28 w-full text-[#AE42AD]/20">
            <motion.path
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              initial={false}
              animate={
                reduceMotion
                  ? undefined
                  : { d: ["M0 90 C 240 30, 480 130, 720 80 C 960 30, 1200 120, 1440 70", "M0 70 C 240 120, 480 40, 720 95 C 960 140, 1200 35, 1440 95", "M0 90 C 240 30, 480 130, 720 80 C 960 30, 1200 120, 1440 70"] }
              }
              transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.path
              fill="none"
              stroke="rgba(94,219,234,0.35)"
              strokeWidth="1.5"
              initial={false}
              animate={
                reduceMotion
                  ? undefined
                  : { d: ["M0 110 C 260 60, 520 140, 780 95 C 1040 50, 1240 130, 1440 100", "M0 95 C 260 140, 520 55, 780 115 C 1040 160, 1240 60, 1440 120", "M0 110 C 260 60, 520 140, 780 95 C 1040 50, 1240 130, 1440 100"] }
              }
              transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
            />
          </svg>

          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ type: "spring", stiffness: 90, damping: 20 }}
            className="relative"
          >
            <motion.span
              aria-hidden="true"
              className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[#D585D0]/40 bg-[#AE42AD]/15 text-[#D585D0]"
              whileHover={reduceMotion ? undefined : { rotate: [0, -8, 8, 0], scale: 1.08 }}
              transition={{ duration: 0.5 }}
            >
              <Trophy className="size-7" aria-hidden="true" />
            </motion.span>
            <h2 className="mx-auto mt-6 max-w-3xl text-3xl font-bold tracking-tight text-[#F7EDF7] sm:text-5xl">
              One platform.{" "}
              <em className="font-display italic text-[#D585D0]">Every way</em> to play.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#EDCAEB]/70 sm:text-lg">
              Start from your dashboard, or read more about who we are.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/dashboard"
                  className="group relative inline-flex h-12 items-center gap-2 overflow-hidden rounded-full border border-[#D585D0]/45 bg-gradient-to-r from-[#AE42AD]/40 to-[#792B75]/40 px-7 text-base font-bold text-white shadow-[0_16px_44px_rgba(174,66,173,0.35)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/60"
                >
                  <span aria-hidden="true" className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]" />
                  <span className="relative">Go to Dashboard</span>
                  <ArrowRight className="relative size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </motion.div>
              <motion.div whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/about"
                  className="inline-flex h-12 items-center rounded-full border border-white/15 bg-white/[0.04] px-7 text-base font-semibold text-[#EDCAEB] backdrop-blur-md transition hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
                >
                  About Us
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </section>
      </main>
    </AppPageShell>
  );
}
