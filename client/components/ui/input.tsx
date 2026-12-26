import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input ref={ref} type={type} className={cn("h-11 w-full rounded-xl border border-white/10 bg-[#160D17] px-3.5 text-base text-[#F7EDF7] outline-none transition placeholder:text-[#BCA9BD]/45 hover:border-white/20 focus:border-[#D585D0]/60 focus:ring-2 focus:ring-[#D585D0]/15 disabled:cursor-not-allowed disabled:opacity-50", className)} {...props} />
  )
);
Input.displayName = "Input";
