"use client";

import { AuthButton } from "@conferencesuite/ui/AuthButton";
import { Moon, Sun } from "lucide-react";
import Link from "next/link";

const LINKS = [
  { href: "/register", label: "Register" },
  { href: "/proposals", label: "Proposals" },
  { href: "/schedule", label: "Schedule" },
];

/** Site chrome: hidden when printing, a theme switch, and the SDK's sign-in button. */
export function Header() {
  return (
    <header className="navbar bg-base-200 px-4 print:hidden">
      <div className="navbar-start">
        <Link href="/" className="text-xl font-bold">
          Example conference
        </Link>
      </div>
      <nav className="navbar-center" aria-label="Main">
        <ul className="menu menu-horizontal px-1">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="navbar-end gap-2">
        <label className="swap swap-rotate btn btn-ghost btn-circle" aria-label="Toggle light and dark theme">
          <input type="checkbox" value="example-light" className="theme-controller" />
          <Moon className="swap-on size-5" />
          <Sun className="swap-off size-5" />
        </label>
        <AuthButton accountLinks={[{ label: "My account (Conference Suite)", href: "https://www.conferencesuite.net/dashboard" }]} />
      </div>
    </header>
  );
}
