"use client";

import * as React from "react";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const DropdownMenu = MenuPrimitive.Root;
export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuGroup = MenuPrimitive.Group;

export const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof MenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof MenuPrimitive.Content>
>(({ className, sideOffset = 8, ...props }, ref) => (
  <MenuPrimitive.Portal><MenuPrimitive.Content ref={ref} sideOffset={sideOffset} className={cn("ui-pop-in z-[120] min-w-52 overflow-hidden rounded-xl border border-white/10 bg-[#211522] p-1.5 text-[#F7EDF7] shadow-[0_18px_50px_rgba(0,0,0,0.45)]", className)} {...props} /></MenuPrimitive.Portal>
));
DropdownMenuContent.displayName = MenuPrimitive.Content.displayName;

export const DropdownMenuLabel = React.forwardRef<
  React.ElementRef<typeof MenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof MenuPrimitive.Label>
>(({ className, ...props }, ref) => <MenuPrimitive.Label ref={ref} className={cn("px-2.5 py-2 text-base font-semibold text-white", className)} {...props} />);
DropdownMenuLabel.displayName = MenuPrimitive.Label.displayName;

export const DropdownMenuItem = React.forwardRef<
  React.ElementRef<typeof MenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof MenuPrimitive.Item>
>(({ className, ...props }, ref) => <MenuPrimitive.Item ref={ref} className={cn("relative flex cursor-default select-none items-center gap-2 rounded-lg px-2.5 py-2 text-base text-[#EDCAEB]/80 outline-none transition-colors focus:bg-[#AE42AD]/15 focus:text-white data-[disabled]:pointer-events-none data-[disabled]:opacity-45", className)} {...props} />);
DropdownMenuItem.displayName = MenuPrimitive.Item.displayName;

export function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Separator>) {
  return <MenuPrimitive.Separator className={cn("-mx-1 my-1 h-px bg-white/10", className)} {...props} />;
}
