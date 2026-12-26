import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D585D0]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#120712] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[#AE42AD] text-white shadow-sm hover:bg-[#BE55B8]",
        secondary: "border border-white/10 bg-white/[0.06] text-[#F7EDF7] hover:bg-white/[0.1]",
        outline: "border border-[#D585D0]/25 bg-transparent text-[#F7EDF7] hover:border-[#D585D0]/50 hover:bg-[#D585D0]/[0.07]",
        ghost: "text-[#EDCAEB]/75 hover:bg-white/[0.06] hover:text-white",
        destructive: "bg-[#C43D55] text-white hover:bg-[#D64B64]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-sm",
        lg: "h-11 px-5",
        icon: "size-10 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Component = asChild ? Slot : "button";
    return <Component ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
  }
);
Button.displayName = "Button";

export { buttonVariants };
