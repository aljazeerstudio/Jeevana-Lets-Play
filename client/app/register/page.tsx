
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
export default function RegisterPage() {
  const router = useRouter();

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

    if (form.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      // 1. Create the account in Firebase Authentication
      const credential = await createUserWithEmailAndPassword(
        getFirebaseAuth(),
        form.email.trim(),
        form.password
      );

      // 2. Generate Firebase ID token
      const idToken = await credential.user.getIdToken();

      // 3. Send profile information to Hono backend
      const response = await fetch(
        `${
          process.env.NEXT_PUBLIC_API_URL ||
          "http://localhost:4000"
        }/api/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            username: form.username.trim(),
            phone: form.phone.trim(),
            occupation: form.occupation,
            sports: form.sports,
            location: form.location,
            gender: form.gender,
            maritalStatus: form.maritalStatus || null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save your profile."
        );
      }

      // 4. Registration completed in Firebase and Neon
      // Sign out so the user can log in normally.
      await signOut(getFirebaseAuth());

      router.push("/login");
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
    "w-full rounded-xl border border-white/15 bg-white/[0.07] px-4 py-3 text-white outline-none transition placeholder:text-white/35 focus:border-violet-400 focus:bg-white/10 focus:ring-2 focus:ring-violet-500/20";

  const selectStyle =
    "w-full rounded-xl border border-white/15 bg-[#1a1d27] px-4 py-3 text-white outline-none transition focus:border-violet-400";

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#090b10] px-4 py-10">

      {/* Background video */}
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="fixed inset-0 -z-20 h-full w-full object-cover"
      >
        <source
          src="/videos/auth-background.mp4"
          type="video/mp4"
        />
      </video>

      {/* Dark overlay */}
      <div className="fixed inset-0 -z-10 bg-black/35" />

      {/* Registration card */}
      <section className="my-auto w-full max-w-2xl rounded-3xl border border-white/20 bg-black/30 p-7 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-10">

        {/* Heading */}
        <div className="mb-7 text-center">
          <h1 className="text-3xl font-bold tracking-wide text-white">
            Create Account
          </h1>

          <p className="mt-2 text-sm text-white/60">
            Join us and get started!
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-5">

          {/* Username and Email */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-white/80">
                Username
              </label>

              <input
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
              <label className="mb-2 block text-sm font-medium text-white/80">
                Email
              </label>

              <input
                name="email"
                type="email"
                placeholder="Enter email"
                value={form.email}
                onChange={handleChange}
                required
                className={inputStyle}
              />
            </div>

          </div>

          {/* Password and Phone */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-white/80">
                Password
              </label>

              <div className="relative">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create password"
                  value={form.password}
                  onChange={handleChange}
                  minLength={6}
                  required
                  className={`${inputStyle} pr-16`}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-violet-300 hover:text-white"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-white/80">
                Phone Number
              </label>

              <input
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-white/80">
                Occupation
              </label>

              <select
                name="occupation"
                value={form.occupation}
                onChange={handleChange}
                required
                className={selectStyle}
              >
                <option value="">Select occupation</option>
                <option>Student</option>
                <option>Employee</option>
                <option>Business Owner</option>
                <option>Self Employed</option>
                <option>Other</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-white/80">
                Sports
              </label>

              <select
                name="sports"
                value={form.sports}
                onChange={handleChange}
                required
                className={selectStyle}
              >
                <option value="">Select sport</option>
                <option>Cricket</option>
                <option>Football</option>
                <option>Basketball</option>
                <option>Badminton</option>
                <option>Tennis</option>
                <option>Swimming</option>
                <option>Gym / Fitness</option>
                <option>Other</option>
              </select>
            </div>

          </div>

          {/* Location */}
          <div>
            <label className="mb-2 block text-sm font-medium text-white/80">
              Location
            </label>

            <select
              name="location"
              value={form.location}
              onChange={handleChange}
              required
              className={selectStyle}
            >
              <option value="">Select location</option>
              <option>Bengaluru</option>
              <option>Hyderabad</option>
              <option>Chennai</option>
              <option>Mumbai</option>
              <option>Delhi</option>
              <option>Other</option>
            </select>
          </div>

          {/* Gender */}
          <div>
            <label className="mb-3 block text-sm font-medium text-white/80">
              Gender
            </label>

            <div className="flex flex-wrap gap-6">
              {["Male", "Female", "Other"].map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-center gap-2 text-sm text-white/75"
                >
                  <input
                    type="radio"
                    name="gender"
                    value={item}
                    checked={form.gender === item}
                    onChange={handleChange}
                    required
                    className="accent-violet-500"
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>

          {/* Marital status - Optional */}
          <div>
            <label className="mb-3 block text-sm font-medium text-white/80">
              Marital Status
            </label>

            <div className="flex flex-wrap gap-6">
              {["Single", "Married", "Other"].map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-center gap-2 text-sm text-white/75"
                >
                  <input
                    type="radio"
                    name="maritalStatus"
                    value={item}
                    checked={form.maritalStatus === item}
                    onChange={handleChange}
                    className="accent-violet-500"
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          {/* Register button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-violet-600 py-3 font-semibold text-white shadow-lg shadow-violet-900/30 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-500 hover:shadow-violet-500/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>

        </form>

        {/* Login link */}
        <p className="mt-6 text-center text-sm text-white/60">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-violet-300 transition hover:text-violet-200"
          >
            Login
          </Link>
        </p>

      </section>
    </main>
  );
}
