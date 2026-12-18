"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/**
 * Provides a subtle GPU-accelerated fade/rise transition on every route change
 * plus a slim top progress bar that activates during slow navigations.
 */
export function RouteTransitionShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    setShowBar(true);
    const timer = setTimeout(() => setShowBar(false), 380);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <>
      {showBar ? (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-transparent"
          aria-hidden="true"
        >
          <div className="tcu-progress-bar h-full w-1/3 bg-gradient-to-r from-[#132238] via-[#2B5B84] to-[#4D7C6F]" />
        </div>
      ) : null}
      <div key={pathname} className="animate-tcu-in">
        {children}
      </div>
    </>
  );
}
