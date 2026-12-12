import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MIRA AI — Your AI Workspace",
  description: "Chat, build apps, create presentations and documents with MIRA AI."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
