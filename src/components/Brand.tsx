export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={`${className} shrink-0`} viewBox="0 0 36 36" fill="none">
      <rect x="1" y="1" width="34" height="34" rx="11" className="fill-blue-700" />
      <path d="M10 26V10h3.4l7.6 10.2V10H24v16h-3.3L13 15.7V26h-3z" className="fill-white" />
      <circle cx="28" cy="26" r="2.4" className="fill-emerald-400" />
    </svg>
  );
}

export function Wordmark({
  className = 'text-lg',
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <span className={`wordmark whitespace-nowrap leading-none ${light ? 'text-white' : 'text-slate-900'} ${className}`}>
      NUB <span className={light ? 'text-emerald-300' : 'text-blue-700'}>Connect</span>
    </span>
  );
}

export function Brand({ wordmarkClassName = 'text-lg', light = false }: { wordmarkClassName?: string; light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      <Wordmark className={wordmarkClassName} light={light} />
    </span>
  );
}
