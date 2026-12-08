"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorMessage(data.error ?? "Unable to register account.");
        setIsSubmitting(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMessage("Unable to reach registration service. Try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen w-full flex items-center justify-center p-gutter bg-surface-container-low">
      <div className="flex flex-col w-full items-center justify-center py-12 px-gutter">
        <div className="mb-space-sm flex items-center gap-space-xs text-secondary text-label-sm tracking-widest uppercase">
          <span className="w-2 h-2 rounded-full bg-outline" />
          <span>{"// PARCELSCOUT_ANALYST"}</span>
        </div>

        <div className="w-full max-w-[420px] bg-surface-container-lowest border border-outline-variant rounded p-space-xl flex flex-col">
          <div className="flex flex-col items-center text-center pb-space-lg mb-space-lg border-b border-surface-variant">
            <div className="px-space-md py-space-xs bg-surface-container-high border border-outline text-primary font-mono-data text-body-sm font-semibold tracking-wider uppercase mb-space-xs">
              [ ParcelScout ]
            </div>
            <div className="text-secondary text-label-sm uppercase tracking-wide">
              Internal Energy Land Analysis Portal
            </div>
          </div>

          <div className="mb-space-lg">
            <h1 className="text-primary text-headline-lg font-semibold tracking-tight">
              Analyst Registration
            </h1>
            <p className="text-secondary text-body-sm mt-space-xs">
              Create your internal analyst account to access parcel data.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-space-md px-space-sm py-space-xs bg-error-container border border-error rounded text-on-error-container text-body-sm font-mono-data"
            >
              {errorMessage}
            </div>
          )}

          <form className="flex flex-col gap-space-md" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-space-xs">
              <label
                className="text-on-surface text-label-md"
                htmlFor="full_name"
              >
                Full Name
              </label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Rivera"
                disabled={isSubmitting}
                className="w-full h-8 px-space-sm bg-surface-container-lowest border border-outline-variant rounded text-primary text-body-sm focus:outline-none focus:border-primary transition-colors placeholder:text-outline disabled:bg-surface-container-low"
              />
            </div>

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
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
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

            <div className="flex flex-col gap-space-xs">
              <label
                className="text-on-surface text-label-md"
                htmlFor="confirm_password"
              >
                Confirm Password
              </label>
              <input
                id="confirm_password"
                name="confirm_password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                disabled={isSubmitting}
                className="w-full h-8 px-space-sm bg-surface-container-lowest border border-outline-variant rounded text-primary font-mono-data text-body-sm focus:outline-none focus:border-primary transition-colors placeholder:text-outline disabled:bg-surface-container-low"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-9 mt-space-xs bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary text-label-md rounded flex items-center justify-center gap-space-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{isSubmitting ? "[ Creating Account... ]" : "[ Register ]"}</span>
            </button>
          </form>

          <div className="mt-space-md text-center">
            <a
              href="/login"
              className="font-mono-data text-label-sm text-primary hover:underline"
            >
              Already have an account? [ Sign In ]
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
