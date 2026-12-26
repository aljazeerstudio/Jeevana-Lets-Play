
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff } from "lucide-react";
import { clearAuthSessionMarker, fetchWithAuth, markNewLoginSession, truncateForwardHistory } from "@/lib/api";
import { AuthPhotoBackground } from "@/components/AuthPhotoBackground";
function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isProfileCompletion = searchParams.get("complete") === "1";

  const [form, setForm] = useState({
    username: "",
    password: "",
    email: "",
    phone: "",
    occupation: "",
    maritalStatus: "",
    sports: "",
    gender: "",
    location: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [providerEmail, setProviderEmail] = useState("");
  const loadingRef = useRef(false);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  // Same safety rule as the login page (see app/login/page.tsx): landing on
  // the plain registration page with an existing session ends that session,
  // so Back/Forward cannot re-enter the app without logging in. Profile
  // completion mode expects an authenticated user and is exempt.
  useEffect(() => {
    if (isProfileCompletion) return;
    // Session boundary, same as the login page: truncate forward history.
    truncateForwardHistory();
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (user) => {
      if (user && !loadingRef.current) {
        clearAuthSessionMarker();
        void signOut(getFirebaseAuth()).catch(() => undefined);
      }
    });

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted && getFirebaseAuth().currentUser && !loadingRef.current) {
        truncateForwardHistory();
        clearAuthSessionMarker();
        void signOut(getFirebaseAuth()).catch(() => undefined);
      }
    }
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [isProfileCompletion]);

  useEffect(() => {
    if (!isProfileCompletion) return;
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (currentUser) => {
      if (!currentUser) {
        router.replace("/login");
        return;
      }

      setForm((previous) => ({
        ...previous,
        username: currentUser.displayName || previous.username,
        email: currentUser.email || previous.email,
        phone: currentUser.phoneNumber || previous.phone,
      }));
      setProviderEmail(currentUser.email || "");

      fetchWithAuth("/api/auth/me")
        .then(async (response) => {
          if (!response.ok) return;
          const result = await response.json();
          const user = result?.user;
          if (result?.profileComplete) {
            markNewLoginSession(currentUser.uid);
            router.replace("/intro");
            return;
          }
          if (!user || cancelled) return;
          setForm((previous) => ({
            ...previous,
            username: user.username || previous.username,
            email: user.email || previous.email,
            phone: user.phone_number || previous.phone,
            occupation: user.occupation || previous.occupation,
            sports: user.favourite_sport || previous.sports,
            location: user.location || previous.location,
            gender: user.gender || previous.gender,
            maritalStatus: user.marital_status || previous.maritalStatus,
          }));
        })
        .catch(() => {
          // Firebase account details still prefill the fields available locally.
        });
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isProfileCompletion, router]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleRegister(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");

    if (!isProfileCompletion && form.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      // Profile completion keeps the already authenticated Google or phone
      // account. New email registrations create their Firebase account here.
      const auth = getFirebaseAuth();
      const user = isProfileCompletion
        ? auth.currentUser
        : (await createUserWithEmailAndPassword(
            auth,
            form.email.trim(),
            form.password
          )).user;
      if (!user) throw new Error("Please log in again to complete your profile.");

      // 3. Send profile information to Hono backend
      const response = await fetchWithAuth("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username: form.username.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          occupation: form.occupation,
          sports: form.sports,
          location: form.location,
          gender: form.gender,
          maritalStatus: form.maritalStatus || null,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save your profile."
        );
      }

      if (isProfileCompletion) {
        markNewLoginSession(user.uid);
        router.replace("/intro");
      } else {
        clearAuthSessionMarker();
        await signOut(auth);
        router.push("/login");
      }
    } catch (err: unknown) {
      console.error("Registration error:", err);

      const firebaseCode =
        typeof err === "object" &&
        err !== null &&
        "code" in err
          ? String(err.code)
          : "";

      const errorMessage =
        err instanceof Error ? err.message : "";

      switch (firebaseCode) {
        case "auth/email-already-in-use":
          setError("This email is already registered. Please log in.");
          break;

        case "auth/invalid-email":
          setError("Please enter a valid email address.");
          break;

        case "auth/weak-password":
          setError("Please choose a stronger password.");
          break;

        case "auth/network-request-failed":
          setError("Network error. Please check your connection.");
          break;

        default:
          setError(
            errorMessage ||
              "Registration failed. Please try again."
          );
      }
    } finally {
      setLoading(false);
    }
  }

  const inputStyle =
    "w-full rounded-xl border border-[#D585D0]/25 bg-[#120712]/50 px-4 py-3 text-[#F7EDF7] outline-none transition placeholder:text-[#EDCAEB]/35 focus:border-[#AE42AD] focus:bg-[#241524]/80 focus:ring-2 focus:ring-[#AE42AD]/20 lg:py-2.5";

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-x-hidden overflow-y-auto bg-[#120712] px-4 py-6 sm:py-8 lg:h-dvh lg:overflow-hidden lg:py-3">

      <AuthPhotoBackground />

      {/* Registration card */}
      <section className="my-auto w-full max-w-2xl rounded-3xl border border-[#D585D0]/25 bg-[#1B101B]/70 p-5 shadow-2xl shadow-black/40 backdrop-blur-2xl sm:p-7 lg:max-w-190 lg:p-6 xl:max-w-2xl xl:p-7">

        {/* Heading */}
        <div className="mb-5 text-center lg:mb-4">
          <h1 className="text-2xl font-bold tracking-wide text-[#F7EDF7] sm:text-3xl lg:text-2xl">
            {isProfileCompletion ? "Complete Your Profile" : "Create Account"}
          </h1>

          <p className="mt-1.5 text-sm text-[#EDCAEB]/75 lg:text-xs">
            {isProfileCompletion
              ? "Please complete all required profile details to continue."
              : "Join us and get started!"}
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4 lg:space-y-3">

          {/* Username and Email */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-3">

            <div>
              <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
                Username
              </label>

              <Input
                name="username"
                type="text"
                placeholder="Enter username"
                value={form.username}
                onChange={handleChange}
                required
                className={inputStyle}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
                Email
              </label>

              <Input
                name="email"
                type="email"
                placeholder="Enter email"
                value={form.email}
                onChange={handleChange}
                readOnly={isProfileCompletion && Boolean(providerEmail)}
                required
                className={inputStyle}
              />
            </div>

          </div>

          {/* Password and Phone */}
          <div className={`grid grid-cols-1 gap-4 ${isProfileCompletion ? "" : "sm:grid-cols-2"} lg:gap-3`}>

            {!isProfileCompletion && <div>
              <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
                Password
              </label>

              <div className="relative">
                <Input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create password"
                  value={form.password}
                  onChange={handleChange}
                  minLength={6}
                  required
                  className={`${inputStyle} pr-16`}
                />

                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 size-9 -translate-y-1/2 text-[#D585D0] hover:text-[#CA63C3]"
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>}

            <div>
              <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
                Phone Number
              </label>

              <Input
                name="phone"
                type="tel"
                placeholder="Enter phone number"
                value={form.phone}
                onChange={handleChange}
                required
                className={inputStyle}
              />
            </div>

          </div>

          {/* Occupation and Sports */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-3">

            <div>
              <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
                Occupation
              </label>

              <Select name="occupation" value={form.occupation} onValueChange={(value) => setForm((prev) => ({ ...prev, occupation: value }))} required>
                <SelectTrigger aria-label="Occupation"><SelectValue placeholder="Select occupation" /></SelectTrigger>
                <SelectContent><SelectItem value="Student">Student</SelectItem><SelectItem value="Employee">Employee</SelectItem><SelectItem value="Business Owner">Business Owner</SelectItem><SelectItem value="Self Employed">Self Employed</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent>
              </Select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
                Sports
              </label>

              <Select name="sports" value={form.sports} onValueChange={(value) => setForm((prev) => ({ ...prev, sports: value }))} required>
                <SelectTrigger aria-label="Sports"><SelectValue placeholder="Select sport" /></SelectTrigger>
                <SelectContent><SelectItem value="Cricket">Cricket</SelectItem><SelectItem value="Football">Football</SelectItem><SelectItem value="Basketball">Basketball</SelectItem><SelectItem value="Badminton">Badminton</SelectItem><SelectItem value="Tennis">Tennis</SelectItem><SelectItem value="Swimming">Swimming</SelectItem><SelectItem value="Gym / Fitness">Gym / Fitness</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent>
              </Select>
            </div>

          </div>

          {/* Location */}
          <div>
            <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
              Location
            </label>

            <Select name="location" value={form.location} onValueChange={(value) => setForm((prev) => ({ ...prev, location: value }))} required>
              <SelectTrigger aria-label="Location"><SelectValue placeholder="Select location" /></SelectTrigger>
              <SelectContent><SelectItem value="Bengaluru">Bengaluru</SelectItem><SelectItem value="Hyderabad">Hyderabad</SelectItem><SelectItem value="Chennai">Chennai</SelectItem><SelectItem value="Mumbai">Mumbai</SelectItem><SelectItem value="Delhi">Delhi</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent>
            </Select>
          </div>

          {/* Gender */}
          <div>
            <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
              Gender
            </label>

            <div className="flex flex-wrap gap-x-6 gap-y-2 lg:gap-x-5">
              {["Male", "Female", "Other"].map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-center gap-2 text-sm text-[#EDCAEB]/80 lg:text-xs"
                >
                  <input
                    type="radio"
                    name="gender"
                    value={item}
                    checked={form.gender === item}
                    onChange={handleChange}
                    required
                    className="accent-[#AE42AD]"
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>

          {/* Marital status is optional. */}
          <div>
            <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
              Marital Status
            </label>

            <div className="flex flex-wrap gap-x-6 gap-y-2 lg:gap-x-5">
              {["Single", "Married", "Other"].map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-center gap-2 text-sm text-[#EDCAEB]/80 lg:text-xs"
                >
                  <input
                    type="radio"
                    name="maritalStatus"
                    value={item}
                    checked={form.maritalStatus === item}
                    onChange={handleChange}
                    className="accent-[#AE42AD]"
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-300 lg:py-1.5 lg:text-xs">
              {error}
            </p>
          )}

          {/* Register button */}
          <Button
            variant="default"
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#9D3495] py-3 text-sm font-semibold text-[#F7EDF7] shadow-lg shadow-[#9D3495]/20 transition duration-300 hover:-translate-y-0.5 hover:bg-[#CA63C3] hover:shadow-[#CA63C3]/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 lg:py-2.5"
          >
            {loading
              ? isProfileCompletion ? "Saving Profile..." : "Creating Account..."
              : isProfileCompletion ? "Complete Profile" : "Create Account"}
          </Button>

        </form>

        {/* Login link */}
        {!isProfileCompletion && <p className="mt-4 text-center text-sm text-[#EDCAEB]/70 lg:mt-3 lg:text-xs">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#D585D0] transition hover:text-[#CA63C3]"
          >
            Login
          </Link>
        </p>}

      </section>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#120712] text-sm text-[#EDCAEB]/70">
          Loading registration form...
        </main>
      }
    >
      <RegisterPageContent />
    </Suspense>
  );
}
