import Image from "next/image";
import type { ReactNode } from "react";

function TornPaperEdgeSvg() {
  return (
    <svg
      viewBox="0 0 48 600"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute top-0 -right-9 z-20 hidden h-full w-10 fill-white drop-shadow-[4px_0_6px_rgba(0,17,44,0.22)] md:block"
    >
      <path d="M0,0 L18,0 L26,18 L15,34 L28,52 L19,70 L32,88 L21,108 L34,126 L18,144 L29,165 L14,185 L27,204 L20,224 L35,244 L22,265 L31,284 L16,304 L28,325 L19,346 L34,366 L21,387 L30,408 L15,428 L29,448 L20,468 L35,488 L22,508 L32,528 L17,548 L28,568 L19,586 L24,600 L0,600 Z" />
    </svg>
  );
}

export function AuthCard({
  title,
  subtitle,
  error,
  notice,
  children,
}: {
  title: string;
  subtitle: string;
  error: string | null;
  notice?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--tcu-navy)] px-4 py-8 sm:px-6">
      {/* Blurred full-bleed studio backdrop */}
      <Image
        src="/brand/auth-backdrop.jpg"
        alt=""
        fill
        sizes="100vw"
        priority
        aria-hidden="true"
        className="scale-105 object-cover opacity-55 blur-[2px]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#00112c]/85 via-[#00112c]/60 to-[#0466d1]/25"
      />

      {/* Floating split-screen card */}
      <div className="relative z-10 flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl md:min-h-[540px] md:flex-row">
        {/* Left white form panel */}
        <div className="relative flex w-full flex-col justify-center bg-white px-7 py-8 sm:px-10 md:w-[45%]">
          <TornPaperEdgeSvg />

          <div className="mb-5 flex items-center justify-between">
            <Image
              src="/brand/tcu-logo-dark.png"
              alt="The Creative Unit"
              width={126}
              height={32}
              priority
              className="h-auto w-28"
            />
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-[var(--tcu-navy)] sm:text-2xl">
            {title}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {subtitle}
          </p>

          {error ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              {notice}
            </div>
          ) : null}

          {children}
        </div>

        {/* Right visual editorial Navy panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[var(--tcu-navy)] text-white md:flex md:w-[55%]">
          <Image
            src="/brand/auth-backdrop.jpg"
            alt="The Creative Unit studio production optics"
            fill
            sizes="(min-width: 768px) 55vw, 0px"
            priority
            className="object-cover object-center opacity-80"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#00112c] via-[#00112c]/45 to-[#00112c]/65"
          />

          <div className="relative z-10 flex items-center justify-end p-8">
            <Image
              src="/brand/tcu-logo-light.png"
              alt="The Creative Unit"
              width={140}
              height={36}
              className="h-auto w-36"
            />
          </div>

          <div className="relative z-10 mt-auto p-8 text-right">
            <div className="text-2xl font-semibold tracking-tight text-white drop-shadow-sm lg:text-3xl">
              The unit behind your brand.
            </div>
            <div className="mt-1.5 text-xs text-slate-300">
              Creative · Brand Management · Digital Marketing · Production
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
