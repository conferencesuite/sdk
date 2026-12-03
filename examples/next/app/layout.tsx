import { SuiteAuth } from "@conferencesuite/ui/SuiteAuth";
import type { Metadata } from "next";
import { Header } from "../components/Header";
import { suiteConfig } from "../suite.config";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Example conference", template: "%s | Example conference" } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-base-100 text-base-content">
        <SuiteAuth config={suiteConfig}>
          <Header />
          <main className="flex-1 mx-auto w-full max-w-7xl space-y-6 px-4 py-10">{children}</main>
          <footer className="bg-base-200 px-4 py-6 text-sm print:hidden">A sample site built on the Conference Suite SDK.</footer>
        </SuiteAuth>
      </body>
    </html>
  );
}
