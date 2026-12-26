"use client";

import { useState } from "react";
import { resolveProfileImageUrl } from "@/lib/api";

interface UserAvatarProps {
  /** Display name; its first letter is the placeholder when there is no photo. */
  name: string;
  /** Stored profile photo (database `profile_image` / `profile_picture`). */
  imageUrl?: string | null;
  className?: string;
  letterClassName?: string;
}

/**
 * Avatar fallback chain:
 * 1. the user's own stored profile photo (`imageUrl`), when set
 * 2. first letter of the user's name/username
 *
 * There is deliberately no Google-account photo fallback: if the user
 * removes (or never sets) a profile photo, the initial is shown. A photo
 * that fails to load also falls back to the initial.
 */
export function UserAvatar({
  name,
  imageUrl,
  className = "",
  letterClassName = "text-sm font-bold",
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const storedSrc = imageUrl ? resolveProfileImageUrl(imageUrl) : null;
  const src = storedSrc && storedSrc !== failedSrc ? storedSrc : null;

  const initial = (name.trim().match(/\p{L}/u)?.[0] ?? "P").toUpperCase();

  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      aria-label={src ? undefined : `${name} (initial avatar)`}
      title={name}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={`${name} profile photo`}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span aria-hidden="true" className={letterClassName}>
          {initial}
        </span>
      )}
    </span>
  );
}
