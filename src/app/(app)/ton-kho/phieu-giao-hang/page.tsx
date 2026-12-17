"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, FileDown, Plus, Search, Trash2, Truck, X } from "lucide-react";
import { boDau, homNay } from "@/lib/format";
import { useApp } from "@/components/app-context";
import { inPdf, PhieuGiaoHangIn, soBienBan, tenFilePhieu, type DongGiao } from "@/components/phieu-giao-hang";
import { Button, Card, ErrorBox, Field, Input } from "@/components/ui";

/**
 * Tạo phiếu giao hàng nhập tay (không cần phiếu xuất): chọn khách hàng, dự án, vật tư giao
 * rồi xuất PDF theo mẫu biên bản bàn giao vật tư. Phiếu chỉ để in, không trừ tồn kho.
 */
export default function TaoPhieuGiaoHang() {
  const { dm } = useApp();
  const router = useRouter();
  const [ngay, setNgay] = useState(homNay());
  const [stt, setStt] = useState("01");
  const [tenKhach, setTenKhach] = useState("");
  const [diaChiKhach, setDiaChiKhach] = useState("");
  const [duAn, setDuAn] = useState("");
  const [diaChiNhan, setDiaChiNhan] = useState("");
  const [dong, setDong] = useState<DongGiao[]>([]);
  const [tim, setTim] = useState("");
  const [loi, setLoi] = useState<string | null>(null);

  const khachHang = useMemo(() => dm.doiTac.filter((x) => x.hoat_dong && x.loai !== "Nhà cung cấp"), [dm.doiTac]);
  const tenDvt = (id: number) => dm.dvt.find((x) => x.id === id)?.ten ?? "";

  // Gõ đúng tên khách / dự án có sẵn thì tự điền địa chỉ
  const chonKhach = (ten: string) => {
    setTenKhach(ten);
    const k = dm.doiTac.find((x) => x.ten === ten);
    if (k) setDiaChiKhach(k.dia_chi ?? "");
  };
  const chonDuAn = (ten: string) => {
    setDuAn(ten);
    const d = dm.duAn.find((x) => x.ten_du_an === ten);
    if (!d) return;
    if (d.dia_chi_site) setDiaChiNhan(d.dia_chi_site);
    const k = dm.doiTac.find((x) => x.id === d.khach_hang_id);
    if (k && !tenKhach.trim()) {
      setTenKhach(k.ten);
      setDiaChiKhach(k.dia_chi ?? "");
    }
  };

  const s = boDau(tim.trim());
  const goiY = s
    ? dm.sanPham.filter((p) => p.trang_thai !== "Ngừng" && boDau(`${p.ma_sp} ${p.ten_sp} ${p.thong_so ?? ""} ${p.ma_hang_ncc ?? ""}`).includes(s)).slice(0, 8)
    : [];

  const themSp = (id: number) => {
    const p = dm.sanPham.find((x) => x.id === id);
    if (!p) return;
    setDong((ds) => [
      ...ds,
      { ten: p.ten_sp + (p.thong_so ? ` ${p.thong_so}` : ""), dvt: tenDvt(p.dvt_id), so_luong: 1, ghi_chu: p.ma_hang_ncc ? `Mã hàng: ${p.ma_hang_ncc}` : "" },
    ]);
    setTim("");
  };
  const suaDong = (i: number, sua: Partial<DongGiao>) => setDong((ds) => ds.map((d, j) => (j === i ? { ...d, ...sua } : d)));

  const xuat = () => {
    if (!tenKhach.trim()) return setLoi("Nhập tên khách hàng (bên nhận hàng).");
    if (!dong.some((d) => d.ten.trim())) return setLoi("Chọn ít nhất 1 vật tư giao hàng.");
    setLoi(null);
    inPdf(tenFilePhieu(tenKhach, ngay));
  };

  const dongIn = dong.filter((d) => d.ten.trim());

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/ton-kho" className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><ArrowLeft size={20} /></Link>
        <h1 className="flex items-center gap-2 text-lg font-bold text-navy-800"><Truck size={20} className="text-blue-600" /> Tạo phiếu giao hàng</h1>
        <Button variant="outline" className="ml-auto" onClick={() => (window.history.length > 1 ? router.back() : router.push("/ton-kho"))}>
          <X size={16} /> Đóng
        </Button>
        <Button onClick={xuat}><FileDown size={16} /> Xuất PDF</Button>
      </div>

      <div className="mb-4 space-y-4 print:hidden">
        <Card className="p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Khách hàng (bên nhận)" required>
              <Input list="ds-khach-giao" value={tenKhach} onChange={(e) => chonKhach(e.target.value)} placeholder="Chọn hoặc gõ tên khách hàng" />
              <datalist id="ds-khach-giao">{khachHang.map((k) => <option key={k.id} value={k.ten} />)}</datalist>
            </Field>
            <Field label="Địa chỉ khách hàng">
              <Input value={diaChiKhach} onChange={(e) => setDiaChiKhach(e.target.value)} />
            </Field>
            <Field label="Dự án" hint="Chọn dự án có sẵn sẽ tự điền địa chỉ nhận hàng">
              <Input list="ds-du-an-giao" value={duAn} onChange={(e) => chonDuAn(e.target.value)} placeholder="Không bắt buộc" />
              <datalist id="ds-du-an-giao">{dm.duAn.map((d) => <option key={d.id} value={d.ten_du_an} />)}</datalist>
            </Field>
            <Field label="Địa chỉ nhận hàng">
              <Input value={diaChiNhan} onChange={(e) => setDiaChiNhan(e.target.value)} placeholder="Để trống sẽ lấy địa chỉ khách hàng" />
            </Field>
            <Field label="Ngày giao">
              <Input type="date" value={ngay} onChange={(e) => e.target.value && setNgay(e.target.value)} />
            </Field>
            <Field label="Số thứ tự phiếu trong ngày" hint={<>Số biên bản: <b>{soBienBan(ngay, stt || "01")}</b></>}>
              <Input inputMode="numeric" value={stt} onChange={(e) => setStt(e.target.value.replace(/\D/g, "").slice(0, 3))} />
            </Field>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-navy-800">Vật tư giao hàng <span className="text-red-500">*</span></div>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm mã, tên vật tư để thêm vào phiếu..." />
            {goiY.length > 0 && (
              <div className="absolute z-20 mt-1 w-full divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                {goiY.map((p) => (
                  <button key={p.id} type="button" onClick={() => themSp(p.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-blue-50">
                    <span className="so w-24 shrink-0 text-xs font-semibold text-blue-700">{p.ma_sp}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{p.ten_sp}{p.thong_so ? ` ${p.thong_so}` : ""}</span>
                    <span className="shrink-0 text-xs text-slate-500">{tenDvt(p.dvt_id)}</span>
                  </button>
                ))}
              </div>
            )}
            {s && goiY.length === 0 && <p className="mt-1 text-xs text-slate-500">Không thấy vật tư này. Bấm “Thêm dòng tự nhập” để gõ tay.</p>}
          </div>

          {dong.length > 0 && (
            <div className="mt-3 space-y-2">
              <div className="hidden grid-cols-[2rem_1fr_6rem_6rem_12rem_2rem] gap-2 px-1 text-[11px] font-bold uppercase text-slate-500 md:grid">
                <span>STT</span><span>Tên vật tư / quy cách</span><span>ĐVT</span><span>Số lượng</span><span>Ghi chú</span><span />
              </div>
              {dong.map((d, i) => (
                <div key={i} className="grid grid-cols-[2rem_1fr_2rem] items-center gap-2 rounded-lg border border-slate-200 p-2 md:grid-cols-[2rem_1fr_6rem_6rem_12rem_2rem] md:border-0 md:p-0 md:px-1">
                  <span className="text-center text-sm text-slate-500">{i + 1}</span>
                  <Input value={d.ten} onChange={(e) => suaDong(i, { ten: e.target.value })} placeholder="Tên vật tư" />
                  <button type="button" onClick={() => setDong((ds) => ds.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 md:order-last" title="Bỏ dòng này">
                    <Trash2 size={16} />
                  </button>
                  <div className="col-span-3 grid grid-cols-[5rem_5rem_1fr] gap-2 md:contents">
                    <Input value={d.dvt} onChange={(e) => suaDong(i, { dvt: e.target.value })} placeholder="ĐVT" />
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={d.so_luong ?? ""}
                      onChange={(e) => suaDong(i, { so_luong: e.target.value === "" ? null : Number(e.target.value) })}
                      placeholder="SL"
                    />
                    <Input value={d.ghi_chu} onChange={(e) => suaDong(i, { ghi_chu: e.target.value })} placeholder="Ghi chú" />
                  </div>
                </div>
              ))}
            </div>
          )}
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setDong((ds) => [...ds, { ten: "", dvt: "", so_luong: 1, ghi_chu: "" }])}>
            <Plus size={14} /> Thêm dòng tự nhập
          </Button>
        </Card>
        <ErrorBox msg={loi} />
        <p className="text-xs text-slate-500">
          Bản xem trước bên dưới là đúng file PDF sẽ xuất. Bấm “Xuất PDF”, ở hộp in chọn “Lưu thành PDF” (Save as PDF). Phiếu này chỉ để in, không trừ tồn kho; muốn trừ tồn hãy lập phiếu bằng nút “Xuất kho”.
        </p>
      </div>

      <PhieuGiaoHangIn
        ngay={ngay}
        soBB={soBienBan(ngay, stt || "01")}
        tenKhach={tenKhach}
        diaChiKhach={diaChiKhach}
        duAn={duAn}
        diaChiNhan={diaChiNhan || diaChiKhach}
        dong={dongIn}
      />
    </div>
  );
}
