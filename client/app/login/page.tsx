"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithPhoneNumber,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
  type ConfirmationResult,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { clearAuthSessionMarker, markNewLoginSession, truncateForwardHistory } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthPhotoBackground } from "@/components/AuthPhotoBackground";
import { Eye, EyeOff, Smartphone } from "lucide-react";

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
  const loadingRef = useRef(false);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  // Safety: landing on the login page with an existing session ends that
  // session, so browser Back to here + Forward cannot re-enter the app
  // without logging in again. A sign-in already in progress on this page
  // (loading=true: email/Google/phone handlers set it before authenticating)
  // is never interrupted.
  useEffect(() => {
    // Reaching the login page is the session boundary: drop every forward
    // history entry so Chrome's Forward button is disabled and no cached
    // app page can be restored (no flash of the previous session).
    truncateForwardHistory();

    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (user) => {
      if (user && !loadingRef.current) {
        clearAuthSessionMarker();
        void signOut(getFirebaseAuth()).catch(() => undefined);
      }
    });

    // Bfcache restores of this page (Back button) don't re-fire the auth
    // listener above — end the session here too.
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
  }, []);

  // EMAIL AND PASSWORD LOGIN
  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
      await credential.user.getIdToken().catch(() => undefined);
      markNewLoginSession(credential.user.uid);
      router.push("/intro");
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
      const credential = await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
      await credential.user.getIdToken().catch(() => undefined);
      markNewLoginSession(credential.user.uid);
      router.push("/intro");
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

    const phoneDigits = phone.replace(/\D/g, "");

    if (!/^\d{10}$/.test(phoneDigits)) {
      setError("Enter a 10-digit phone number.");
      return;
    }

    // Firebase requires E.164. Users enter their Indian 10-digit number only;
    // the country code is added for the Firebase request.
    const firebasePhoneNumber = `+91${phoneDigits}`;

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
        firebasePhoneNumber,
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
      const credential = await confirmation.confirm(otp);
      // Warm the ID token now so the intro's first authenticated calls
      // don't stall on a cold token for freshly phone-signed-in users.
      await credential.user.getIdToken().catch(() => undefined);
      markNewLoginSession(credential.user.uid);
      router.push("/intro");
    } catch (err) {
      setError(getErrorMessage(err, "Invalid or expired OTP. Please try again."));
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
    "w-full rounded-xl border border-[#D585D0]/25 bg-[#120712]/50 px-4 py-3 text-[#F7EDF7] outline-none transition duration-300 placeholder:text-[#EDCAEB]/40 focus:border-[#AE42AD] focus:bg-[#241524]/80 focus:ring-2 focus:ring-[#AE42AD]/20 lg:py-2.5";

  const primaryButton =
    "w-full rounded-xl bg-[#9D3495] py-3 text-sm font-semibold text-[#F7EDF7] shadow-lg shadow-[#9D3495]/20 transition duration-300 hover:-translate-y-0.5 hover:bg-[#CA63C3] hover:shadow-[#CA63C3]/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 lg:py-2.5";

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-x-hidden overflow-y-auto bg-[#120712] px-4 py-6 sm:py-8 lg:h-dvh lg:overflow-hidden lg:py-3">

      <AuthPhotoBackground />

      {/* LOGIN CARD */}
      <section className="my-auto w-full max-w-md rounded-3xl border border-[#D585D0]/25 bg-[#1B101B]/70 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8 lg:p-7">

        {/* BRAND */}
        <div className="mb-6 text-center lg:mb-5">

          <h1 className="text-3xl font-bold tracking-wide text-[#F7EDF7] lg:text-[1.75rem]">
          {"LET'S PLAY"}
          </h1>

          <p className="mt-1.5 text-sm text-[#EDCAEB]/75 lg:text-xs">
            Welcome back! Login to continue.
          </p>

        </div>

        {/* GOOGLE LOGIN */}
        <Button
          variant="outline"
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#D585D0]/30 bg-[#241524]/70 py-3 text-sm font-semibold text-[#F7EDF7] shadow-lg shadow-black/10 transition duration-300 hover:-translate-y-0.5 hover:border-[#D585D0]/60 hover:bg-[#351235]/80 disabled:opacity-50 lg:py-2.5"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F7EDF7] text-sm font-bold text-[#9D3495]">
            G
          </span>

          Continue with Google
        </Button>

        {/* PHONE LOGIN */}
        <Button
          variant="outline"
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
          className="mt-3 flex w-full items-center justify-center gap-3 rounded-xl border border-[#AE42AD]/40 bg-[#351235]/60 py-3 text-sm font-semibold text-[#F7EDF7] transition duration-300 hover:-translate-y-0.5 hover:border-[#D585D0]/70 hover:bg-[#351235] disabled:opacity-50 lg:py-2.5"
        >
          <Smartphone className="size-5" />

          Continue with Phone Number
        </Button>

        {/* PHONE OTP SECTION */}
        {phoneMode && (
          <div className="mt-5 space-y-3 rounded-xl border border-[#D585D0]/20 bg-[#120712]/40 p-4 lg:mt-3 lg:space-y-2 lg:p-3">

            <h2 className="text-center text-sm font-semibold text-[#F7EDF7] lg:text-[13px]">
              {otpSent ? "Verify Your Phone Number" : "Phone Verification"}
            </h2>

            {!otpSent ? (
              <>
                <Input
                  type="tel"
                  value={phone}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit phone number"
                  className={inputStyle}
                  disabled={loading}
                />

                <Button
                  type="button"
                  onClick={handleSendOTP}
                  disabled={loading}
                  className={primaryButton}
                >
                  {loading ? "Sending OTP..." : "Send OTP"}
                </Button>
              </>
            ) : (
              <>
                <p className="text-center text-xs text-[#EDCAEB]/70">
                  Enter the 6-digit verification code sent to your phone.
                </p>

                <Input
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

                <Button
                  type="button"
                  onClick={handleVerifyOTP}
                  disabled={loading || otp.length !== 6}
                  className={primaryButton}
                >
                  {loading ? "Verifying..." : "Verify & Login"}
                </Button>

                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setConfirmation(null);
                    setOtp("");
                    setError("");
                    setSuccess("");
                  }}
                  className="w-full text-sm text-[#D585D0] hover:text-[#CA63C3] lg:text-xs"
                >
                  Change phone number
                </Button>
              </>
            )}

          </div>
        )}

        {/* DIVIDER */}
        <div className="my-6 flex items-center gap-3 lg:my-4">

          <div className="h-px flex-1 bg-[#D585D0]/25" />

          <span className="text-xs font-medium tracking-wider text-[#EDCAEB]/60 lg:text-[10px]">
            OR CONTINUE WITH EMAIL
          </span>

          <div className="h-px flex-1 bg-[#D585D0]/25" />

        </div>

        {/* EMAIL AND PASSWORD LOGIN */}
        <form onSubmit={handleLogin} className="space-y-5 lg:space-y-3">

          <div>
            <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
              Email Address
            </label>

            <Input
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

            <label className="mb-2 block text-sm font-medium text-[#EDCAEB] lg:mb-1 lg:text-xs">
              Password
            </label>

            <div className="relative">

              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                className={`${inputStyle} pr-16`}
              />

              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-[#D585D0] transition hover:text-[#CA63C3]"
              >
                {showPassword ? <><EyeOff className="size-4" />Hide</> : <><Eye className="size-4" />Show</>}
              </Button>

            </div>

          </div>

          {/* FORGOT PASSWORD */}
          <div className="text-right">

            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={handleForgotPassword}
              disabled={loading}
              className="text-sm text-[#D585D0] transition hover:text-[#CA63C3] lg:text-xs"
            >
              Forgot password?
            </Button>

          </div>

          {/* LOGIN BUTTON */}
          <Button
            type="submit"
            disabled={loading}
            className={primaryButton}
          >
            {loading ? "Logging in..." : "Login"}
          </Button>

        </form>

        {/* ERROR MESSAGE */}
        {error && (
          <p
            aria-live="polite"
            className="mt-4 break-word rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-300 lg:mt-3 lg:py-1.5 lg:text-xs"
          >
            {error}
          </p>
        )}

        {/* SUCCESS MESSAGE */}
        {success && (
          <p
            aria-live="polite"
            className="mt-4 break-word rounded-lg border border-[#AE42AD]/30 bg-[#AE42AD]/10 px-3 py-2 text-sm text-[#D585D0] lg:mt-3 lg:py-1.5 lg:text-xs"
          >
            {success}
          </p>
        )}

        {/* REGISTER LINK */}
        <p className="mt-7 text-center text-sm text-[#EDCAEB]/70 lg:mt-4 lg:text-xs">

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
