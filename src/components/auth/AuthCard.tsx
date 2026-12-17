import Image from "next/image";
import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  error,
  children,
}: {
  title: string;
  subtitle: string;
  error: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-xs">
        <div className="bg-[var(--tcu-navy)] px-6 py-5">
          <Image
            src="/brand/tcu-logo-light.png"
            alt="The Creative Unit"
            width={160}
            height={41}
            priority
            className="h-auto w-40"
          />
          <p className="mt-2 text-xs text-slate-300">
            Agency OS · Internal Operations Workspace
          </p>
        </div>
        <div className="tcu-accent-strip" />

        <div className="p-6">
          <h1 className="text-base font-semibold text-[var(--text-primary)]">{title}</h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{subtitle}</p>

          {error ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {error}
            </div>
          ) : null}

          {children}
        </div>
      </div>
    </div>
  );
}
