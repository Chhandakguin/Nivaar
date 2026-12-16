import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nivaar | Civic Issue Triage & Resolution Platform",
  description:
    "Nivaar is an evidence-backed civic issue triage and municipal resolution platform for Buildathon PS-6.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-cream text-cocoa">
        {children}
      </body>
    </html>
  );
}
