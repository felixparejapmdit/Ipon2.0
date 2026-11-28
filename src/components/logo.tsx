export function Logo({ compact = false }: { readonly compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg aria-hidden="true" viewBox="0 0 64 64" className={compact ? 'size-7' : 'size-8'}>
        <rect width="64" height="64" rx="15" fill="#0a0e1a" />
        <circle cx="32" cy="32" r="19" fill="none" stroke="#f0b429" strokeWidth="3.5" />
        <rect x="22" y="33" width="5.5" height="9" rx="2.5" fill="#f0b429" />
        <rect x="29.25" y="28" width="5.5" height="14" rx="2.5" fill="#f0b429" />
        <rect x="36.5" y="22.5" width="5.5" height="19.5" rx="2.5" fill="#f0b429" />
      </svg>
      <span className="font-wide text-[17px] font-bold tracking-[0.12em]">IPON</span>
    </span>
  )
}
