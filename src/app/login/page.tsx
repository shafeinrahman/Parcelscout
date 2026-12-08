"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorMessage(data.error ?? "Invalid email or password");
        setIsSubmitting(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMessage("Unable to reach authentication service. Try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen w-full flex items-center justify-center p-gutter bg-surface-container-low">
      <div className="flex flex-col w-full items-center justify-center py-12 px-gutter">
        {/* Status/Environment Wireframe Badge */}
        <div className="mb-space-sm flex items-center gap-space-xs text-secondary text-label-sm tracking-widest uppercase">
          <span className="w-2 h-2 rounded-full bg-outline" />
          <span></span>
        </div>

        {/* Primary Login Wireframe Container (~420px) */}
        <div className="w-full max-w-[420px] bg-surface-container-lowest border border-outline-variant rounded p-space-xl flex flex-col">
          {/* Top Wireframe Logo & Scope Identification */}
          <div className="flex flex-col items-center text-center pb-space-lg mb-space-lg border-b border-surface-variant">
            <div className="px-space-md py-space-xs bg-surface-container-high border border-outline text-primary font-mono-data text-body-sm font-semibold tracking-wider uppercase mb-space-xs">
              [ ParcelScout ]
            </div>
            <div className="text-secondary text-label-sm uppercase tracking-wide">
              Internal Energy Land Analysis Portal
            </div>
          </div>

          {/* Heading Hierarchy */}
          <div className="mb-space-lg">
            <h1 className="text-primary text-headline-lg font-semibold tracking-tight">
              Sign In
            </h1>
            <p className="text-secondary text-body-sm mt-space-xs">
              Enter your internal team credentials to access parcel data.
            </p>
          </div>

          {/* Inline Error State */}
          {errorMessage && (
            <div
              role="alert"
              className="mb-space-md px-space-sm py-space-xs bg-error-container border border-error rounded text-on-error-container text-body-sm font-mono-data"
            >
              {errorMessage}
            </div>
          )}

          {/* Credentials Form */}
          <form className="flex flex-col gap-space-md" onSubmit={handleSubmit}>
            {/* Email Address Field */}
            <div className="flex flex-col gap-space-xs">
              <label
                className="text-on-surface text-label-md"
                htmlFor="email"
              >
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                disabled={isSubmitting}
                className="w-full h-8 px-space-sm bg-surface-container-lowest border border-outline-variant rounded text-primary text-body-sm focus:outline-none focus:border-primary transition-colors placeholder:text-outline disabled:bg-surface-container-low"
              />
            </div>

            {/* Password Field */}
            <div className="flex flex-col gap-space-xs">
              <label
                className="text-on-surface text-label-md"
                htmlFor="password"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  disabled={isSubmitting}
                  className="w-full h-8 pl-space-sm pr-16 bg-surface-container-lowest border border-outline-variant rounded text-primary font-mono-data text-body-sm focus:outline-none focus:border-primary transition-colors placeholder:text-outline disabled:bg-surface-container-low"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 text-label-sm font-mono-data text-secondary hover:text-primary px-space-xs py-0.5 cursor-pointer"
                >
                  {showPassword ? "[ Hide ]" : "[ Show ]"}
                </button>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-9 mt-space-xs bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary text-label-md rounded flex items-center justify-center gap-space-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{isSubmitting ? "[ Signing In... ]" : "[ Sign In ]"}</span>
            </button>
          </form>

          <div className="mt-space-md text-center">
            <a
              href="/register"
              className="font-mono-data text-label-sm text-primary hover:underline"
            >
              Need an analyst account? [ Register ]
            </a>
          </div>

          {/* Bottom Security / Confidential Notice */}
          <div className="mt-space-xl pt-space-md border-t border-surface-variant text-center flex flex-col items-center gap-space-xs">
            <div className="flex items-center gap-1 text-outline">
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span className="font-mono-data text-[10px] uppercase tracking-wider">
                RESTRICTED ACCESS
              </span>
            </div>
            <p className="text-secondary text-label-sm leading-tight max-w-[280px]">
              Confidential - Authorized Internal Acquisition Personnel Only
            </p>
          </div>
        </div>

        {/* Wireframe Structural Footnote */}
        <div className="mt-space-md font-mono-data text-label-sm text-outline">
        </div>
      </div>
    </main>
  );
}
