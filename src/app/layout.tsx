import type { Metadata } from "next";
import { Toaster } from "sonner";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Decision OS",
    template: "%s | Decision OS",
  },
  description:
    "Make better decisions with structured comparison and weighted criteria.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background font-sans text-foreground">
        {children}

        <Toaster
          position="top-right"
          theme="system"
          richColors
          closeButton
          duration={4000}
        />
      </body>
    </html>
  );
}