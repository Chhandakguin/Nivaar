import type { ReactNode } from "react";
import { nivaarFontVariablesClass } from "./fonts";
import styles from "./nivaar.module.css";

export interface NivaarSurfaceProps {
  children: ReactNode;
  withSkyAtmosphere?: boolean;
  withBottomNavPadding?: boolean;
  className?: string;
}

export function NivaarSurface({
  children,
  withSkyAtmosphere = true,
  withBottomNavPadding = false,
  className,
}: NivaarSurfaceProps) {
  const classes = [
    nivaarFontVariablesClass,
    styles.theme,
    withSkyAtmosphere ? styles.skyAtmosphere : "",
    withBottomNavPadding ? styles.surfaceWithBottomNav : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return <div className={classes}>{children}</div>;
}
