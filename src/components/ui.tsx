"use client";

import { X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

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
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-500";

// mặc định rộng hết ô; truyền className có "w-..." để đặt độ rộng khác
const rong = (c?: string) => (c && /(^|\s)w-/.test(c) ? "" : "w-full");

export function Input(p: InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  return <input {...p} className={cx(inputCls, rong(p.className), p.className)} />;
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...p} className={cx(inputCls, "w-full", p.className)} />;
}
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, "pr-8", rong(p.className), p.className)} />;
}

export function Field({
  label,
  children,
  className,
  required,
  icon: Icon,
  hint,
  aside,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  required?: boolean;
  /** icon nhỏ trước nhãn */
  icon?: LucideIcon;
  /** dòng gợi ý nhỏ dưới ô nhập */
  hint?: ReactNode;
  /** chữ nhỏ bên phải nhãn (VD: "Mã mới", "Theo catalogue") */
  aside?: ReactNode;
}) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-navy-800">
        {Icon && <Icon size={14} className="shrink-0 text-blue-600" />}
        <span className="min-w-0 truncate">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </span>
        {aside && <span className="ml-auto shrink-0 text-[10px] font-semibold italic normal-case tracking-normal text-slate-400">{aside}</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-tight text-slate-400">{hint}</span>}
    </label>
  );
}

type SectionTone = "blue" | "green" | "yellow" | "gray" | "orange" | "purple" | "white";
const sectionStyles: Record<SectionTone, { box: string; title: string }> = {
  blue: { box: "border-blue-100 bg-blue-50/50", title: "text-blue-800" },
  green: { box: "border-green-200 bg-green-50/50", title: "text-green-700" },
  yellow: { box: "border-amber-200 bg-amber-50/40", title: "text-amber-800" },
  gray: { box: "border-slate-200 bg-slate-50/70", title: "text-navy-800" },
  orange: { box: "border-orange-200 bg-orange-50/50", title: "text-orange-700" },
  purple: { box: "border-violet-200 bg-violet-50/40", title: "text-violet-800" },
  white: { box: "border-slate-200 bg-white", title: "text-navy-800" },
};

/** Khối nhóm các ô nhập trong form: viền bo tròn, nền màu nhạt theo loại thông tin */
export function FormSection({
  tone = "gray",
  title,
  icon: Icon,
  note,
  children,
  className,
}: {
  tone?: SectionTone;
  title?: string;
  icon?: LucideIcon;
  /** chữ nhỏ bên phải tiêu đề */
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const st = sectionStyles[tone];
  return (
    <section className={cx("rounded-xl border p-3 sm:p-4", st.box, className)}>
      {title && (
        <div className="mb-3 flex items-center gap-1.5">
          {Icon && <Icon size={15} className={cx("shrink-0", st.title)} />}
          <span className={cx("text-[12px] font-bold uppercase tracking-wide", st.title)}>{title}</span>
          {note && <span className="ml-auto text-[11px] font-medium text-slate-500">{note}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>{children}</div>;
}

const mauSo = { dark: "text-slate-900", red: "text-red-600", blue: "text-blue-600", green: "text-green-600", orange: "text-orange-600" };
/** Nền gradient cho thẻ KPI (chữ trắng) */
export const nenKpi = {
  blue: "rounded-2xl border-0 bg-linear-to-r from-[#1f5eb8] to-[#5b93e0] text-white shadow-md shadow-blue-900/10",
  red: "rounded-2xl border-0 bg-linear-to-r from-[#e65c68] to-[#f59aa3] text-white shadow-md shadow-rose-900/10",
  green: "rounded-2xl border-0 bg-linear-to-r from-[#28ac7f] to-[#7fd3b6] text-white shadow-md shadow-emerald-900/10",
  orange: "rounded-2xl border-0 bg-linear-to-r from-[#e6a41f] to-[#f2c96e] text-white shadow-md shadow-amber-900/10",
};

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
  nen,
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
  nen?: keyof typeof nenKpi;
}) {
  return (
    <Card className={cx("flex flex-col p-4", nen && nenKpi[nen])}>
      <div className="flex items-start justify-between gap-2">
        <div className={cx("text-[13px] font-semibold uppercase tracking-wide", nen ? "text-white/90" : "text-slate-500")}>{title}</div>
        {Icon && <Icon size={18} className={cx("shrink-0", nen ? "text-white/90" : mau === "dark" ? "text-slate-400" : mauSo[mau])} />}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className={cx("so text-[26px] font-bold leading-tight", nen ? "text-white" : mauSo[mau])}>
          {value}
          {phu && <span className={cx("ml-1.5 font-sans text-base font-medium", nen ? "text-white/80" : "text-slate-400")}>{phu}</span>}
        </div>
        {badge && <Pill color={badgeColor}>{badge}</Pill>}
      </div>
      {(left || right) && (
        <div className={cx("mt-auto flex items-end justify-between gap-2 pt-3 text-xs", nen ? "text-white/90" : "text-slate-500")}>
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

/** Tên hiển thị của trạng thái đơn: "Mới" = Đang trình (chờ duyệt), "Đang xử lý" = Đã duyệt (chờ giao) */
const TEN_TRANG_THAI: Record<string, string> = { "Mới": "Đang trình", "Đang xử lý": "Đã duyệt" };
export const tenTrangThai = (t: string) => TEN_TRANG_THAI[t] ?? t;

export function TrangThaiPill({ t }: { t: string }) {
  const color: PillColor = t === "Mới" ? "orange" : t === "Đang xử lý" ? "blue" : t === "Đã giao" ? "green" : "gray";
  return <Pill color={color}>{tenTrangThai(t)}</Pill>;
}

/** Đỏ tròn: số việc cần xử lý / số dòng */
function SoDo({ n, nhat }: { n?: number; nhat?: boolean }) {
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
  trai,
  children,
}: {
  title: string;
  count?: number;
  donVi?: string;
  accent?: ReactNode;
  /** nút đặt ngay sau tiêu đề (bên trái) */
  trai?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-3 md:px-4 md:py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[14px] font-extrabold uppercase text-slate-800 md:text-[15px]">{title}</h2>
        {accent && (
          <>
            <span className="text-slate-300">—</span>
            <span className="text-[14px] font-extrabold uppercase text-blue-700 md:text-[15px]">{accent}</span>
          </>
        )}
        {count != null && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
            {count} {donVi}
          </span>
        )}
        {trai && <div className="ml-2 flex flex-wrap items-center gap-2">{trai}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Bảng danh sách. Trên máy tính, bảng rộng hơn màn hình có thêm một thanh kéo ngang dính ở đáy màn hình
 *  (luôn thấy, không phải cuộn xuống cuối bảng mới kéo sang được). Thanh này chạy đồng bộ với bảng. */
export function Table({ children }: { children: ReactNode }) {
  const bang = useRef<HTMLDivElement>(null);
  const thanh = useRef<HTMLDivElement>(null);
  const [rong, setRong] = useState({ noiDung: 0, khung: 0 });

  useEffect(() => {
    const b = bang.current;
    if (!b) return;
    const doRong = () => setRong({ noiDung: b.scrollWidth, khung: b.clientWidth });
    doRong();
    const ro = new ResizeObserver(doRong);
    ro.observe(b);
    if (b.firstElementChild) ro.observe(b.firstElementChild);
    return () => ro.disconnect();
  }, []);

  // Kéo bảng (lăn chuột ngang, kéo trên điện thoại) thì thanh đáy chạy theo, và ngược lại
  const dongBo = (tu: HTMLDivElement | null, den: HTMLDivElement | null) => {
    if (tu && den && den.scrollLeft !== tu.scrollLeft) den.scrollLeft = tu.scrollLeft;
  };
  const theoBang = () => dongBo(bang.current, thanh.current);
  const theoThanh = () => dongBo(thanh.current, bang.current);

  const tran = rong.noiDung > rong.khung + 1;
  return (
    <div>
      <div ref={bang} onScroll={theoBang} className={cx("cuon-bang overflow-x-auto", tran && "md:[scrollbar-width:none] md:[&::-webkit-scrollbar]:hidden")}>
        <table className="w-full text-sm">{children}</table>
      </div>
      {tran && (
        <div
          ref={thanh}
          onScroll={theoThanh}
          className="cuon-bang sticky bottom-0 z-20 hidden overflow-x-auto overflow-y-hidden border-t border-slate-200 bg-slate-100 md:block print:hidden"
          title="Kéo qua để xem thêm cột"
        >
          <div style={{ width: rong.noiDung, height: 1 }} />
        </div>
      )}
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
  icon: Icon,
  ma,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** icon trước tiêu đề */
  icon?: LucideIcon;
  /** mã hiện trong ngoặc vuông sau tiêu đề, VD: VT0147 */
  ma?: string | null;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 backdrop-blur-[1px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        className={cx("flex max-h-[95vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl", wide ? "sm:max-w-4xl" : "sm:max-w-2xl")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 bg-navy-900 px-5 py-3.5 text-white">
          {Icon && <Icon size={20} className="shrink-0 text-sky-400" />}
          <h3 className="min-w-0 flex-1 truncate text-[15px] font-bold">
            {title}
            {ma && <span className="ml-1.5 text-sky-300">[{ma}]</span>}
          </h3>
          <button onClick={onClose} className="-mr-1 rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white md:mr-0 md:p-1" aria-label="Đóng">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">{footer}</div>}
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
          className={cx("px-3 py-2 md:px-2.5 md:py-1.5", mode === m ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-slate-50")}
        >
          {m === "the" ? "Thẻ" : "Bảng"}
        </button>
      ))}
    </div>
  );
}

type TabItem<K extends string> = { key: K; label: string; icon?: LucideIcon; count?: number };

/** Thanh tab trắng: chữ in hoa đậm, icon, số đỏ; tab đang chọn chữ xanh + gạch chân */
export function TabBar<K extends string>({ items, value, onChange }: { items: TabItem<K>[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex min-w-max gap-0.5 px-1.5 pt-1">
        {items.map((t) => {
          const Icon = t.icon;
          const on = t.key === value;
          return (
            <button
              key={t.key}
              onClick={() => onChange(t.key)}
              className={cx(
                "flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2.5 text-xs font-bold uppercase tracking-wide transition md:py-1.5",
                on ? "border-blue-600 bg-blue-50/60 text-blue-700" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-800",
              )}
            >
              {Icon && <Icon size={14} />}
              {t.label}
              <SoDo n={t.count} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Danh sách dài: chỉ vẽ trước một phần, cuộn gần tới cuối thì tự vẽ thêm.
 * Vẽ cả nghìn dòng (mỗi dòng nhiều nút, ảnh) một lúc làm trang giật mỗi lần bấm / gõ.
 * `khoa` đổi (đổi bộ lọc, gõ tìm) thì quay về số dòng ban đầu.
 */
export function useHienDan(tong: number, khoa: string, buoc = 100) {
  const [so, setSo] = useState(buoc);
  const [khoaCu, setKhoaCu] = useState(khoa);
  if (khoaCu !== khoa) {
    setKhoaCu(khoa);
    setSo(buoc);
  }
  const them = useCallback(() => setSo((n) => n + buoc), [buoc]);
  return { so: Math.min(so, tong), con: Math.max(0, tong - so), them };
}

/** Đặt ở cuối danh sách: lọt vào màn hình thì gọi onThem (kèm nút bấm tay phòng khi trình duyệt cũ) */
export function TaiThem({ con, onThem }: { con: number; onThem: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || con <= 0 || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && onThem(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [con, onThem]);
  if (con <= 0) return null;
  return (
    <div ref={ref} className="px-4 py-2 text-center">
      <button type="button" onClick={onThem} className="text-xs font-semibold text-blue-600 hover:underline">
        Hiện thêm ({con} dòng nữa)
      </button>
    </div>
  );
}
