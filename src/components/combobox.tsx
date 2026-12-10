"use client";

import { boDau } from "@/lib/format";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "./ui";
import type { DoiTac } from "@/lib/types";

/** tim: chữ thêm để gõ tìm (không hiện ra), vd. tên viết tắt, địa chỉ */
type Opt = { value: string | number; label: string; sub?: string; tim?: string };

/** Lựa chọn đối tác: gõ tìm được theo tên, tên viết tắt, mã, MST, SĐT, người liên hệ, địa chỉ */
export function optDoiTac(d: DoiTac, label: string = d.ten): Opt {
  return {
    value: d.id,
    label,
    sub: [d.ten_viet_tat, d.ma, d.mst && `MST ${d.mst}`, d.sdt].filter(Boolean).join(" · "),
    tim: [d.nguoi_lien_he, d.dia_chi, d.email].filter(Boolean).join(" "),
  };
}

/** chuẩn hóa để so khớp: bỏ dấu, chữ thường, gộp khoảng trắng (kể cả khoảng trắng đặc biệt) */
const chuan = (s: string) => boDau(s.normalize("NFC")).replace(/[\s\u00a0\u200b]+/g, " ").trim();

/** Ô chọn có tìm kiếm (dùng cho danh sách dài: sản phẩm, đối tác) */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Chọn...",
  disabled,
  className,
}: {
  options: Opt[];
  value: string | number | null | undefined;
  onChange: (v: string | number | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [mo, setMo] = useState(false);
  const [tim, setTim] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const chon = options.find((o) => String(o.value) === String(value ?? ""));

  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setMo(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const loc = useMemo(() => {
    // gõ nhiều chữ: mỗi chữ chỉ cần có mặt ở đâu đó (không cần đúng thứ tự, liền nhau)
    const tu = chuan(tim).split(" ").filter(Boolean);
    const r = tu.length ? options.filter((o) => { const t = chuan(`${o.label} ${o.sub ?? ""} ${o.tim ?? ""}`); return tu.every((w) => t.includes(w)); }) : options;
    return r.slice(0, 100);
  }, [options, tim]);

  return (
    <div ref={ref} className={cx("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setMo(!mo);
          setTim("");
        }}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm outline-none focus:border-blue-500 disabled:bg-slate-100"
      >
        <span className={cx("truncate", !chon && "text-slate-400")}>{chon ? chon.label : placeholder}</span>
        <ChevronDown size={14} className="shrink-0 text-slate-400" />
      </button>
      {mo && (
        <div className="absolute z-40 mt-1 w-full min-w-[260px] rounded-lg border border-slate-200 bg-white shadow-lg">
          <input
            autoFocus
            value={tim}
            onChange={(e) => setTim(e.target.value)}
            placeholder="Gõ để tìm..."
            className="w-full border-b border-slate-200 px-3 py-2 text-sm outline-none"
          />
          <div className="max-h-64 overflow-y-auto py-1">
            {loc.length === 0 && <div className="px-3 py-2 text-sm text-slate-400">Không tìm thấy</div>}
            {loc.map((o) => (
              <button
                type="button"
                key={o.value}
                onClick={() => {
                  onChange(o.value);
                  setMo(false);
                }}
                className={cx("block w-full px-3 py-1.5 text-left text-sm hover:bg-blue-50", String(o.value) === String(value) && "bg-blue-50")}
              >
                <div className="truncate">{o.label}</div>
                {o.sub && <div className="truncate text-xs text-slate-400">{o.sub}</div>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
