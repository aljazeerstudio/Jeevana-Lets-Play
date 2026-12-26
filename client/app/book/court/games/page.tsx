import { redirect } from "next/navigation";

/**
 * Courts are intentionally NOT divided into separate sport-category lists.
 * The single Book Court discovery flow (`/book/court`) returns the 10 nearest
 * courts together, Haversine-sorted, with any known sport shown only as a
 * descriptive label on each facility card. This legacy route redirects there.
 */
export default function BookCourtGamesRedirectPage() {
  redirect("/book/court");
}
