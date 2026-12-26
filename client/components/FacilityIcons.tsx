import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  Globe2,
  Info,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Star,
  Trophy,
  X,
  type LucideProps,
} from "lucide-react";
import type { FacilityKind } from "@/lib/facilities";

type IconProps = LucideProps & { className?: string; filled?: boolean };

export function GymIcon(props: IconProps) { return <Dumbbell aria-hidden="true" {...props} />; }
export function CourtIcon(props: IconProps) { return <Trophy aria-hidden="true" {...props} />; }
export function FacilityKindIcon({ kind, ...props }: IconProps & { kind: FacilityKind }) {
  return kind === "gym" ? <GymIcon {...props} /> : <CourtIcon {...props} />;
}
export function LocationPinIcon(props: IconProps) { return <MapPin aria-hidden="true" {...props} />; }
export function NavigationIcon(props: IconProps) { return <Navigation aria-hidden="true" {...props} />; }
export function StarIcon({ filled = false, ...props }: IconProps) { return <Star aria-hidden="true" fill={filled ? "currentColor" : "none"} {...props} />; }
export function ClockIcon(props: IconProps) { return <Clock3 aria-hidden="true" {...props} />; }
export function ChevronRightIcon(props: IconProps) { return <ChevronRight aria-hidden="true" {...props} />; }
export function ChevronLeftIcon(props: IconProps) { return <ChevronLeft aria-hidden="true" {...props} />; }
export function ArrowLeftIcon(props: IconProps) { return <ArrowLeft aria-hidden="true" {...props} />; }
export function CloseIcon(props: IconProps) { return <X aria-hidden="true" {...props} />; }
export function PhoneIcon(props: IconProps) { return <Phone aria-hidden="true" {...props} />; }
export function GlobeIcon(props: IconProps) { return <Globe2 aria-hidden="true" {...props} />; }
export function InfoIcon(props: IconProps) { return <Info aria-hidden="true" {...props} />; }
export function CheckIcon(props: IconProps) { return <Check aria-hidden="true" {...props} />; }
export function AlertIcon(props: IconProps) { return <AlertCircle aria-hidden="true" {...props} />; }
export function RefreshIcon(props: IconProps) { return <RefreshCw aria-hidden="true" {...props} />; }
export function CalendarIcon(props: IconProps) { return <CalendarDays aria-hidden="true" {...props} />; }
