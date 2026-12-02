import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = localFont({
  src: "../../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: { default: "Ember & Oak | Pakistani Dining", template: "%s | Ember & Oak" },
  description: "Rooted in Flavour. Crafted with Fire. Explore Ember & Oak’s Pakistani menu and reserve a table.",
  applicationName: "Ember & Oak",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-cream focus:px-4 focus:py-3">Skip to content</a>
        <div className="flex flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
