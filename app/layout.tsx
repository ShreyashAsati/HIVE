import type { Metadata } from "next";
import { Hanken_Grotesk, Newsreader } from "next/font/google";
import "./globals.css";

const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans" });
const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "MindVault: a second brain that answers from your notes",
  description: "Save notes and PDFs, ask questions in plain language, explore how your ideas connect, and get a brief of what you learned.",
  openGraph: { title: "MindVault", description: "A second brain that answers from your own notes, with the sources shown.", type: "website" },
};

// Runs before the page paints so the saved (or system) theme never flashes
const themeScript = `(function(){try{var t=localStorage.getItem("mv-theme");if(!t){t=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
