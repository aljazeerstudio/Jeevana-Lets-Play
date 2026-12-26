"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { AppNavbar } from "@/components/AppNavbar";
import { AppPageShell } from "@/components/AppPageShell";
import { getFirebaseAuth } from "@/lib/firebase";
import { fetchWithAuth, notifyProfileUpdated } from "@/lib/api";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ProfileRecord {
  username: string; email: string | null; phone_number: string | null;
  occupation: string | null; favourite_sport: string | null; location: string | null;
  marital_status: string | null; gender: string | null; profile_picture: string | null;
  created_at?: string;
}

const EDITABLE = [
  ["occupation", "Occupation"], ["favourite_sport", "Favourite sport"],
  ["location", "Location"], ["gender", "Gender"], ["marital_status", "Marital status"],
] as const;

const PROFILE_OPTIONS: Record<(typeof EDITABLE)[number][0], string[]> = {
  occupation: ["Student", "Employee", "Business Owner", "Self Employed", "Other"],
  favourite_sport: ["Cricket", "Football", "Basketball", "Badminton", "Tennis", "Swimming", "Gym / Fitness", "Other"],
  location: ["Bengaluru", "Hyderabad", "Chennai", "Mumbai", "Delhi", "Other"],
  gender: ["Male", "Female", "Other"],
  marital_status: ["Single", "Married", "Other", "Prefer not to say"],
};

export default function ProfilePage() {
  const router = useRouter();
  const photoInput = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Editing is opt-in via the "Edit Profile" button: fields are read-only
  // until then. The snapshot holds the last saved profile for Cancel.
  const [isEditing, setIsEditing] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<ProfileRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), async (user) => {
      if (!user) { router.replace("/login"); return; }
      try {
        const response = await fetchWithAuth("/api/auth/me");
        const result = await response.json();
        if (!response.ok && response.status !== 404) throw new Error(result?.message || "Unable to load your profile.");
        if (!cancelled) {
          const loaded = result?.user ? { ...result.user, profile_picture: result.user.profile_picture || user.photoURL } : {
            username: user.displayName || "", email: user.email, phone_number: user.phoneNumber,
            occupation: "", favourite_sport: "", location: "", gender: "", marital_status: "",
            profile_picture: user.photoURL,
          };
          setProfile(loaded);
          setSavedSnapshot(loaded);
        }
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Unable to load your profile."); }
      finally { if (!cancelled) setLoading(false); }
    });
    return () => { cancelled = true; unsubscribe(); };
  }, [router]);

  function update(key: keyof ProfileRecord, value: string) {
    setProfile((current) => current ? { ...current, [key]: value } : current);
  }

  function cancelEditing() {
    if (savedSnapshot) setProfile(savedSnapshot);
    setError("");
    setIsEditing(false);
  }

  async function choosePhoto(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    if (file.size > 3 * 1024 * 1024) { setError("Choose an image smaller than 3 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") update("profile_picture", reader.result); };
    reader.readAsDataURL(file);
  }

  async function save() {
    if (!profile) return;
    setSaving(true); setError("");
    try {
      const response = await fetchWithAuth("/api/auth/profile", { method: "PUT", body: JSON.stringify(profile) });
      const result = await response.json();
      if (!response.ok || !result?.success) throw new Error(result?.message || "Unable to save your profile.");
      setProfile(result.user);
      setSavedSnapshot(result.user);
      setIsEditing(false);
      toast.success("Profile saved");
      // Reflect the saved photo in the navbar account circle immediately.
      notifyProfileUpdated({ profilePicture: result.user?.profile_picture ?? profile.profile_picture });
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save your profile."); }
    finally { setSaving(false); }
  }

  const name = profile?.username || "Your profile";
  const inputClass = "mt-2 w-full rounded-xl border border-[#D585D0]/25 bg-[#120712]/65 px-4 py-3 text-base text-[#F7EDF7] outline-none focus:border-[#AE42AD]";
  return <AppPageShell scrollable>
    <AppNavbar displayName={name} />
    <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#D585D0]">Account</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#F7EDF7]">My Profile</h1>
          <p className="mt-2 text-base text-[#EDCAEB]/65">Manage your profile details and photo.</p>
        </div>
        {!isEditing && profile && (
          <Button type="button" onClick={() => setIsEditing(true)}>Edit Profile</Button>
        )}
      </div>
      {loading ? <p className="mt-8 text-base text-[#EDCAEB]/70">Loading profile…</p> : profile ? <>
        <section className="mt-7">
          <div className="flex flex-wrap items-center gap-5 border-b border-[#D585D0]/15 pb-6">
            <button type="button" disabled={!isEditing} onClick={() => photoInput.current?.click()} aria-label="Change profile photo" className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#D585D0]/40 bg-[#AE42AD]/20 text-3xl font-bold text-[#F7EDF7] disabled:cursor-default">
              {profile.profile_picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.profile_picture} alt="Profile" className="size-full object-cover" />
              ) : (name.trim()[0] || "P").toUpperCase()}
            </button>
            <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(event) => { void choosePhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} />
            <div><h2 className="text-xl font-semibold text-[#F7EDF7]">{name || "Set your username"}</h2><p className="mt-1 text-base text-[#EDCAEB]/60">{profile.email || profile.phone_number || "Let’s Play member"}</p>{isEditing && <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={() => photoInput.current?.click()}>Update photo</Button>{profile.profile_picture && <Button variant="ghost" onClick={() => update("profile_picture", "")} className="text-[#FFC3CB] hover:bg-[#FF8F9E]/10 hover:text-[#FFC3CB]">Remove photo</Button>}</div>}</div>
          </div>
          <div className="grid gap-5 py-6 sm:grid-cols-2">
            {([["username", "Username"], ["email", "Email"], ["phone_number", "Phone number"]] as const).map(([key, label]) => <label key={key} className="block text-sm font-semibold uppercase tracking-wide text-[#EDCAEB]/60">{label}<input className={`${inputClass} cursor-not-allowed opacity-65`} value={profile[key] || ""} readOnly aria-readonly="true" /></label>)}
            {EDITABLE.map(([key, label]) => <label key={key} className="block text-sm font-semibold uppercase tracking-wide text-[#EDCAEB]/60">{label}<Select disabled={!isEditing} value={profile[key] || undefined} onValueChange={(value) => update(key, value)}><SelectTrigger className="mt-2"><SelectValue placeholder={`Select ${label.toLowerCase()}`} /></SelectTrigger><SelectContent>{PROFILE_OPTIONS[key].map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent></Select></label>)}
          </div>
          {error && <p role="alert" className="mb-4 text-base text-red-300">{error}</p>}
          {isEditing && (
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
              <Button type="button" variant="ghost" onClick={cancelEditing} disabled={saving}>Cancel</Button>
            </div>
          )}
        </section>
      </> : <p role="alert" className="mt-8 text-base text-red-300">{error}</p>}
    </main>
  </AppPageShell>;
}
