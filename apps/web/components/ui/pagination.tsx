"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";

const Pagination = ({ className = "", ...props }: React.ComponentProps<"nav">) => (
  <nav
    role="navigation"
    aria-label="pagination"
    className={`mx-auto flex w-full justify-center ${className}`}
    {...props}
  />
);
Pagination.displayName = "Pagination";

const PaginationContent = React.forwardRef<
  HTMLUListElement,
  React.ComponentProps<"ul">
>(({ className = "", ...props }, ref) => (
  <ul
    ref={ref}
    className={`flex flex-row items-center gap-1 list-none m-0 p-0 ${className}`}
    {...props}
  />
));
PaginationContent.displayName = "PaginationContent";

const PaginationItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentProps<"li">
>(({ className = "", ...props }, ref) => (
  <li ref={ref} className={className} {...props} />
));
PaginationItem.displayName = "PaginationItem";

type PaginationLinkProps = {
  isActive?: boolean;
  disabled?: boolean;
  size?: "default" | "sm" | "icon";
} & React.ComponentProps<"a">;

const PaginationLink = ({
  className = "",
  isActive,
  disabled,
  size = "icon",
  onClick,
  href = "#",
  ...props
}: PaginationLinkProps) => {
  const sizeClass =
    size === "icon"
      ? "h-9 w-9 px-0"
      : size === "sm"
      ? "h-8 px-2.5 text-xs"
      : "h-9 px-3.5 text-sm";

  const activeClass = isActive
    ? "border border-gray-200 bg-white text-gray-900 shadow-2xs font-semibold"
    : "border border-transparent bg-transparent text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium";

  const disabledClass = disabled
    ? "pointer-events-none opacity-40 cursor-not-allowed"
    : "cursor-pointer";

  return (
    <a
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-disabled={disabled ? "true" : undefined}
      tabIndex={disabled ? -1 : undefined}
      onClick={(e) => {
        if (href === "#" || disabled) {
          e.preventDefault();
        }
        if (!disabled && onClick) {
          onClick(e);
        }
      }}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm transition-colors no-underline select-none ${sizeClass} ${activeClass} ${disabledClass} ${className}`}
      {...props}
    />
  );
};
PaginationLink.displayName = "PaginationLink";

const PaginationPrevious = ({
  className = "",
  ...props
}: React.ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to previous page"
    size="default"
    className={`gap-1 pl-2.5 pr-3 ${className}`}
    {...props}
  >
    <ChevronLeft className="h-4 w-4 shrink-0" />
    <span className="hidden sm:inline">Previous</span>
  </PaginationLink>
);
PaginationPrevious.displayName = "PaginationPrevious";

const PaginationNext = ({
  className = "",
  ...props
}: React.ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to next page"
    size="default"
    className={`gap-1 pl-3 pr-2.5 ${className}`}
    {...props}
  >
    <span className="hidden sm:inline">Next</span>
    <ChevronRight className="h-4 w-4 shrink-0" />
  </PaginationLink>
);
PaginationNext.displayName = "PaginationNext";

const PaginationEllipsis = ({
  className = "",
  ...props
}: React.ComponentProps<"span">) => (
  <span
    aria-hidden
    className={`flex h-9 w-9 items-center justify-center text-gray-500 ${className}`}
    {...props}
  >
    <MoreHorizontal className="h-4 w-4" />
    <span className="sr-only">More pages</span>
  </span>
);
PaginationEllipsis.displayName = "PaginationEllipsis";

export interface AppPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
  showWhenSinglePage?: boolean;
}

/**
 * Generates page slots (numbers and 'ellipsis') matching the shadcn/ui Pagination style:
 * < Previous   1  [2]  3  ...  10   Next >
 */
function buildPageTokens(currentPage: number, totalPages: number): Array<number | "ellipsis-left" | "ellipsis-right"> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const tokens: Array<number | "ellipsis-left" | "ellipsis-right"> = [];

  if (currentPage <= 3) {
    tokens.push(1, 2, 3, 4, "ellipsis-right", totalPages);
  } else if (currentPage >= totalPages - 2) {
    tokens.push(1, "ellipsis-left", totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
  } else {
    tokens.push(1, "ellipsis-left", currentPage - 1, currentPage, currentPage + 1, "ellipsis-right", totalPages);
  }

  return tokens;
}

/**
 * Drop-in stateful pagination bar built with the exact shadcn/ui Pagination primitives.
 */
function AppPagination({
  currentPage,
  totalPages,
  onPageChange,
  className = "",
  showWhenSinglePage = false,
}: AppPaginationProps) {
  if (!showWhenSinglePage && totalPages <= 1) return null;

  const safeTotal = Math.max(1, totalPages);
  const safeCurrent = Math.min(Math.max(1, currentPage), safeTotal);
  const tokens = buildPageTokens(safeCurrent, safeTotal);

  return (
    <Pagination className={`!w-auto !mx-0 shrink-0 ${className}`}>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            disabled={safeCurrent <= 1}
            onClick={() => {
              if (safeCurrent > 1) onPageChange(safeCurrent - 1);
            }}
          />
        </PaginationItem>

        {tokens.map((token) =>
          typeof token === "number" ? (
            <PaginationItem key={token}>
              <PaginationLink
                isActive={token === safeCurrent}
                onClick={() => {
                  if (token !== safeCurrent) onPageChange(token);
                }}
              >
                {token}
              </PaginationLink>
            </PaginationItem>
          ) : (
            <PaginationItem key={token}>
              <PaginationEllipsis />
            </PaginationItem>
          )
        )}

        <PaginationItem>
          <PaginationNext
            disabled={safeCurrent >= safeTotal}
            onClick={() => {
              if (safeCurrent < safeTotal) onPageChange(safeCurrent + 1);
            }}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  AppPagination,
};

