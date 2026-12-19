import { cn } from "@/lib/utils";

export function BrandLogo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className={light ? "fill-primary-foreground/10" : "fill-primary"} />
        <path
          d="M14 24a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v4a4 4 0 0 0 0 8v4a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6v-4a4 4 0 0 0 0-8z"
          className="fill-brand"
        />
        <path
          d="M27 26v12M33 26v5a3 3 0 0 0 6 0v-5M36 31v7"
          className="stroke-navy-deep"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <span
        className={cn(
          "font-display text-lg leading-none font-extrabold tracking-tight",
          light ? "text-primary-foreground" : "text-primary",
        )}
      >
        Smart Campus <span className="text-brand">Food</span>
      </span>
    </span>
  );
}
