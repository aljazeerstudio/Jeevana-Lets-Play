"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithPhoneNumber,
  sendPasswordResetEmail,
  type User,
  type ConfirmationResult,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

function getErrorMessage(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [phoneMode, setPhoneMode] = useState(false);
  const [otpSent, setOtpSent] = useState(false);

  const [confirmation, setConfirmation] =
    useState<ConfirmationResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const recaptcha = useRef<RecaptchaVerifier | null>(null);

  // EMAIL AND PASSWORD LOGIN
  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
      router.push("/welcome");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to login."));
    } finally {
      setLoading(false);
    }
  }

  // GOOGLE LOGIN
  async function handleGoogleLogin() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
      router.push("/welcome");
    } catch (err) {
      setError(getErrorMessage(err, "Google login failed."));
    } finally {
      setLoading(false);
    }
  }

  // SEND PHONE OTP
  async function handleSendOTP() {
    setError("");
    setSuccess("");

    const formattedPhone = phone.trim();

    if (!/^\+[1-9]\d{7,14}$/.test(formattedPhone)) {
      setError("Enter a valid phone number with country code. Example: +919876543210");
      return;
    }

    setLoading(true);

    try {
      const auth = getFirebaseAuth();

      if (!recaptcha.current) {
        recaptcha.current = new RecaptchaVerifier(auth, "recaptcha-container", {
          size: "invisible",
        });
      }

      const result = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        recaptcha.current
      );

      setConfirmation(result);
      setOtpSent(true);
      setSuccess("Verification code sent successfully!");
    } catch (err) {
      recaptcha.current?.clear();
      recaptcha.current = null;
      setError(getErrorMessage(err, "Unable to send OTP. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  // VERIFY PHONE OTP
  async function handleVerifyOTP() {
    setError("");
    setSuccess("");

    if (!confirmation || !/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      await confirmation.confirm(otp);
      router.push("/welcome");
    } catch {
      setError("Invalid or expired OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // FORGOT PASSWORD
  async function handleForgotPassword() {
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }

    setLoading(true);

    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
      setSuccess("Password reset link sent to your email.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to send reset email."));
    } finally {
      setLoading(false);
    }
  }

  // COMMON STYLES
  const inputStyle =
    "w-full rounded-xl border border-[#D585D0]/25 bg-[#120712]/50 px-4 py-3 text-[#F7EDF7] outline-none transition duration-300 placeholder:text-[#EDCAEB]/40 focus:border-[#AE42AD] focus:bg-[#241524]/80 focus:ring-2 focus:ring-[#AE42AD]/20";

  const primaryButton =
    "w-full rounded-xl bg-[#9D3495] py-3 font-semibold text-[#F7EDF7] shadow-lg shadow-[#9D3495]/20 transition duration-300 hover:-translate-y-0.5 hover:bg-[#CA63C3] hover:shadow-[#CA63C3]/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#120712] px-4 py-10">

      {/* BACKGROUND VIDEO */}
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

      {/* DARK PURPLE OVERLAY */}
      <div className="fixed inset-0 -z-10 bg-[#120712]/55" />

      {/* LOGIN CARD */}
      <section className="w-full max-w-md rounded-3xl border border-[#D585D0]/25 bg-[#1B101B]/65 p-7 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-10">

        {/* BRAND */}
        <div className="mb-8 text-center">

          <h1 className="text-3xl font-bold tracking-wide text-[#F7EDF7]">
          {"LET'S PLAY"}
          </h1>

          <p className="mt-2 text-sm text-[#EDCAEB]/75">
            Welcome back! Login to continue.
          </p>

        </div>

        {/* GOOGLE LOGIN */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#D585D0]/30 bg-[#241524]/70 py-3 font-semibold text-[#F7EDF7] shadow-lg shadow-black/10 transition duration-300 hover:-translate-y-0.5 hover:border-[#D585D0]/60 hover:bg-[#351235]/80 disabled:opacity-50"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F7EDF7] text-sm font-bold text-[#9D3495]">
            G
          </span>

          Continue with Google
        </button>

        {/* PHONE LOGIN */}
        <button
          type="button"
          onClick={() => {
            setPhoneMode(!phoneMode);
            setOtpSent(false);
            setConfirmation(null);
            setOtp("");
            setError("");
            setSuccess("");
          }}
          disabled={loading}
          className="mt-3 flex w-full items-center justify-center gap-3 rounded-xl border border-[#AE42AD]/40 bg-[#351235]/60 py-3 font-semibold text-[#F7EDF7] transition duration-300 hover:-translate-y-0.5 hover:border-[#D585D0]/70 hover:bg-[#351235] disabled:opacity-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="5" y="2" width="14" height="20" rx="2" />
            <path d="M12 18h.01" />
          </svg>

          Continue with Phone Number
        </button>

        {/* PHONE OTP SECTION */}
        {phoneMode && (
          <div className="mt-5 space-y-3 rounded-xl border border-[#D585D0]/20 bg-[#120712]/40 p-4">

            <h2 className="text-center font-semibold text-[#F7EDF7]">
              {otpSent ? "Verify Your Phone Number" : "Phone Verification"}
            </h2>

            {!otpSent ? (
              <>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91XXXXXXXXXX"
                  className={inputStyle}
                  disabled={loading}
                />

                <button
                  type="button"
                  onClick={handleSendOTP}
                  disabled={loading}
                  className={primaryButton}
                >
                  {loading ? "Sending OTP..." : "Send OTP"}
                </button>
              </>
            ) : (
              <>
                <p className="text-center text-xs text-[#EDCAEB]/70">
                  Enter the 6-digit verification code sent to your phone.
                </p>

                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="Enter 6-digit OTP"
                  className={`${inputStyle} text-center tracking-[0.4em]`}
                  disabled={loading}
                />

                <button
                  type="button"
                  onClick={handleVerifyOTP}
                  disabled={loading || otp.length !== 6}
                  className={primaryButton}
                >
                  {loading ? "Verifying..." : "Verify & Login"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setConfirmation(null);
                    setOtp("");
                    setError("");
                    setSuccess("");
                  }}
                  className="w-full text-sm text-[#D585D0] hover:text-[#CA63C3]"
                >
                  Change phone number
                </button>
              </>
            )}

          </div>
        )}

        {/* DIVIDER */}
        <div className="my-6 flex items-center gap-3">

          <div className="h-px flex-1 bg-[#D585D0]/25" />

          <span className="text-xs font-medium tracking-wider text-[#EDCAEB]/60">
            OR CONTINUE WITH EMAIL
          </span>

          <div className="h-px flex-1 bg-[#D585D0]/25" />

        </div>

        {/* EMAIL AND PASSWORD LOGIN */}
        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium text-[#EDCAEB]">
              Email Address
            </label>

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              className={inputStyle}
            />
          </div>

          <div>

            <label className="mb-2 block text-sm font-medium text-[#EDCAEB]">
              Password
            </label>

            <div className="relative">

              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                className={`${inputStyle} pr-16`}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-[#D585D0] transition hover:text-[#CA63C3]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>

            </div>

          </div>

          {/* FORGOT PASSWORD */}
          <div className="text-right">

            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={loading}
              className="text-sm text-[#D585D0] transition hover:text-[#CA63C3]"
            >
              Forgot password?
            </button>

          </div>

          {/* LOGIN BUTTON */}
          <button
            type="submit"
            disabled={loading}
            className={primaryButton}
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        {/* ERROR MESSAGE */}
        {error && (
          <p
            aria-live="polite"
            className="mt-4 break-word rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-300"
          >
            {error}
          </p>
        )}

        {/* SUCCESS MESSAGE */}
        {success && (
          <p
            aria-live="polite"
            className="mt-4 break-word rounded-lg border border-[#AE42AD]/30 bg-[#AE42AD]/10 px-3 py-2 text-sm text-[#D585D0]"
          >
            {success}
          </p>
        )}

        {/* REGISTER LINK */}
        <p className="mt-7 text-center text-sm text-[#EDCAEB]/70">

         {"Don't have an account?"}{" "}

          <Link
            href="/register"
            className="font-semibold text-[#D585D0] transition hover:text-[#CA63C3]"
          >
            Register
          </Link>

        </p>

        {/* FIREBASE RECAPTCHA */}
        <div id="recaptcha-container" />

      </section>

    </main>
  );
}