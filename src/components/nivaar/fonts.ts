import {
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";

export const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-nivaar-display",
});

export const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-nivaar-sans",
});

export const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-nivaar-devanagari",
});

export const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-nivaar-bengali",
});

export const nivaarFontVariablesClass = [
  playfairDisplay.variable,
  plusJakartaSans.variable,
  notoSansDevanagari.variable,
  notoSansBengali.variable,
].join(" ");
