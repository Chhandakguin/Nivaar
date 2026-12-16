import { NIVAAR_COLORS } from "./tokens";
import styles from "./nivaar.module.css";

export interface NivaarLogoProps {
  variant?: "mark" | "horizontal";
  size?: "sm" | "md" | "lg";
  tone?: "on-sky" | "on-cream";
  decorative?: boolean;
  label?: string;
  className?: string;
}

const MARK_DIMENSIONS = {
  sm: 28,
  md: 34,
  lg: 36,
} as const;

export function NivaarLogo({
  variant = "horizontal",
  size = "lg",
  tone = "on-sky",
  decorative = false,
  label = "Nivaar",
  className,
}: NivaarLogoProps) {
  const markSize = MARK_DIMENSIONS[size];
  const wordmarkColor =
    tone === "on-cream" ? NIVAAR_COLORS.brandCocoa : NIVAAR_COLORS.onBrandSky;
  const wordmarkClass = size === "sm" ? styles.titleMd : styles.titleLg;

  const pinSvg = (
    <svg
      width={markSize}
      height={markSize}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={variant === "mark" && !decorative ? "img" : undefined}
      aria-label={variant === "mark" && !decorative ? label : undefined}
      aria-hidden={variant === "horizontal" || decorative ? true : undefined}
      focusable="false"
    >
      {variant === "mark" && !decorative ? <title>{label}</title> : null}
      <path
        d="M18 3C10.82 3 5 8.82 5 16C5 24.5 18 33 18 33C18 33 31 24.5 31 16C31 8.82 25.18 3 18 3Z"
        fill={NIVAAR_COLORS.brandCocoa}
      />
      <path
        d="M12.5 21V11.5L23.5 21V11.5"
        stroke={NIVAAR_COLORS.brandCream}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.5" cy="11.5" r="2.2" fill={NIVAAR_COLORS.brandSky} />
    </svg>
  );

  if (variant === "mark") {
    return pinSvg;
  }

  return (
    <span
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: size === "sm" ? "0.5rem" : "0.625rem",
      }}
      aria-hidden={decorative ? true : undefined}
    >
      {pinSvg}
      <span className={wordmarkClass} style={{ color: wordmarkColor, fontWeight: 700 }}>
        {label}
      </span>
    </span>
  );
}
