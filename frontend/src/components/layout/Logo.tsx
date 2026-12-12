export function Logo({ inverted = false }: { inverted?: boolean }) {
  const mark = inverted ? '#FF6B35' : '#172554';
  const word = inverted ? '#FFFFFF' : '#172554';

  return (
    <span className="inline-flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={mark} />
        <path
          d="M7 18.5 25 10l-6.2 12.2-3.2-3.4L7 18.5Zm8.8 1.6 1.5 4.4 2.2-4.3-3.7-.1Z"
          fill="white"
        />
      </svg>
      <span className="text-lg font-bold tracking-tight" style={{ color: word }}>
        SkyNova
      </span>
    </span>
  );
}
