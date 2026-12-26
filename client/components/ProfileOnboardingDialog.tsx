"use client";

import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ProfileOnboardingDialog({ onComplete }: { onComplete: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onComplete(); }}>
      <DialogContent data-testid="profile-onboarding-dialog" className="max-w-md rounded-[28px] border-[#D585D0]/30 p-6 sm:p-7">
        <DialogTitle className="text-2xl font-bold text-[#F7EDF7]">Complete your profile</DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-[#EDCAEB]/65">Add a few details to help us personalize your Let&apos;s Play experience.</DialogDescription>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" onClick={onComplete}>Do it later</Button>
          <Button asChild><Link href="/profile" onClick={onComplete}>Go to profile</Link></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
