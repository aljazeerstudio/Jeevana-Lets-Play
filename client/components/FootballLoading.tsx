"use client";

import { motion, useReducedMotion } from "motion/react";

/** Small soccer ball used as the loading indicator across the app. */
export function SoccerBall({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="rgba(247,237,247,0.14)" stroke="rgba(247,237,247,0.9)" strokeWidth="1.3" />
      <polygon
        points="12,7.8 15.6,10.4 14.3,14.8 9.7,14.8 8.4,10.4"
        fill="#1B101B"
        stroke="rgba(247,237,247,0.9)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.8V3.4M15.6 10.4l4.1-1.3M14.3 14.8l2.4 3.5M9.7 14.8l-2.4 3.5M8.4 10.4L4.3 9.1"
        stroke="rgba(247,237,247,0.9)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Loading bar: a soccer ball rolls along the top of the track and fills it
 * as loading progresses. Pass a 0–100 `progress` while preparing something
 * known (the post-login intro); omit it for the indeterminate loop used by
 * the standard loading screen.
 */
export function FootballLoadingBar({ progress }: { progress?: number | null }) {
  const reduceMotion = useReducedMotion();
  const determinate = typeof progress === "number";
  const clamped = determinate ? Math.min(100, Math.max(0, progress)) : 0;

  return (
    <div className="relative h-12 w-64 max-w-[80vw]" aria-hidden="true">
      {/* track */}
      <div className="absolute inset-x-0 bottom-2 h-2 rounded-full bg-white/12" />

      {/* fill */}
      {determinate ? (
        <div
          className="absolute bottom-2 left-0 h-2 rounded-full bg-gradient-to-r from-[#AE42AD] via-[#D585D0] to-[#A99AFF] transition-[width] duration-500 ease-out"
          style={{ width: `${clamped}%` }}
        />
      ) : (
        <motion.div
          className="absolute bottom-2 left-0 h-2 rounded-full bg-gradient-to-r from-[#AE42AD] via-[#D585D0] to-[#A99AFF]"
          initial={false}
          animate={reduceMotion ? { width: "45%" } : { width: ["4%", "96%", "4%"] }}
          transition={reduceMotion ? undefined : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      )}

      {/* ball rolling on top of the track, spinning as it travels */}
      {determinate ? (
        <motion.div
          className="absolute bottom-[10px]"
          initial={false}
          animate={{ left: `${clamped}%`, rotate: clamped * 7.2 }}
          transition={{ type: "spring", stiffness: 90, damping: 22 }}
        >
          <div className="-translate-x-1/2">
            <SoccerBall />
          </div>
        </motion.div>
      ) : (
        <motion.div
          className="absolute bottom-[10px]"
          initial={false}
          animate={
            reduceMotion
              ? { left: "45%", rotate: 0 }
              : { left: ["4%", "96%", "4%"], rotate: [0, 540, 0] }
          }
          transition={reduceMotion ? undefined : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="-translate-x-1/2">
            <SoccerBall />
          </div>
        </motion.div>
      )}
    </div>
  );
}
