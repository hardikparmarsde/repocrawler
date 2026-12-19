interface LogoMarkProps {
  className?: string;
}

/** The crawler: a commit node for a body, hanging from its commit line. Decorative, so keep the name in text beside it. */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg className={className} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <rect width="32" height="32" rx="7.5" fill="#34d399" />
      <g fill="none" stroke="#04130d" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 0v13M11.7 15.1 7 12.5V7M20.3 15.1 25 12.5V7M11.7 20.5 7 23.1v5M20.3 20.5l4.7 2.6v5" />
        <circle cx="16" cy="17.8" r="4.8" />
      </g>
    </svg>
  );
}
