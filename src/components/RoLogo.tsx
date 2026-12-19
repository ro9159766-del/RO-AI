interface RoLogoProps {
  size?: number;
  className?: string;
}

export function RoLogo({ size = 32, className = '' }: RoLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0B1611" />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="8.5"
        stroke="#C9972C"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      {/* Geometric diamond & emerald lattice inspired by African textile symmetry */}
      <path
        d="M20 6L32 20L20 34L8 20L20 6Z"
        fill="#0E6B43"
        stroke="#D4A534"
        strokeWidth="1.4"
      />
      <path
        d="M20 12.2L26.5 20L20 27.8L13.5 20L20 12.2Z"
        fill="#0B1611"
        stroke="#FAFBF9"
        strokeWidth="1.3"
      />
      <circle cx="20" cy="20" r="2.6" fill="#D4A534" />
    </svg>
  );
}
