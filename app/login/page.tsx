"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import Image from "next/image";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createBrowserClient (
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // 1. Sign in with Supabase Auth
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({ email, password });

      if (authError || !authData.user) {
        setError("Invalid email or password.");
        setLoading(false);
        return;
      }

      // 2. Look up admin record
      const { data: admin, error: adminError } = await supabase
        .from("admins")
        .select("id, role, is_active, name")
        .eq("auth_user_id", authData.user.id)
        .single();

      if (adminError || !admin) {
        await supabase.auth.signOut();
        setError("No admin account found for this email.");
        setLoading(false);
        return;
      }

      // 3. Check active status
      if (!admin.is_active) {
        await supabase.auth.signOut();
        setError("Your admin account has been suspended. Please contact the platform administrator.");
        setLoading(false);
        return;
      }

      // 4. Route by role
      if (admin.role === "superadmin") {
        router.push("/admin/superadmin");
      } else {
        router.push("/admin/dashboard");
      }
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)] px-4">
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-[var(--color-text)] tracking-tight">
            Bansal Classes
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Admin Portal
          </p>
        </div>

        {/* Card */}
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl shadow-md p-8">
          <h2 className="text-lg font-semibold text-[var(--color-text)] mb-6">
            Sign in to your account
          </h2>

          <form onSubmit={handleLogin} className="space-y-5">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[var(--color-text)] mb-1.5"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@bansalclasses.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] text-sm placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[var(--color-text)] mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] text-sm placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition"
              />
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-lg bg-[var(--color-error-highlight)] border border-[var(--color-error)] px-4 py-3 text-sm text-[var(--color-error)]">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {/* Student link */}
          <p className="mt-6 text-center text-sm text-[var(--color-text-muted)]">
            Are you a student?{" "}
            <a
              href="/login/student"
              className="text-[var(--color-primary)] hover:underline font-medium"
            >
              Student login →
            </a>
          </p>
        </div>

        {/* Reset link */}
        <p className="mt-4 text-center text-xs text-[var(--color-text-faint)]">
          <a href="/reset-password" className="hover:text-[var(--color-text-muted)] transition">
            Forgot password?
          </a>
        </p>
      </div>
    </div>
  );
}
