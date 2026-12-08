"use client";

import { X, type LucideIcon } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type BtnVariant = "primary" | "navy" | "green" | "outline" | "ghost" | "danger" | "orange";
const btnStyles: Record<BtnVariant, string> = {
  primary: "bg-blue-600 text-white hover:bg-blue-700",
  navy: "bg-navy-700 text-white hover:bg-navy-600",
  green: "bg-green-600 text-white hover:bg-green-700",
  orange: "bg-orange-500 text-white hover:bg-orange-600",
  outline: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return (
    <button
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm",
        btnStyles[variant],
        className,
      )}
    />
  );
}

const inputCls =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

// mặc định rộng hết ô; truyền className có "w-..." để đặt độ rộng khác
const rong = (c?: string) => (c && /(^|\s)w-/.test(c) ? "" : "w-full");

export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, rong(p.className), p.className)} />;
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...p} className={cx(inputCls, "w-full", p.className)} />;
}
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, "pr-8", rong(p.className), p.className)} />;
}

export function Field({ label, children, className, required }: { label: string; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
    </label>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>{children}</div>;
}

const mauSo = { dark: "text-slate-900", red: "text-red-600", blue: "text-blue-600", green: "text-green-600", orange: "text-orange-600" };

/** Thẻ KPI: tiêu đề in hoa + icon, số lớn kiểu mono, dòng phụ trái / phải */
export function KpiCard({
  title,
  value,
  phu,
  mau = "dark",
  icon: Icon,
  badge,
  badgeColor = "amber",
  left,
  right,
}: {
  title: string;
  value: ReactNode;
  phu?: ReactNode;
  mau?: keyof typeof mauSo;
  icon?: LucideIcon;
  badge?: string;
  badgeColor?: PillColor;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">{title}</div>
        {Icon && <Icon size={18} className={cx("shrink-0", mau === "dark" ? "text-slate-400" : mauSo[mau])} />}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className={cx("so text-[26px] font-bold leading-tight", mauSo[mau])}>
          {value}
          {phu && <span className="ml-1.5 font-sans text-base font-medium text-slate-400">{phu}</span>}
        </div>
        {badge && <Pill color={badgeColor}>{badge}</Pill>}
      </div>
      {(left || right) && (
        <div className="mt-auto flex items-end justify-between gap-2 pt-3 text-xs text-slate-500">
          <span>{left}</span>
          <span className="text-right">{right}</span>
        </div>
      )}
    </Card>
  );
}

export type PillColor = "blue" | "green" | "orange" | "red" | "gray" | "purple" | "amber";
const pillStyles: Record<PillColor, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-green-50 text-green-700 ring-green-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  gray: "bg-slate-100 text-slate-600 ring-slate-200",
  purple: "bg-purple-50 text-purple-700 ring-purple-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-400",
};
export function Pill({ color = "gray", children }: { color?: PillColor; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset", pillStyles[color])}>
      {children}
    </span>
  );
}

export function TrangThaiPill({ t }: { t: string }) {
  const color: PillColor = t === "Mới" ? "blue" : t === "Đang xử lý" ? "orange" : t === "Đã giao" ? "green" : "gray";
  return <Pill color={color}>{t}</Pill>;
}

/** Đỏ tròn: số việc cần xử lý / số dòng */
export function SoDo({ n, nhat }: { n?: number; nhat?: boolean }) {
  if (!n) return null;
  return (
    <span className={cx("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold", nhat ? "bg-slate-200 text-slate-600" : "bg-red-600 text-white")}>
      {n}
    </span>
  );
}

export function SectionHeader({
  title,
  count,
  donVi = "dòng",
  accent,
  children,
}: {
  title: string;
  count?: number;
  donVi?: string;
  accent?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[15px] font-extrabold uppercase text-slate-800">{title}</h2>
        {accent && (
          <>
            <span className="text-slate-300">—</span>
            <span className="text-[15px] font-extrabold uppercase text-blue-700">{accent}</span>
          </>
        )}
        {count != null && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
            {count} {donVi}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}
export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th className={cx("whitespace-nowrap bg-navy-800 px-3 py-3 text-left text-xs font-bold uppercase tracking-wide text-white", className)}>
      {children}
    </th>
  );
}
export function Td({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cx("border-b border-slate-100 px-3 py-2 align-middle", className)}>
      {children}
    </td>
  );
}

export function Empty({ children = "Chưa có dữ liệu" }: { children?: ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-slate-400">{children}</div>;
}

export function Loading() {
  return (
    <div className="flex items-center justify-center py-10">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        className={cx("flex max-h-[95vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl", wide ? "sm:max-w-4xl" : "sm:max-w-xl")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="font-bold text-slate-800">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ErrorBox({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</div>;
}

export function ViewToggle({ mode, onChange }: { mode: "the" | "bang"; onChange: (m: "the" | "bang") => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-xs font-medium">
      {(["the", "bang"] as const).map((m) => (
        <button
          key={m}
          onClick={() => onChange(m)}
          className={cx("px-2.5 py-1.5", mode === m ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-slate-50")}
        >
          {m === "the" ? "Thẻ" : "Bảng"}
        </button>
      ))}
    </div>
  );
}

export type TabItem<K extends string> = { key: K; label: string; icon?: LucideIcon; count?: number };

/** Thanh tab trắng: chữ in hoa đậm, icon, số đỏ; tab đang chọn chữ xanh + gạch chân */
export function TabBar<K extends string>({ items, value, onChange }: { items: TabItem<K>[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex min-w-max gap-1 px-2 pt-2">
        {items.map((t) => {
          const Icon = t.icon;
          const on = t.key === value;
          return (
            <button
              key={t.key}
              onClick={() => onChange(t.key)}
              className={cx(
                "flex items-center gap-2 rounded-t-lg border-b-[3px] px-4 py-2.5 text-[13px] font-bold uppercase tracking-wide transition",
                on ? "border-blue-600 bg-blue-50/60 text-blue-700" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-800",
              )}
            >
              {Icon && <Icon size={16} />}
              {t.label}
              <SoDo n={t.count} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
