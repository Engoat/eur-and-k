/** The Eur and K label: a jersey glyph and the italic wordmark in a navy frame. */
export function JerseyGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path d="M6 30 L30 16 Q50 8 70 16 L94 30 V88 Q94 95 87 95 H13 Q6 95 6 88 Z" fill="currentColor" />
      <path d="M31 17 Q50 7 69 17 L65 24 Q50 15 35 24 Z" fill="#fff" />
      <path d="M35 24 L50 47 L65 24 L59 22 L50 37 L41 22 Z" fill="#fff" />
      <path d="M6 36 L50 66 L94 36 M50 66 V95" fill="none" stroke="#fff" strokeWidth="8" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-[7px] border-[3px] border-marine bg-white p-[3px] text-marine">
      <span className="flex items-center gap-2 rounded-[3px] border border-marine/15 px-1.5 py-0.5">
        <JerseyGlyph className="h-7 w-7 shrink-0" />
        {!compact && (
          <span className="relative px-1 text-[1.35rem] leading-none font-[860] whitespace-nowrap italic [font-stretch:118%]">
            <span className="absolute inset-x-0 -top-0.5 h-px bg-action" />
            Eur and K
            <span className="absolute inset-x-0 -bottom-0.5 h-px bg-action" />
          </span>
        )}
      </span>
    </span>
  );
}
