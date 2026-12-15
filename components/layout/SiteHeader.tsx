"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Menu, X } from "lucide-react";
import { useState } from "react";
import { nav, site } from "@/config/site";
import { LinkedInIcon } from "@/components/icons/LinkedInIcon";
import { ThemeToggle } from "./ThemeToggle";
import { MotionToggle } from "./MotionToggle";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);


  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-surface-2 sm:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        </button>

        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold text-text">
          <Database className="h-6 w-6 text-accent" aria-hidden />
          <span className="hidden min-[420px]:inline">{site.name}</span>
          <span className="sr-only min-[420px]:hidden">{site.name}</span>
        </Link>

        <nav aria-label="Main" className="ml-4 hidden sm:block">
          <ul className="flex items-center gap-1">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className="rounded-md px-3 py-2 text-[0.95rem] text-muted hover:bg-surface-2 hover:text-text aria-[current=page]:font-semibold aria-[current=page]:text-accent-text"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <a
            href={site.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${site.author} on LinkedIn (opens in new tab)`}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium text-text hover:bg-surface-2"
          >
            <LinkedInIcon className="h-4 w-4 text-fk" />
            <span>{site.author}</span>
          </a>
          <ThemeToggle />
          <MotionToggle />
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Main"
          className="border-t border-border bg-surface sm:hidden"
        >
          <ul className="flex flex-col p-2">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-3 py-3 text-muted hover:bg-surface-2 aria-[current=page]:font-semibold aria-[current=page]:text-accent-text"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
