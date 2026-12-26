"use client";

import { FACILITIES_PER_PAGE } from "@/lib/facilities";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FacilityPaginationProps {
  totalItems: number;
  currentPage: number;
  accent: string;
  onPageChange: (page: number) => void;
}

export function FacilityPagination({
  totalItems,
  currentPage,
  accent,
  onPageChange,
}: FacilityPaginationProps) {
  if (totalItems <= 0) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / FACILITIES_PER_PAGE));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (safePage - 1) * FACILITIES_PER_PAGE;
  const endIndex = Math.min(startIndex + FACILITIES_PER_PAGE, totalItems);
  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1
  );

  return (
    <nav
      aria-label="Facility results pagination"
      data-testid="facility-pagination"
      className="mt-7 flex flex-col items-center justify-between gap-4 rounded-[22px] border border-[#F7EDF7]/10 bg-[#1A0E1A]/75 px-4 py-4 backdrop-blur-md sm:flex-row sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-[#EDCAEB]/70 sm:justify-start">
        <span data-testid="pagination-summary" className="font-medium text-[#F7EDF7]">
          Showing {startIndex + 1}–{endIndex} of {totalItems}
        </span>
        <span className="text-[#EDCAEB]/45" aria-hidden="true">
          •
        </span>
        <span data-testid="pagination-current" aria-live="polite">
          Page {safePage} of {totalPages}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-3.5 text-xs font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#F7EDF7]/15 disabled:hover:bg-[#F7EDF7]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
        ><ChevronLeft />Previous</Button>

        <div className="flex items-center gap-1.5">
          {pageNumbers.map((page) => {
            const isActive = page === safePage;

            return (
              <Button
                variant={isActive ? "default" : "ghost"}
                size="icon"
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                aria-current={isActive ? "page" : undefined}
                aria-label={`Page ${page}`}
                data-testid={`pagination-page-${page}`}
                className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
                style={
                  isActive
                    ? {
                        borderColor: `${accent}88`,
                        backgroundColor: `${accent}24`,
                        color: accent,
                      }
                  : { borderColor: "rgba(247, 237, 247, 0.12)", color: "rgba(237, 202, 235, 0.7)" }
                }
              >
                {page}
              </Button>
            );
          })}
        </div>

        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-[#F7EDF7]/15 bg-[#F7EDF7]/[0.04] px-3.5 text-xs font-semibold text-[#EDCAEB] transition hover:border-[#EDCAEB]/35 hover:bg-[#F7EDF7]/[0.08] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#F7EDF7]/15 disabled:hover:bg-[#F7EDF7]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EDCAEB]/50"
        ><ChevronRight />Next</Button>
      </div>
    </nav>
  );
}
