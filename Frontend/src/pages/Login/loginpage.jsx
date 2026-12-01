import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../../api/authService.js";
import {
  Lock,
  Mail,
  AlertCircle,
  Loader2,
  Droplet,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { getRoleDashboard } from "../../Routing/RoutingPages";
import bg2Image from "../../assets/BG2.jpg";
import cupImage from "../../assets/cup.jpg";

const REMEMBERED_EMAIL_KEY = "waterdistributor_remembered_email";

export default function Login({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberEmail, setRememberEmail] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberEmail(true);
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { user } = await loginUser(email, password);

      if (rememberEmail) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      if (typeof onLoginSuccess === "function") {
        onLoginSuccess(user);
      }

      const targetPath = getRoleDashboard(user?.role);
      navigate(targetPath, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setEmail("");
    setPassword("");
    setError("");
    setRememberEmail(false);
    localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-900 px-4 py-8 font-sans sm:px-6 lg:px-8">
      {/* Full-bleed BG2 Background Image */}
      <div
        aria-hidden="true"
        className="absolute inset-0 scale-105 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${bg2Image})` }}
      />

      {/* Soft Dark Frosted Tint over BG2 so the center split card pops */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-slate-950/65 via-sky-950/55 to-slate-900/75 backdrop-blur-[3px]"
      />

      {/* Split-Screen Elevated Card */}
      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-white/25 bg-white shadow-[0_30px_90px_rgba(2,12,27,0.5)] md:grid-cols-12">
        {/* Left Side: Cup Image Hero Panel */}
        <div className="relative flex min-h-[260px] flex-col justify-between overflow-hidden bg-sky-950 p-7 text-white md:col-span-5 md:min-h-[540px] md:p-8">
          <img
            src={cupImage}
            alt="Fresh water pouring into glass cup"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />

          {/* Bottom-up dark gradient for legible editorial overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/40 to-sky-950/25"
          />

          {/* Top Floating Brand Pill */}
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/45 px-3.5 py-1.5 text-xs font-medium tracking-wide text-sky-100 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
              Water Operations
            </span>
          </div>

          {/* Bottom Editorial Caption (inspired by reference) */}
          <div className="relative z-10 mt-12 space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-medium tracking-wide text-sky-200/90">
              <span className="inline-block h-px w-5 bg-cyan-400" />
              <span>Pure Supply &amp; Logistics</span>
            </div>

            <h2 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-[1.7rem]">
              Water Distribution &amp; Network Management
            </h2>

            <div className="border-t border-white/15 pt-3 font-mono text-[11px] tracking-wider text-sky-100/80">
              Warehouse &nbsp;·&nbsp; Dispatch &nbsp;·&nbsp; Sales
            </div>
          </div>
        </div>

        {/* Right Side: Clean White Operator Sign-In Panel */}
        <div className="flex flex-col justify-center bg-white p-7 sm:p-10 md:col-span-7 md:p-12">
          {/* Header Row */}
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 text-sky-700 md:hidden">
                <Droplet className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Water Operations
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
                Operator Sign In
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Access water warehouse stock, distribution routes, and daily sales.
              </p>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
              <span>Role Portal</span>
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-6">
            {/* Two-column input grid matching reference */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-2 block text-xs font-semibold text-slate-700"
                >
                  Work email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    required
                    autoComplete="email"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:ring-2 focus:ring-sky-600/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-2 block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:ring-2 focus:ring-sky-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Utility Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-600 select-none">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600 accent-sky-600 focus:ring-sky-500"
                />
                <span>Remember my email</span>
              </label>

              <span className="text-slate-400">
                Authorized staff accounts only
              </span>
            </div>

            {/* Action Buttons Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <button
                type="submit"
                disabled={loading}
                className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-sky-700/20 transition hover:bg-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-8"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Droplet className="h-4 w-4 text-sky-200" />
                )}
                <span>{loading ? "Signing in..." : "Sign In"}</span>
                {!loading && (
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={loading}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-4"
              >
                <RotateCcw className="h-4 w-4 text-slate-500" />
                <span>Clear</span>
              </button>
            </div>
          </form>

          {/* Subtle Bottom Role Footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 text-xs text-slate-400">
            <span>Supported dashboards</span>
            <div className="flex items-center gap-2 font-medium text-slate-500">
              <span className="rounded-md bg-slate-100 px-2 py-0.5">Owner</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5">Stockkeeper</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5">Sales</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
