"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import { Button, ErrorBox, Field, Input } from "@/components/ui";

export default function DangNhap() {
  const [tk, setTk] = useState("");
  const [mk, setMk] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  async function dangNhap(e: React.FormEvent) {
    e.preventDefault();
    setLoi(null);
    setDang(true);
    // Nhân viên không có email: đăng nhập bằng tên tài khoản (app tự thêm @pnco.local)
    const email = tk.includes("@") ? tk.trim() : `${tk.trim().toLowerCase()}@pnco.local`;
    const { error } = await supabase().auth.signInWithPassword({ email, password: mk });
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    window.location.href = "/";
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0b1a33] p-4">
      <form onSubmit={dangNhap} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-black text-white">P</div>
          <div>
            <div className="text-lg font-extrabold text-slate-900">PNCONs</div>
            <div className="text-xs text-slate-500">Quản lý mua bán & kho</div>
          </div>
        </div>
        <Field label="Tài khoản hoặc email">
          <Input value={tk} onChange={(e) => setTk(e.target.value)} autoComplete="username" required autoFocus />
        </Field>
        <Field label="Mật khẩu">
          <Input type="password" value={mk} onChange={(e) => setMk(e.target.value)} autoComplete="current-password" required />
        </Field>
        <ErrorBox msg={loi} />
        <Button type="submit" className="w-full" disabled={dang}>
          {dang ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>
        <p className="text-center text-xs text-slate-400">Chưa có tài khoản? Liên hệ admin để được cấp.</p>
      </form>
    </div>
  );
}
