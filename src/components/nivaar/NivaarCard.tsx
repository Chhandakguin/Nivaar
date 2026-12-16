import type { HTMLAttributes, ReactNode } from "react";
import styles from "./nivaar.module.css";

export type NivaarCardVariant = "elevated" | "action" | "interactive";

export interface NivaarCardProps extends HTMLAttributes<HTMLElement> {
  as?: "article" | "section" | "div";
  variant?: NivaarCardVariant;
  children: ReactNode;
}

export function NivaarCard({
  as: Component = "article",
  variant = "elevated",
  className,
  children,
  ...props
}: NivaarCardProps) {
  const variantClass =
    variant === "interactive"
      ? styles.cardInteractive
      : variant === "elevated"
        ? styles.cardElevated
        : "";

  return (
    <Component
      className={[styles.card, variantClass, className ?? ""].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
    </Component>
  );
}

export function NivaarCardHeader({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[styles.cardHeader, className ?? ""].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}

export function NivaarCardBody({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[styles.cardBody, className ?? ""].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}

export function NivaarCardFooter({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[styles.cardFooter, className ?? ""].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}
