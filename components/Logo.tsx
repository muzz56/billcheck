export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        d="M7 3.5h18v24.5l-3-2.2-3 2.2-3-2.2-3 2.2-3-2.2-3 2.2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect x="10.4" y="8.6" width="11.2" height="3.4" rx="1" fill="var(--brand)" />
      <path d="M11.2 17.6l3 3 6.2-6.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
