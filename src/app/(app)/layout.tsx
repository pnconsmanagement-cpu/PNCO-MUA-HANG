"use client";

import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
import type { NhanVien } from "@/lib/types";
import { AppProvider, docCache, ghiCache, xoaCache } from "@/components/app-context";
import { AppShell } from "@/components/app-shell";
import { Button, Loading } from "@/components/ui";

export default function AppLayout({ children }: { children: ReactNode }) {
  const [toi, setToi] = useState<NhanVien | null | undefined>(undefined);

  useEffect(() => {
    // Có dữ liệu lần trước thì hiện ngay, đồng thời hỏi lại máy chủ ở nền
    const c = docCache();
    supabase()
      .auth.getSession() // đọc phiên trên máy, không gọi mạng
      .then(({ data }) => {
        if (c?.toi && data.session?.user.id === c.uid) setToi((cu) => cu ?? c.toi);
      });
    supabase()
      .rpc("toi")
      .then(({ data, error }) => {
        if (error && c?.toi) return; // mất mạng: giữ bản cũ
        const nv = data && data.id ? (data as NhanVien) : null;
        setToi(nv);
        if (nv) ghiCache({ uid: nv.id, toi: nv });
        else xoaCache();
      });
  }, []);

  if (toi === undefined) return <Loading />;
  if (toi === null || !toi.hoat_dong) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="max-w-md space-y-3 rounded-2xl bg-white p-6 text-center shadow">
          <h1 className="text-lg font-bold">Tài khoản chưa được kích hoạt</h1>
          <p className="text-sm text-slate-600">
            Tài khoản này chưa có hồ sơ nhân viên hoặc đã bị tạm khóa. Hãy liên hệ admin. Nếu bạn vừa cài đặt Supabase, kiểm tra đã chạy file
            <code className="mx-1 rounded bg-slate-100 px-1">supabase/setup.sql</code>
            trước khi tạo tài khoản đầu tiên.
          </p>
          <Button
            variant="outline"
            onClick={async () => {
              xoaCache();
              await supabase().auth.signOut();
              window.location.href = "/dang-nhap";
            }}
          >
            Đăng xuất
          </Button>
        </div>
      </div>
    );
  }
  return (
    <AppProvider toi={toi}>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
