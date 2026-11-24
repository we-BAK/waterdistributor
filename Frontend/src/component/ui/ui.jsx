import React from "react";

export const pageClass = "space-y-6 text-slate-900";

export const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30";

export const primaryButtonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButtonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

export const pillActiveClass =
  "inline-flex items-center gap-2 rounded-full border border-blue-600 bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm";

export const pillIdleClass =
  "inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700";

export const iconChipClass =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600";

export const tableHeadClass =
  "border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500";

export const thClass = "px-4 py-3 text-left font-semibold";

export const tdClass = "px-4 py-3 align-middle text-slate-700";

export const tableRowClass =
  "border-b border-slate-100 text-sm transition hover:bg-blue-50/50";

export const alertSuccessClass =
  "flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700";

export const alertErrorClass =
  "flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700";

export const noticeClass =
  "flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-slate-700";

const valueTones = {
  default: "text-slate-900",
  success: "text-emerald-600",
  danger: "text-red-600",
  warning: "text-amber-600",
};

export function PageHeader({ eyebrow, title, description, icon: Icon, actions }) {
  return (
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          {Icon ? (
            <span className={iconChipClass}>
              <Icon className="h-5 w-5" />
            </span>
          ) : null}
          <div>
            {eyebrow ? (
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            {description ? (
              <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>
            ) : null}
          </div>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </header>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = "default" }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className={`mt-1 text-2xl font-bold ${valueTones[tone] || valueTones.default}`}>
          {value}
        </p>
        {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
      </div>
      {Icon ? (
        <span className={iconChipClass}>
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
    </div>
  );
}

export function SectionCard({ children, className = "", padded = false }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${
        padded ? "p-4 sm:p-6" : "overflow-hidden"
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionHeading({ icon: Icon, title, description, aside }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
        </div>
      </div>
      {aside ? <div className="flex flex-wrap items-center gap-2">{aside}</div> : null}
    </div>
  );
}

export function DataTable({ children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">{children}</table>
    </div>
  );
}

export function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-slate-500">
        {children}
      </td>
    </tr>
  );
}

export function StatusBadge({ tone = "success", children }) {
  const tones = {
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-red-50 text-red-700 border-red-200",
    info: "bg-blue-50 text-blue-700 border-blue-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        tones[tone] || tones.info
      }`}
    >
      {children}
    </span>
  );
}
