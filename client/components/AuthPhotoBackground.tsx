"use client";

import { useState } from "react";

const AUTH_BACKGROUND_SRC = "/photos/auth-background.jpg";

/**
 * Full-bleed photo background for the login and registration pages.
 *
 * The photo covers the entire viewport edge-to-edge like a background
 * image (no letterbox bars). Cropping on non-16:9 screens is biased
 * toward the top (`object-position: 50% 78%`) so the bottom of the frame
 * — the players — stays in view; on 16:9 screens nothing is cropped.
 * Only light fades sit over it, keeping the neon lights sharp.
 */
export function AuthPhotoBackground() {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 overflow-hidden bg-[#120712]">
      {!imageFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={AUTH_BACKGROUND_SRC}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[50%_78%] contrast-[1.06] saturate-[1.08]"
          onError={() => setImageFailed(true)}
        />
      )}
      {/* light fades only — enough to seat the form, without dimming the neon */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#120712]/35 via-transparent to-[#120712]/45" />
    </div>
  );
}
