"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

const SU_KIEN = "pnco-thong-bao";

/** Hiện thông báo nhỏ góc dưới màn hình (VD: "Đã lưu đơn DH-...") */
export function thongBao(msg: string) {
  window.dispatchEvent(new CustomEvent(SU_KIEN, { detail: msg }));
}

/** Đặt 1 lần trong khung app để hiện thông báo */
export function KhungThongBao() {
  const [ds, setDs] = useState<{ id: number; msg: string }[]>([]);
  useEffect(() => {
    const h = (e: Event) => {
      const id = Date.now() + Math.random();
      setDs((x) => [...x, { id, msg: (e as CustomEvent<string>).detail }]);
      setTimeout(() => setDs((x) => x.filter((t) => t.id !== id)), 3500);
    };
    window.addEventListener(SU_KIEN, h);
    return () => window.removeEventListener(SU_KIEN, h);
  }, []);
  if (!ds.length) return null;
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[80] md:bottom-5 flex -translate-x-1/2 flex-col items-center gap-2">
      {ds.map((t) => (
        <div key={t.id} role="status" className="flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xl">
          <CheckCircle2 size={18} /> {t.msg}
        </div>
      ))}
    </div>
  );
}
