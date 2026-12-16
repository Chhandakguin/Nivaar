import type { SVGProps } from "react";

export type NivaarIconName =
  | "add_a_photo"
  | "add_circle"
  | "arrow_back"
  | "arrow_forward"
  | "assignment"
  | "assignment_ind"
  | "check_circle"
  | "chevron_down"
  | "close"
  | "content_copy"
  | "dashboard"
  | "emergency"
  | "engineering"
  | "error"
  | "fact_check"
  | "flag"
  | "home"
  | "how_to_vote"
  | "info"
  | "lightbulb"
  | "location_disabled"
  | "location_on"
  | "map"
  | "menu"
  | "mic"
  | "my_location"
  | "person"
  | "photo_camera"
  | "photo_library"
  | "report_problem"
  | "schedule"
  | "send"
  | "timer"
  | "verified_user"
  | "warning"
  | "wifi_off";

export interface NivaarIconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: NivaarIconName;
  size?: number;
}

export function NivaarIcon({
  name,
  size = 20,
  className,
  "aria-hidden": ariaHidden = true,
  ...props
}: NivaarIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": ariaHidden,
    focusable: false,
    className,
    ...props,
  };

  switch (name) {
    case "add_a_photo":
      return (
        <svg {...common}>
          <path d="M5 7h2l1.5-2h7L17 7h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
          <circle cx="12" cy="13.5" r="3.2" />
          <path d="M18 3v4M16 5h4" />
        </svg>
      );
    case "add_circle":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
    case "arrow_back":
      return (
        <svg {...common}>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      );
    case "arrow_forward":
      return (
        <svg {...common}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case "assignment":
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4.5h6M9 10h6M9 14h6M9 18h4" />
        </svg>
      );
    case "assignment_ind":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="17" rx="2" />
          <circle cx="12" cy="10.5" r="2.2" />
          <path d="M8.5 17.5a3.8 3.8 0 0 1 7 0" />
        </svg>
      );
    case "check_circle":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.2 2.3 2.3 4.7-4.8" />
        </svg>
      );
    case "chevron_down":
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    case "content_copy":
      return (
        <svg {...common}>
          <rect x="9" y="9" width="11" height="12" rx="2" />
          <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
        </svg>
      );
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="8" height="9" rx="1.5" />
          <rect x="13" y="3" width="8" height="5" rx="1.5" />
          <rect x="13" y="10" width="8" height="11" rx="1.5" />
          <rect x="3" y="14" width="8" height="7" rx="1.5" />
        </svg>
      );
    case "emergency":
      return (
        <svg {...common}>
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
        </svg>
      );
    case "engineering":
      return (
        <svg {...common}>
          <path d="M5 13a7 7 0 0 1 14 0" />
          <path d="M4 13h16M12 6V4M7 17h10l1 3H6l1-3Z" />
        </svg>
      );
    case "error":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16h.01" />
        </svg>
      );
    case "fact_check":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M7 10h4M7 14h3M14.5 12.5l1.7 1.7 3.3-3.4" />
        </svg>
      );
    case "flag":
      return (
        <svg {...common}>
          <path d="M5 21V4" />
          <path d="M5 4h11l-1.8 4L16 12H5" />
        </svg>
      );
    case "home":
      return (
        <svg {...common}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
        </svg>
      );
    case "how_to_vote":
      return (
        <svg {...common}>
          <path d="M18 13v6a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-6" />
          <path d="M8 10.5 11.2 13.5 17 7.5" />
          <path d="M4 13h16" />
        </svg>
      );
    case "info":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
      );
    case "lightbulb":
      return (
        <svg {...common}>
          <path d="M9 18h6M10 21h4" />
          <path d="M8.5 14.5A5.5 5.5 0 1 1 15.5 14.5c-.7.6-1.2 1.4-1.4 2.5h-4.2c-.2-1.1-.7-1.9-1.4-2.5Z" />
        </svg>
      );
    case "location_disabled":
      return (
        <svg {...common}>
          <path d="m3 3 18 18" />
          <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 1.6-4.3M10.2 3.8A6.5 6.5 0 0 1 18.5 10c0 2-.9 4.2-2.2 6" />
        </svg>
      );
    case "location_on":
      return (
        <svg {...common}>
          <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" />
          <circle cx="12" cy="10" r="2.2" />
        </svg>
      );
    case "map":
      return (
        <svg {...common}>
          <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z" />
          <path d="M9 4v13.5M15 6.5V20" />
        </svg>
      );
    case "menu":
      return (
        <svg {...common}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case "mic":
      return (
        <svg {...common}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" />
        </svg>
      );
    case "my_location":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="7" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
      );
    case "person":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      );
    case "photo_camera":
      return (
        <svg {...common}>
          <path d="M4 8h3l1.5-2h7L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" />
          <circle cx="12" cy="14" r="3.2" />
        </svg>
      );
    case "photo_library":
      return (
        <svg {...common}>
          <rect x="6" y="4" width="15" height="13" rx="2" />
          <path d="M3 8v10a2 2 0 0 0 2 2h12" />
          <path d="m8 14 3.2-3.2a1 1 0 0 1 1.4 0L16 14l2-2 3 3" />
        </svg>
      );
    case "report_problem":
      return (
        <svg {...common}>
          <path d="M10.3 4.2 2.8 17.3A1.7 1.7 0 0 0 4.3 20h15.4a1.7 1.7 0 0 0 1.5-2.7L13.7 4.2a1.9 1.9 0 0 0-3.4 0Z" />
          <path d="M12 9.5v4.2M12 17h.01" />
        </svg>
      );
    case "schedule":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      );
    case "send":
      return (
        <svg {...common}>
          <path d="m21 3-9 18-3-7-7-3 19-8Z" />
          <path d="m21 3-12 11" />
        </svg>
      );
    case "timer":
      return (
        <svg {...common}>
          <path d="M9 3h6M12 14l3-3" />
          <circle cx="12" cy="14" r="7" />
        </svg>
      );
    case "verified_user":
      return (
        <svg {...common}>
          <path d="M12 3 5 6v5.5c0 4.5 3 8.5 7 9.5 4-1 7-5 7-9.5V6l-7-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "warning":
      return (
        <svg {...common}>
          <path d="M10.3 4.2 2.8 17.3A1.7 1.7 0 0 0 4.3 20h15.4a1.7 1.7 0 0 0 1.5-2.7L13.7 4.2a1.9 1.9 0 0 0-3.4 0Z" />
          <path d="M12 9.5v4.2M12 17h.01" />
        </svg>
      );
    case "wifi_off":
      return (
        <svg {...common}>
          <path d="m2 2 20 20" />
          <path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a9.9 9.9 0 0 1 5.6-2.8M15.4 10.6A10 10 0 0 1 19 13M12 20h.01" />
        </svg>
      );
  }
}
