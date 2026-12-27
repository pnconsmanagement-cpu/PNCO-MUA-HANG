"use client";

import { xoaHetNho } from "@/lib/bo-nho";
import { KhungThongBao } from "./thong-bao";
import { KhungTinZalo } from "./tin-zalo";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Database,
  Download,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  Receipt,
  Settings,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Users,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import type { TrangQuyen } from "@/lib/quyen";
import { useApp, xoaCache } from "./app-context";
import { cx } from "./ui";

// Form đơn hàng khá lớn: chỉ tải khi mở đơn lần đầu, các trang khác mở nhanh hơn
const taiFormDon = () => import("./don-hang-form");
const DonHangForm = dynamic(() => taiFormDon().then((m) => m.DonHangForm));

// Tên công ty hiện trên header: đặt NEXT_PUBLIC_TEN_CONG_TY trên Vercel để đổi
const TEN_CONG_TY = process.env.NEXT_PUBLIC_TEN_CONG_TY || "CÔNG TY TNHH XÂY DỰNG - CƠ ĐIỆN PHÚC NGUYÊN";

type BadgeMau = "red" | "green" | "orange";
type MenuItem = {
  href: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  count?: number;
  badge?: string;
  badgeMau?: BadgeMau;
  admin?: boolean;
  /** cần ô "Xem" của trang này trong bảng phân quyền */
  quyen?: TrangQuyen;
};

const badgeCls: Record<BadgeMau, string> = {
  red: "bg-red-600 text-white",
  green: "bg-green-600 text-white",
  orange: "bg-orange-500 text-white",
};

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };

export function AppShell({ children }: { children: ReactNode }) {
  const { toi, laAdmin, co, demMenu, dm, donDangMo, moDon } = useApp();
  const duocLapDon = co("don_hang", "them");
  const path = usePathname();
  const router = useRouter();
  const [thuGon, setThuGon] = useState(false);
  const [moMobile, setMoMobile] = useState(false);
  // Menu tài khoản: mở từ nút trên đầu (điện thoại) hay từ góc trái dưới (menu trái)
  const [moUser, setMoUser] = useState<false | "tren" | "duoi">(false);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [anBanner, setAnBanner] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);

  // tải sẵn form đơn hàng lúc trình duyệt rảnh để lần đầu bấm mở đơn không phải chờ
  useEffect(() => {
    const id = setTimeout(() => void taiFormDon(), 3000);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
      setAnBanner(localStorage.getItem("an-banner-cai-app") === "1");
    };
    window.addEventListener("beforeinstallprompt", h);
    const dong = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || (t as Element).closest?.("[data-nut-user]")) return;
      setMoUser(false);
    };
    document.addEventListener("mousedown", dong);
    return () => {
      window.removeEventListener("beforeinstallprompt", h);
      document.removeEventListener("mousedown", dong);
    };
  }, []);

  useEffect(() => {
    setMoMobile(false);
  }, [path]);

  const dangThiCong = dm.duAn.filter((d) => d.trang_thai === "Đang thi công").length;

  const menu: MenuItem[] = [
    { href: "/", icon: LayoutDashboard, title: "Tổng quan", desc: "Số liệu chính trong tháng" },
    { href: "/san-pham", icon: Package, title: "Sản Phẩm & Vật Tư", desc: "Cơ Khí, Điện, Tự Động Hóa, PCCC", count: dm.sanPham.length, quyen: "san_pham" },
    {
      href: "/don-hang",
      icon: ShoppingCart,
      title: "Đơn Hàng",
      desc: "Đơn mua vật tư, đơn bán, phiếu nhập xuất",
      count: demMenu.don_tong,
      badge: demMenu.don_moi ? `${demMenu.don_moi} chờ duyệt` : undefined,
      badgeMau: "red",
    },
    {
      href: "/ton-kho",
      icon: Warehouse,
      title: "Tồn Kho",
      desc: "Tồn theo Kho / Văn phòng",
      badge: demMenu.duoi_min ? `${demMenu.duoi_min} sắp hết` : undefined,
      badgeMau: "orange",
      quyen: "ton_kho",
    },
    { href: "/chi-tieu", icon: Receipt, title: "Chi Tiêu Site", desc: "Bill chi phí tại công trình" },
    {
      href: "/du-an",
      icon: FolderKanban,
      title: "Dự Án",
      desc: "Công trình thi công & khách hàng",
      count: dm.duAn.length,
      badge: dangThiCong ? `${dangThiCong} thi công` : undefined,
      badgeMau: "green",
      quyen: "du_an",
    },
    { href: "/doi-tac", icon: Building2, title: "NCC / Khách Hàng", desc: "Nhập tay hoặc chụp ảnh để AI đọc", count: dm.doiTac.length, quyen: "doi_tac" },
    { href: "/bao-cao", icon: BarChart3, title: "Báo Cáo & Biểu Đồ", desc: "Theo năm, tháng, nhân viên, dự án", quyen: "bao_cao" },
    { href: "/nhan-vien", icon: Users, title: "Nhân Viên", desc: "Tài khoản & phân quyền", admin: true, count: dm.nhanVien.length },
    { href: "/danh-muc", icon: Settings2, title: "Danh Mục", desc: "Nhóm hàng, kho, hạng mục chi", quyen: "danh_muc" },
    { href: "/tai-lieu", icon: BookOpen, title: "Tài Liệu Kỹ Thuật", desc: "Catalogue & link nhà sản xuất", quyen: "tai_lieu" },
    { href: "/cai-dat", icon: Settings, title: "Cài Đặt", desc: "Link thư mục Google Drive hồ sơ", admin: true },
  ];

  const dangXem = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const trangHienTai = menu.find((m) => m.href !== "/" && dangXem(m.href));
  const khongDuocXem = !!trangHienTai?.quyen && !co(trangHienTai.quyen, "xem");

  async function dangXuat() {
    xoaCache();
    xoaHetNho(); // người khác đăng nhập trên máy này không thấy dữ liệu của người trước
    await supabase().auth.signOut();
    router.replace("/dang-nhap");
    router.refresh();
  }

  const vaiTro = laAdmin ? "Admin" : co("don_hang", "sua") ? "Phụ trách" : "Nhân viên";
  const sidebar = (
    <nav className="flex h-full flex-col text-white">
      <div className={cx("flex items-center gap-2 border-b border-white/10 px-4 py-3.5", thuGon && "lg:justify-center lg:px-2")}>
        <ClipboardList size={20} className="shrink-0 text-slate-300" />
        <div className={cx("min-w-0 flex-1", thuGon && "lg:hidden")}>
          <div className="text-[13px] font-extrabold uppercase tracking-wide">Menu điều hướng</div>
          <div className="truncate text-[11px] text-slate-400">Quản lý Mua hàng &amp; Kho M&amp;E</div>
        </div>
        <button
          onClick={() => setThuGon(!thuGon)}
          className="hidden rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:block"
          aria-label="Thu gọn menu"
        >
          {thuGon ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
        <button onClick={() => setMoMobile(false)} className="rounded p-1 text-slate-400 lg:hidden" aria-label="Đóng menu">
          <X size={18} />
        </button>
      </div>

      {duocLapDon && <div className={cx("px-3 pt-3", thuGon && "lg:px-2")}>
        <button
          onClick={() => { setMoMobile(false); moDon({ id: "moi", loai: "mua" }); }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-3 py-2.5 text-[13px] font-extrabold uppercase tracking-wide text-white shadow hover:bg-green-700"
          title="Tạo đơn mua hàng"
        >
          <PlusCircle size={17} />
          <span className={cx(thuGon && "lg:hidden")}>Tạo đơn mua hàng</span>
        </button>
      </div>}

      <div className={cx("px-4 pb-1.5 pt-4 text-[11px] font-bold uppercase tracking-widest text-slate-400", thuGon && "lg:hidden")}>
        Danh mục các tab
      </div>
      <div className="cuon-toi flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {menu
          .filter((m) => (!m.admin || laAdmin) && (!m.quyen || co(m.quyen, "xem")))
          .map((m, i) => {
            const Icon = m.icon;
            const active = dangXem(m.href);
            return (
              <Link
                key={m.href}
                href={m.href}
                title={m.title}
                className={cx(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition",
                  active ? "bg-navy-700 shadow-inner" : "hover:bg-white/5",
                  thuGon && "lg:justify-center",
                )}
              >
                {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-blue-500" />}
                {/* số thứ tự tab: đánh theo các tab người này thấy, không nhảy số */}
                <span className={cx("-mr-1 w-5 shrink-0 text-right text-[12px] font-bold tabular-nums", active ? "text-white" : "text-slate-400", thuGon && "lg:hidden")}>{i + 1}.</span>
                <Icon size={18} className={cx("shrink-0", active ? "text-white" : "text-slate-300")} />
                <div className={cx("min-w-0 flex-1", thuGon && "lg:hidden")}>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-bold text-white">{m.title}</span>
                    {m.badge && (
                      <span className={cx("shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold", badgeCls[m.badgeMau ?? "red"])}>{m.badge}</span>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{m.desc}</div>
                </div>
                {m.count != null && m.count > 0 && (
                  <span className={cx("so shrink-0 text-xs text-slate-400", thuGon && "lg:hidden")}>{m.count}</span>
                )}
              </Link>
            );
          })}
      </div>
      {/* Người đang dùng: góc trái dưới */}
      <div className={cx("border-t border-white/10 p-3", thuGon && "lg:px-2")}>
        <button
          onClick={() => setMoUser(moUser ? false : "duoi")}
          data-nut-user
          title={toi.ho_ten}
          className={cx(
            "flex w-full items-center gap-2.5 rounded-lg border border-white/15 bg-navy-800 p-1.5 pr-2.5 text-left hover:bg-navy-700",
            thuGon && "lg:justify-center lg:pr-1.5",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-600 text-sm font-bold">
            {toi.ho_ten.trim().split(/\s+/).pop()?.[0]?.toUpperCase()}
          </span>
          <span className={cx("min-w-0 flex-1", thuGon && "lg:hidden")}>
            <span className="flex items-center gap-1.5 text-[13px] font-bold">
              <span className="truncate">{toi.ho_ten}</span>
              <span className="shrink-0 rounded bg-green-600 px-1 text-[10px] font-bold">{vaiTro}</span>
            </span>
            <span className="block text-[11px] text-slate-400">{laAdmin ? "Quản trị hệ thống" : "Thành viên"}</span>
          </span>
          <ChevronUp size={14} className={cx("shrink-0 text-slate-400", thuGon && "lg:hidden")} />
        </button>
      </div>
    </nav>
  );

  // Thanh dưới đáy trên điện thoại: các màn nhân viên dùng nhiều nhất
  const thanhDuoi: { ten: string; icon: LucideIcon; href?: string; lapDon?: boolean }[] = [
    { ten: "Tổng quan", icon: LayoutDashboard, href: "/" },
    { ten: "Đơn hàng", icon: ShoppingCart, href: "/don-hang" },
    ...(duocLapDon ? [{ ten: "Tạo đơn", icon: PlusCircle, lapDon: true }] : []),
    ...(co("ton_kho", "xem") ? [{ ten: "Tồn kho", icon: Warehouse, href: "/ton-kho" }] : [{ ten: "Chi tiêu", icon: Receipt, href: "/chi-tieu" }]),
    { ten: "Menu", icon: Menu },
  ];


  return (
    <div className="flex min-h-screen flex-col bg-nen">
      {/* Header 2 tầng */}
      <header className="relative bg-navy-900 pt-[env(safe-area-inset-top)] text-white shadow-md print:hidden">
        <div className="flex items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 md:pb-2 md:pr-48 md:pt-3">
          <button className="-ml-1 rounded-lg p-2 hover:bg-white/10 lg:hidden" onClick={() => setMoMobile(true)} aria-label="Mở menu">
            <Menu size={22} />
          </button>
          <Link href="/" className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 md:h-11 md:w-11 items-center justify-center rounded-lg border border-teal-400/50 bg-navy-800 text-teal-300">
              <Building2 size={24} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="truncate text-base font-extrabold uppercase tracking-wide sm:text-xl max-md:line-clamp-2 max-md:whitespace-normal max-sm:text-[13px] max-sm:leading-tight">{TEN_CONG_TY}</span>
                <span className="hidden items-center gap-1 rounded border border-green-500/60 bg-green-500/10 px-2 py-0.5 text-[11px] font-bold uppercase text-green-400 sm:inline-flex">
                  <CheckCircle2 size={12} /> M&amp;E EPC Contractor
                </span>
              </div>
              <div className="mt-0.5 hidden flex-wrap items-center gap-x-2 text-xs text-slate-400 sm:flex">
                <span>📋 Quản lý Mua hàng, Kho &amp; Chi tiêu Site: Năm {new Date().getFullYear()}</span>
                <span>•</span>
                <span>Phân quyền theo nhân viên</span>
                <span>•</span>
                <span className="font-semibold text-amber-400">{dangThiCong} Công trình thi công</span>
              </div>
            </div>
          </Link>
          {/* Điện thoại: nút tài khoản nằm ngay hàng trên cùng (hàng nút nhanh bị ẩn) */}
          <button
            onClick={() => setMoUser(moUser ? false : "tren")}
            data-nut-user
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-600 text-sm font-bold lg:hidden"
            aria-label="Tài khoản"
          >
            {toi.ho_ten.trim().split(/\s+/).pop()?.[0]?.toUpperCase()}
          </button>
        </div>

        <div className="hidden items-center gap-2 overflow-x-auto px-3 pb-3 sm:px-4 md:flex md:pr-48">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-950 px-3 py-2 text-xs font-bold ring-1 ring-indigo-400/30">
            <Database size={14} className="text-indigo-300" /> Supabase: <span className="text-green-400">Kết nối</span>
          </span>
          {duocLapDon && (
            <button onClick={() => moDon({ id: "moi", loai: "mua" })} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-xs font-bold hover:bg-green-700">
              <PlusCircle size={14} /> Tạo Đơn Mua (PO)
            </button>
          )}
          {co("chi_tieu", "them") && (
            <Link href="/chi-tieu?them=1" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold hover:bg-blue-700">
              <Receipt size={14} /> Tạo Chi Tiêu Site
            </Link>
          )}
          {co("ton_kho", "xem") && (
            <Link href="/ton-kho" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold hover:bg-orange-600">
              <Boxes size={14} /> Xem Tồn Kho
            </Link>
          )}
          {laAdmin && (
            <Link href="/nhan-vien" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold hover:bg-blue-800">
              <ShieldCheck size={14} /> Phân Quyền Thành Viên
            </Link>
          )}
          {installEvt && (
            <button
              onClick={async () => {
                await installEvt.prompt();
                setInstallEvt(null);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20"
            >
              <Download size={14} /> Cài App
            </button>
          )}

        </div>
        {/* Logo công ty góc phải, giữ nền trắng như logo gốc */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-pnco.png"
          alt="PNCO Construction"
          className="absolute right-4 top-1/2 hidden h-14 w-auto -translate-y-1/2 rounded-md bg-white px-2 py-1 md:block"
          style={{ marginTop: "calc(env(safe-area-inset-top) / 2)" }}
        />
      </header>
      {moUser && (
        <div
          ref={menuRef}
          className={cx(
            "fixed z-[60] w-60 overflow-hidden rounded-lg bg-white py-1 text-sm text-slate-700 shadow-lg ring-1 ring-slate-200",
            moUser === "duoi"
              ? "bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] left-3"
              : "right-3 top-[calc(env(safe-area-inset-top)+3.5rem)] md:right-4 md:top-20",
          )}
        >
          <div className="border-b border-slate-100 px-3 py-2 text-xs text-slate-500">
            <b className="block text-sm text-slate-800">{toi.ho_ten} · {vaiTro}</b>
            {toi.email ?? toi.tai_khoan}
          </div>
          <button onClick={dangXuat} className="flex w-full items-center gap-2 px-3 py-3 hover:bg-slate-50 md:py-2">
            <LogOut size={15} /> Đăng xuất
          </button>
        </div>
      )}

      {installEvt && !anBanner && (
        <div className="flex items-center gap-3 bg-blue-600 px-4 py-2 text-sm text-white print:hidden lg:hidden">
          <Download size={16} />
          <span className="flex-1">Cài app lên điện thoại để mở nhanh như ứng dụng.</span>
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
        {/* Menu trái (máy tính) */}
        <aside className={cx("sticky top-0 hidden h-screen shrink-0 bg-navy-900 transition-all print:hidden lg:block", thuGon ? "w-[72px]" : "w-[262px]")}>
          {sidebar}
        </aside>

        {/* Menu trượt (điện thoại) */}
        {moMobile && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMoMobile(false)}>
            <div className="absolute inset-0 bg-black/50" />
            <aside className="absolute inset-y-0 left-0 w-[85vw] max-w-[300px] bg-navy-900 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]" onClick={(e) => e.stopPropagation()}>
              {sidebar}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 p-2.5 pb-24 sm:p-5 sm:pb-24 md:pb-5">
          {khongDuocXem ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Bạn chưa được cấp quyền xem trang này. Nhờ admin tick ô “Xem” trong mục Nhân viên → Phân quyền.
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      {/* Thanh điều hướng dưới đáy (điện thoại / máy tính bảng nhỏ) */}
      <nav className="pb-an-toan fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-2px_10px_rgba(15,27,45,0.08)] backdrop-blur print:hidden md:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-around">
          {thanhDuoi.map((m) =>
            m.lapDon ? (
              <button
                key="lap-don"
                onClick={() => moDon({ id: "moi", loai: "mua" })}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold text-green-700"
              >
                <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-white shadow-lg ring-4 ring-white">
                  <PlusCircle size={24} />
                </span>
                Tạo đơn
              </button>
            ) : m.href ? (
              <Link
                key={m.href}
                href={m.href}
                className={cx(
                  "flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold",
                  dangXem(m.href) ? "text-blue-700" : "text-slate-500",
                )}
              >
                <m.icon size={22} />
                {m.ten}
              </Link>
            ) : (
              <button
                key="menu"
                onClick={() => setMoMobile(true)}
                className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold text-slate-500"
              >
                <Menu size={22} />
                {m.ten}
              </button>
            ),
          )}
        </div>
      </nav>
      <KhungThongBao />
      <KhungTinZalo />
      {donDangMo && <DonHangForm key={String(donDangMo.id)} moTa={donDangMo} onDong={() => moDon(null)} />}
    </div>
  );
}
