"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Boxes,
  Building2,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Download,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useApp } from "./app-context";
import { cx } from "./ui";

type MenuItem = { href: string; icon: typeof Menu; title: string; desc: string; badge?: string; badgeWarn?: boolean; admin?: boolean };

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };

export function AppShell({ children }: { children: ReactNode }) {
  const { toi, laAdmin, demMenu, dm } = useApp();
  const path = usePathname();
  const router = useRouter();
  const [thuGon, setThuGon] = useState(false);
  const [moMobile, setMoMobile] = useState(false);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [anBanner, setAnBanner] = useState(true);

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
      setAnBanner(localStorage.getItem("an-banner-cai-app") === "1");
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  // đóng menu trượt khi chuyển trang
  useEffect(() => {
    setMoMobile(false);
  }, [path]);

  const menu: MenuItem[] = [
    { href: "/", icon: LayoutDashboard, title: "Tổng quan", desc: "Số liệu chính trong tháng" },
    {
      href: "/don-hang",
      icon: ClipboardList,
      title: "Đơn hàng",
      desc: "Mua / Bán, phiếu nhập xuất",
      badge: demMenu.don_moi ? String(demMenu.don_moi) : undefined,
      badgeWarn: true,
    },
    {
      href: "/ton-kho",
      icon: Boxes,
      title: "Tồn kho",
      desc: "Theo Kho / Văn phòng",
      badge: demMenu.duoi_min ? String(demMenu.duoi_min) : undefined,
      badgeWarn: true,
    },
    { href: "/chi-tieu", icon: Receipt, title: "Chi tiêu site", desc: "Bill chi phí công trình" },
    { href: "/san-pham", icon: Package, title: "Sản phẩm & vật tư", desc: "Cơ Khí, Điện, TĐH, PCCC", badge: String(dm.sanPham.length || "") || undefined },
    { href: "/doi-tac", icon: Building2, title: "NCC / Khách hàng", desc: "Nhập tay hoặc chụp ảnh", badge: String(dm.doiTac.length || "") || undefined },
    { href: "/du-an", icon: FolderKanban, title: "Dự án", desc: "Công trình theo khách hàng", badge: String(dm.duAn.length || "") || undefined },
    { href: "/bao-cao", icon: BarChart3, title: "Báo cáo", desc: "Theo năm, tháng, nhân viên" },
    { href: "/nhan-vien", icon: Users, title: "Nhân viên", desc: "Tài khoản và phân quyền", admin: true, badge: String(dm.nhanVien.length || "") || undefined },
    { href: "/danh-muc", icon: Settings2, title: "Danh mục", desc: "Nhóm hàng, kho, hạng mục", admin: true },
  ];

  const dangXem = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  async function dangXuat() {
    await supabase().auth.signOut();
    router.replace("/dang-nhap");
    router.refresh();
  }

  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className={cx("space-y-2 p-3", thuGon && "lg:px-2")}>
        <Link
          href="/don-hang/moi?loai=mua"
          className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-green-700"
          title="Tạo đơn mua hàng"
        >
          <Plus size={18} />
          <span className={cx(thuGon && "lg:hidden")}>Tạo đơn mua hàng</span>
        </Link>
        <Link
          href="/chi-tieu?them=1"
          className="flex items-center justify-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
          title="Thêm chi tiêu"
        >
          <Plus size={16} />
          <span className={cx(thuGon && "lg:hidden")}>Thêm chi tiêu</span>
        </Link>
      </div>
      <div className={cx("px-4 pb-1 pt-2 text-[10px] font-bold uppercase tracking-widest text-blue-200/60", thuGon && "lg:hidden")}>
        Danh mục các tab
      </div>
      <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {menu
          .filter((m) => !m.admin || laAdmin)
          .map((m) => {
            const Icon = m.icon;
            const active = dangXem(m.href);
            return (
              <Link
                key={m.href}
                href={m.href}
                title={m.title}
                className={cx(
                  "flex items-center gap-3 rounded-lg px-3 py-2 transition",
                  active ? "bg-blue-600 text-white" : "text-blue-50/90 hover:bg-white/10",
                )}
              >
                <Icon size={19} className="shrink-0" />
                <div className={cx("min-w-0 flex-1", thuGon && "lg:hidden")}>
                  <div className="truncate text-sm font-semibold">{m.title}</div>
                  <div className={cx("truncate text-[11px]", active ? "text-blue-100" : "text-blue-200/60")}>{m.desc}</div>
                </div>
                {m.badge && (
                  <span
                    className={cx(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                      thuGon && "lg:hidden",
                      m.badgeWarn ? "bg-orange-500 text-white" : "bg-white/15 text-white",
                    )}
                  >
                    {m.badge}
                  </span>
                )}
              </Link>
            );
          })}
      </div>
      <div className="border-t border-white/10 p-3">
        <div className={cx("mb-2 truncate text-xs text-blue-100", thuGon && "lg:hidden")}>
          {toi.ho_ten} · {laAdmin ? "Admin" : toi.phu_trach_don ? "Phụ trách đơn" : "Nhân viên"}
        </div>
        <button onClick={dangXuat} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-blue-100 hover:bg-white/10" title="Đăng xuất">
          <LogOut size={16} />
          <span className={cx(thuGon && "lg:hidden")}>Đăng xuất</span>
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-[#0b1a33] px-3 py-2.5 text-white shadow print:hidden sm:px-4">
        <button className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden" onClick={() => setMoMobile(true)} aria-label="Mở menu">
          <Menu size={22} />
        </button>
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-black">P</div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-extrabold tracking-wide">PNCONs</span>
              <span className="hidden rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-blue-200 sm:inline">M&amp;E EPC CONTRACTOR</span>
            </div>
            <div className="truncate text-[11px] text-blue-200/80">Quản lý mua bán & kho · {dm.duAn.length} công trình</div>
          </div>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/don-hang/moi?loai=mua" className="hidden items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold hover:bg-green-700 md:inline-flex">
            <Plus size={14} /> Tạo đơn mua
          </Link>
          {laAdmin && (
            <Link href="/nhan-vien?them=1" className="hidden items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold hover:bg-blue-700 md:inline-flex">
              <UserPlus size={14} /> Thêm nhân viên
            </Link>
          )}
          <span className="hidden items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs sm:inline-flex" title="Đã kết nối Supabase">
            <span className="h-2 w-2 rounded-full bg-green-400" /> Supabase
          </span>
        </div>
      </header>

      {installEvt && !anBanner && (
        <div className="flex items-center gap-3 bg-blue-600 px-4 py-2 text-sm text-white print:hidden">
          <Download size={16} />
          <span className="flex-1">Cài app lên điện thoại / máy tính để mở nhanh như ứng dụng.</span>
          <button
            className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-blue-700"
            onClick={async () => {
              await installEvt.prompt();
              setInstallEvt(null);
            }}
          >
            Cài ngay
          </button>
          <button
            aria-label="Đóng"
            onClick={() => {
              localStorage.setItem("an-banner-cai-app", "1");
              setAnBanner(true);
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex flex-1">
        {/* Sidebar desktop */}
        <aside className={cx("sticky top-[56px] hidden h-[calc(100vh-56px)] shrink-0 bg-[#13294b] transition-all print:hidden lg:block", thuGon ? "w-[72px]" : "w-64")}>
          {sidebar}
          <button
            onClick={() => setThuGon(!thuGon)}
            className="absolute -right-3 top-4 rounded-full border border-slate-300 bg-white p-0.5 text-slate-600 shadow"
            aria-label="Thu gọn menu"
          >
            {thuGon ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
          </button>
        </aside>

        {/* Sidebar mobile */}
        {moMobile && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMoMobile(false)}>
            <div className="absolute inset-0 bg-black/40" />
            <aside className="absolute inset-y-0 left-0 w-72 bg-[#13294b]" onClick={(e) => e.stopPropagation()}>
              {sidebar}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 p-3 sm:p-5">{children}</main>
      </div>
    </div>
  );
}
