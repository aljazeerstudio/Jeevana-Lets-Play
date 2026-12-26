import { FootballLoadingBar } from "@/components/FootballLoading";

export function AppPageShell({
  children,
  scrollable = false,
  constrained = false,
}: {
  children: React.ReactNode;
  scrollable?: boolean;
  constrained?: boolean;
}) {
  return (
    <div
      className={`relative isolate flex min-h-[100dvh] flex-col overflow-x-clip bg-[#120712] text-[#F7EDF7] ${
        constrained
          ? "h-[100dvh] overflow-hidden"
          : scrollable
            ? ""
            : "lg:h-[100dvh] lg:overflow-hidden"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        {/* floodlight glow from the top of the arena */}
        <div className="absolute -top-48 left-1/2 h-[440px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,227,163,0.10),transparent)] blur-2xl" />
        {/* faint hint of the brand colour, low and subtle */}
        <div className="absolute -bottom-80 -left-32 h-[480px] w-[480px] rounded-full bg-[#AE42AD]/10 blur-[140px]" />
        {/* chalk pitch markings: centre circle + halfway line */}
        <div aria-hidden="true" className="absolute left-1/2 top-[30%] size-[580px] -translate-x-1/2 rounded-full border border-white/[0.045]" />
        <div aria-hidden="true" className="absolute left-1/2 top-[30%] h-px w-full translate-y-[290px] bg-white/[0.035]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(247,237,247,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(247,237,247,0.7) 1px, transparent 1px)",
            backgroundSize: "58px 58px",
          }}
        />
      </div>
      {children}
    </div>
  );
}

export function AppPageLoading({ label }: { label: string }) {
  return (
    <AppPageShell>
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-5 px-4">
        <FootballLoadingBar />
        <span className="text-sm text-[#EDCAEB]/65">{label}</span>
      </main>
    </AppPageShell>
  );
}

