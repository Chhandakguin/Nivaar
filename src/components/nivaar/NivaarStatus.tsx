import type { HTMLAttributes, ReactNode } from "react";
import { NivaarIcon, type NivaarIconName } from "./NivaarIcons";
import styles from "./nivaar.module.css";

export type NivaarStatusTone =
  | "critical"
  | "critical-soft"
  | "warning"
  | "success"
  | "neutral"
  | "numeric";

export interface NivaarBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: NivaarStatusTone;
  icon?: NivaarIconName;
  showDot?: boolean;
  tabularNums?: boolean;
  children: ReactNode;
}

const BADGE_TONE_CLASSES: Record<NivaarStatusTone, string> = {
  critical: styles.badgeCritical,
  "critical-soft": styles.badgeCriticalSoft,
  warning: styles.badgeWarning,
  success: styles.badgeSuccess,
  neutral: styles.badgeNeutral,
  numeric: styles.badgeNumeric,
};

const DEFAULT_BADGE_ICONS: Partial<Record<NivaarStatusTone, NivaarIconName>> = {
  critical: "emergency",
  "critical-soft": "error",
  warning: "warning",
  success: "verified_user",
};

export function NivaarBadge({
  tone = "neutral",
  icon,
  showDot = false,
  tabularNums = false,
  className,
  children,
  ...props
}: NivaarBadgeProps) {
  const resolvedIcon = icon ?? DEFAULT_BADGE_ICONS[tone];

  return (
    <span
      className={[styles.badge, BADGE_TONE_CLASSES[tone], className ?? ""]
        .filter(Boolean)
        .join(" ")}
      style={tabularNums ? { fontVariantNumeric: "tabular-nums" } : undefined}
      {...props}
    >
      {showDot ? <span className={styles.badgeDot} aria-hidden="true" /> : null}
      {!showDot && resolvedIcon ? (
        <NivaarIcon name={resolvedIcon} size={14} />
      ) : null}
      <span>{children}</span>
    </span>
  );
}

export type NivaarAlertTone = "critical" | "warning" | "success" | "info";

export interface NivaarAlertProps extends HTMLAttributes<HTMLDivElement> {
  tone?: NivaarAlertTone;
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: NivaarIconName;
}

const ALERT_TONE_CLASSES: Record<NivaarAlertTone, string> = {
  critical: styles.alertCritical,
  warning: styles.alertWarning,
  success: styles.alertSuccess,
  info: styles.alertInfo,
};

const DEFAULT_ALERT_ICONS: Record<NivaarAlertTone, NivaarIconName> = {
  critical: "error",
  warning: "warning",
  success: "check_circle",
  info: "info",
};

export function NivaarAlert({
  tone = "info",
  title,
  description,
  action,
  icon,
  className,
  ...props
}: NivaarAlertProps) {
  const resolvedIcon = icon ?? DEFAULT_ALERT_ICONS[tone];

  return (
    <div
      role={tone === "critical" ? "alert" : "status"}
      className={[styles.alert, ALERT_TONE_CLASSES[tone], className ?? ""]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <span style={{ flexShrink: 0, marginBlockStart: "0.125rem", display: "inline-flex" }}>
        <NivaarIcon name={resolvedIcon} size={22} />
      </span>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", flex: 1 }}>
        <p className={styles.labelLg} style={{ margin: 0 }}>
          {title}
        </p>
        {description ? (
          <p className={styles.bodyMd} style={{ margin: 0 }}>
            {description}
          </p>
        ) : null}
        {action ? <div style={{ marginBlockStart: "0.25rem" }}>{action}</div> : null}
      </div>
    </div>
  );
}
