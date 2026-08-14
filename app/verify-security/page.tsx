"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function VerifySecurityPage() {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/owners/verify-security", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Security verification failed.");
      }

      router.replace(typeof data.redirectTo === "string" ? data.redirectTo : "/owners/workspace");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Security verification failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-brand-background text-brand-primary flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-[2rem] border border-gray-200 bg-white p-10 shadow-2xl">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-orbitron uppercase tracking-[0.25em] text-[#1a202c]">Security Code</h1>
          <p className="mt-3 text-sm text-brand-secondary">Enter the 6-digit code sent to the verified owner/admin contact.</p>
        </div>
        {error ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-6">
          <label className="block text-sm font-medium text-brand-secondary">One-Time Password</label>
          <input
            type="text"
            inputMode="numeric"
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
            maxLength={6}
            pattern="[0-9]{6}"
            className="w-full rounded-3xl border border-gray-300 bg-gray-50 px-5 py-4 text-center text-2xl tracking-[0.5em] outline-none transition focus:border-brand-accent focus:ring-2 focus:ring-brand-accent"
            placeholder="000000"
            autoFocus
          />
          <button
            type="submit"
            disabled={isSubmitting || otp.length !== 6}
            className="w-full rounded-3xl bg-[#c53030] px-6 py-4 text-base font-semibold text-white shadow-lg shadow-red-200 transition hover:bg-red-700 disabled:opacity-70"
          >
            {isSubmitting ? "Checking..." : "Verify and Continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
