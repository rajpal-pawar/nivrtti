import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nivrtti | Prevention intelligence",
  description:
    "An officer workspace for recurring public-service grievances and preventive root-cause intelligence in Madhya Pradesh.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
