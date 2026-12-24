interface BrandLogoProps {
  /** `light` renders white text for dark hero panels. */
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

const SIZE = {
  sm: { box: 'h-8 w-8 rounded-lg', icon: 'h-5 w-5', title: 'text-base', sub: 'text-[9px]' },
  md: { box: 'h-10 w-10 rounded-xl', icon: 'h-6 w-6', title: 'text-lg', sub: 'text-[10px]' },
  lg: { box: 'h-12 w-12 rounded-2xl', icon: 'h-7 w-7', title: 'text-xl', sub: 'text-[10px]' },
} as const;

export default function BrandLogo({ theme = 'dark', size = 'md' }: BrandLogoProps) {
  const s = SIZE[size];
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`${s.box} grid shrink-0 place-items-center bg-brand text-white shadow-warm`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" fill="none" className={s.icon}>
          <path
            d="M14 8.6c-1.9-.9-4.6-.4-4.6 2 0 1.5 1.2 2.4 2.4 3.1 1.3.8 2.2 1.4 2.2 2.5 0 1.2-1 2-2.4 2-1.4 0-2.5-.9-3-1.9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M14 8.6c1.9-.9 4.6-.4 4.6 2 0 1.5-1.2 2.4-2.4 3.1-1.3.8-2.2 1.4-2.2 2.5 0 1.2 1 2 2.4 2 1.4 0 2.5-.9 3-1.9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="14" cy="5.2" r="1.6" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-heading ${s.title} font-extrabold tracking-tight ${
            theme === 'light' ? 'text-white' : 'text-cocoa'
          }`}
        >
          HomeBaker
        </span>
        <span
          className={`${s.sub} mt-1 font-semibold uppercase tracking-[0.18em] ${
            theme === 'light' ? 'text-white/60' : 'text-taupe'
          }`}
        >
          Marketplace
        </span>
      </span>
    </span>
  );
}
