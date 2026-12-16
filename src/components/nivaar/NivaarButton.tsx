import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./nivaar.module.css";

export type NivaarButtonVariant =
  | "primary"
  | "secondary"
  | "cream"
  | "ghost"
  | "success"
  | "critical";

export type NivaarButtonSize = "md" | "lg";

interface SharedButtonVisualProps {
  variant?: NivaarButtonVariant;
  size?: NivaarButtonSize;
  fullWidth?: boolean;
  iconOnly?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<NivaarButtonVariant, string> = {
  primary: styles.buttonPrimary,
  secondary: styles.buttonSecondary,
  cream: styles.buttonCream,
  ghost: styles.buttonGhost,
  success: styles.buttonSuccess,
  critical: styles.buttonCritical,
};

export function getNivaarButtonClassName({
  variant = "primary",
  size = "md",
  fullWidth = false,
  iconOnly = false,
  className,
}: SharedButtonVisualProps): string {
  return [
    styles.button,
    styles.focusRing,
    VARIANT_CLASSES[variant],
    size === "lg" ? styles.buttonLg : "",
    fullWidth ? styles.buttonFull : "",
    iconOnly ? styles.buttonIconOnly : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export type NivaarButtonProps = SharedButtonVisualProps &
  ButtonHTMLAttributes<HTMLButtonElement> &
  (
    | {
        iconOnly: true;
        "aria-label": string;
        children?: ReactNode;
      }
    | {
        iconOnly?: false;
        children: ReactNode;
      }
  );

export function NivaarButton({
  variant = "primary",
  size = "md",
  fullWidth = false,
  iconOnly = false,
  leadingIcon,
  trailingIcon,
  className,
  type = "button",
  children,
  ...props
}: NivaarButtonProps) {
  return (
    <button
      type={type}
      className={getNivaarButtonClassName({
        variant,
        size,
        fullWidth,
        iconOnly,
        className,
      })}
      {...props}
    >
      {leadingIcon}
      {children}
      {trailingIcon}
    </button>
  );
}

export interface NivaarLinkButtonProps
  extends SharedButtonVisualProps,
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  children: ReactNode;
}

export function NivaarLinkButton({
  href,
  variant = "primary",
  size = "md",
  fullWidth = false,
  iconOnly = false,
  leadingIcon,
  trailingIcon,
  className,
  children,
  ...props
}: NivaarLinkButtonProps) {
  const classes = getNivaarButtonClassName({
    variant,
    size,
    fullWidth,
    iconOnly,
    className,
  });

  const isExternal =
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:");

  if (isExternal) {
    return (
      <a href={href} className={classes} {...props}>
        {leadingIcon}
        {children}
        {trailingIcon}
      </a>
    );
  }

  return (
    <Link href={href} className={classes} {...props}>
      {leadingIcon}
      {children}
      {trailingIcon}
    </Link>
  );
}
