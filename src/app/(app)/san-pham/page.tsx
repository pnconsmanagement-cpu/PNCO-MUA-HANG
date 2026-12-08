"use client";

import { useEffect, useMemo, useState } from "react";
import { FileDown, Pencil, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtSo, fmtTien, loiDeHieu } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import type { KetQuaAi, SanPham, TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { layDvtId, nhomTheoTen, SanPhamForm } from "@/components/forms";
import { PhotoReader } from "@/components/photo-reader";
import { Button, Card, Empty, ErrorBox, Input, Modal, Pill, SectionHeader, Select, Table, Td, Th, ViewToggle } from "@/components/ui";

type DongAnh = KetQuaAi["san_pham"][number] & { chon: boolean; nhom_id: number | undefined };

export default function SanPhamPage() {
  const { dm, taiLaiDanhMuc } = useApp();
  const [tim, setTim] = useState("");
  const [nhom, setNhom] = useState("");
  const [nhomCon, setNhomCon] = useState("");
  const [tt, setTt] = useState("Đang dùng");
  const [che, setChe] = useState<"the" | "bang">("bang");
  const [form, setForm] = useState<Partial<SanPham> | null>(null);
  const [ton, setTon] = useState<Record<string, Record<string, number>>>({});
  const [anh, setAnh] = useState<{ ds: DongAnh[]; ncc: number | null; anhId: number | null } | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  useEffect(() => {
    supabase()
      .from("v_ton_kho")
      .select("vi_tri,ma_sp,ton")
      .then(({ data }) => {
        const m: Record<string, Record<string, number>> = {};
        for (const r of (data ?? []) as TonKho[]) (m[r.ma_sp] ??= {})[r.vi_tri] = Number(r.ton);
        setTon(m);
      });
  }, [dm.sanPham]);

  const loc = useMemo(() => {
    const s = tim.trim().toLowerCase();
    return dm.sanPham.filter(
      (x) =>
        (!s || `${x.ma_sp} ${x.ten_sp} ${x.thong_so ?? ""} ${x.ma_hang_ncc ?? ""}`.toLowerCase().includes(s)) &&
        (!nhom || x.nhom_hang_id === Number(nhom)) &&
        (!nhomCon || x.nhom_con_id === Number(nhomCon)) &&
        (!tt || x.trang_thai === tt),
    );
  }, [dm.sanPham, tim, nhom, nhomCon, tt]);

  const tenNhom = (id: number) => dm.nhomHang.find((n) => n.id === id)?.ten ?? "";
  const tenCon = (id: number | null) => dm.nhomCon.find((n) => n.id === id)?.ten ?? "";
  const tenDvt = (id: number) => dm.dvt.find((n) => n.id === id)?.ten ?? "";

  async function luuTuAnh() {
    if (!anh) return;
    setDang(true);
    setLoi(null);
    try {
      let ds = dm.dvt;
      for (const s of anh.ds.filter((x) => x.chon)) {
        if (!s.nhom_id) throw new Error(`Chọn nhóm hàng cho “${s.ten}”`);
        const dvtId = await layDvtId(s.dvt || "Cái", ds);
        ds = [...ds, { id: dvtId, ten: s.dvt || "Cái" }];
        const { error } = await supabase().from("san_pham").insert({
          ten_sp: s.ten,
          nhom_hang_id: s.nhom_id,
          dvt_id: dvtId,
          thong_so: s.thong_so,
          ma_hang_ncc: s.ma_ncc,
          ncc_mac_dinh_id: anh.ncc,
          gia_nhap_gan_nhat: s.don_gia,
          nguon: "anh",
          anh_chung_tu_id: anh.anhId,
        });
        if (error) throw error;
      }
      await taiLaiDanhMuc();
      setAnh(null);
    } catch (e) {
      setLoi(loiDeHieu(e));
    } finally {
      setDang(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <SectionHeader title="Sản phẩm & vật tư" count={loc.length}>
          <ViewToggle mode={che} onChange={setChe} />
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              xuatExcel("san-pham", [
                { tieu_de: "Mã SP", gia_tri: (r: SanPham) => r.ma_sp },
                { tieu_de: "Tên", gia_tri: (r: SanPham) => r.ten_sp },
                { tieu_de: "Nhóm", gia_tri: (r: SanPham) => tenNhom(r.nhom_hang_id) },
                { tieu_de: "Nhóm con", gia_tri: (r: SanPham) => tenCon(r.nhom_con_id) },
                { tieu_de: "ĐVT", gia_tri: (r: SanPham) => tenDvt(r.dvt_id) },
                { tieu_de: "Quy cách", gia_tri: (r: SanPham) => r.thong_so },
                { tieu_de: "Giá nhập", gia_tri: (r: SanPham) => r.gia_nhap_gan_nhat },
                { tieu_de: "Giá bán", gia_tri: (r: SanPham) => r.gia_ban },
                ...dm.kho.map((k) => ({ tieu_de: `Tồn ${k.ma}`, gia_tri: (r: SanPham) => ton[r.ma_sp]?.[k.ma] ?? 0 })),
              ], loc)
            }
          >
            <FileDown size={14} /> Xuất Excel
          </Button>
          <PhotoReader
            size="sm"
            mucDich="san_pham"
            label="Nhập nhiều SP từ ảnh"
            onKetQua={(kq, anhId) => {
              const ncc = dm.doiTac.find((d) => kq.ncc?.mst && d.mst === kq.ncc.mst)?.id ?? null;
              setAnh({ ds: kq.san_pham.map((s) => ({ ...s, chon: true, nhom_id: nhomTheoTen(s.nhom_goi_y, dm.nhomHang) })), ncc, anhId });
            }}
          />
          <Button size="sm" onClick={() => setForm({})}><Plus size={14} /> Thêm</Button>
        </SectionHeader>
        <div className="grid grid-cols-2 gap-2 border-b border-slate-200 p-3 md:grid-cols-5">
          <Input placeholder="Tìm mã, tên, quy cách..." value={tim} onChange={(e) => setTim(e.target.value)} className="col-span-2" />
          <Select value={nhom} onChange={(e) => { setNhom(e.target.value); setNhomCon(""); }}>
            <option value="">Mọi nhóm</option>
            {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
          </Select>
          <Select value={nhomCon} onChange={(e) => setNhomCon(e.target.value)} disabled={!nhom}>
            <option value="">Mọi nhóm con</option>
            {dm.nhomCon.filter((c) => c.nhom_hang_id === Number(nhom)).map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
          </Select>
          <Select value={tt} onChange={(e) => setTt(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            <option>Đang dùng</option>
            <option>Ngừng</option>
          </Select>
        </div>
        {loc.length === 0 ? (
          <Empty>Chưa có sản phẩm. Bấm “+ Thêm” hoặc chụp ảnh báo giá để nhập nhanh.</Empty>
        ) : che === "bang" ? (
          <Table>
            <thead>
              <tr>
                <Th>Mã SP</Th>
                <Th>Tên sản phẩm</Th>
                <Th>Nhóm</Th>
                <Th>ĐVT</Th>
                <Th className="text-right">Giá nhập</Th>
                <Th className="text-right">Giá bán</Th>
                {dm.kho.map((k) => <Th key={k.ma} className="text-right">Tồn {k.ma}</Th>)}
                <Th></Th>
              </tr>
            </thead>
            <tbody>
              {loc.map((x) => (
                <tr key={x.id} className="hover:bg-slate-50">
                  <Td className="so font-medium text-blue-700">{x.ma_sp}</Td>
                  <Td>
                    <div>{x.ten_sp} {x.nguon === "anh" && <Pill color="orange">ảnh</Pill>}</div>
                    {x.thong_so && <div className="text-xs text-slate-500">{x.thong_so}</div>}
                  </Td>
                  <Td className="text-xs">{tenNhom(x.nhom_hang_id)}{x.nhom_con_id && ` / ${tenCon(x.nhom_con_id)}`}</Td>
                  <Td>{tenDvt(x.dvt_id)}</Td>
                  <Td className="so text-right">{fmtTien(x.gia_nhap_gan_nhat)}</Td>
                  <Td className="so text-right">{fmtTien(x.gia_ban)}</Td>
                  {dm.kho.map((k) => <Td key={k.ma} className="text-right">{fmtSo(ton[x.ma_sp]?.[k.ma] ?? 0)}</Td>)}
                  <Td>
                    <button onClick={() => setForm(x)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa"><Pencil size={16} /></button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-3 md:grid-cols-2 xl:grid-cols-3">
            {loc.map((x) => (
              <button key={x.id} onClick={() => setForm(x)} className="rounded-xl border border-slate-200 p-3 text-left hover:border-blue-300">
                <div className="flex justify-between gap-2">
                  <span className="font-bold text-blue-700">{x.ma_sp}</span>
                  <Pill color="blue">{tenNhom(x.nhom_hang_id)}</Pill>
                </div>
                <div className="mt-1 font-medium">{x.ten_sp}</div>
                {x.thong_so && <div className="text-xs text-slate-500">{x.thong_so}</div>}
                <div className="mt-2 flex justify-between border-t border-slate-100 pt-2 text-xs text-slate-600">
                  <span>{dm.kho.map((k) => `${k.ma}: ${fmtSo(ton[x.ma_sp]?.[k.ma] ?? 0)}`).join(" · ")} {tenDvt(x.dvt_id)}</span>
                  <span>{fmtTien(x.gia_nhap_gan_nhat)} đ</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <SanPhamForm open={!!form} banDau={form} onClose={() => setForm(null)} onSaved={() => setForm(null)} />

      <Modal
        wide
        open={!!anh}
        onClose={() => setAnh(null)}
        title="Sản phẩm đọc được từ ảnh"
        footer={
          <>
            <Button variant="outline" onClick={() => setAnh(null)}>Đóng</Button>
            <Button onClick={luuTuAnh} disabled={dang}>{dang ? "Đang lưu..." : `Lưu ${anh?.ds.filter((x) => x.chon).length ?? 0} sản phẩm`}</Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600">Kiểm tra tên, chọn nhóm hàng, bỏ chọn dòng không cần. Sản phẩm đã có trong danh mục nên bỏ chọn để tránh trùng.</p>
        <div className="space-y-2">
          {anh?.ds.map((s, i) => {
            const daCo = dm.sanPham.find((p) => p.ten_sp.toLowerCase() === s.ten.toLowerCase() || (s.ma_ncc && p.ma_hang_ncc === s.ma_ncc));
            const sua = (patch: Partial<DongAnh>) => setAnh((a) => a && { ...a, ds: a.ds.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={i} className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 p-2">
                <input type="checkbox" className="col-span-1" checked={s.chon} onChange={(e) => sua({ chon: e.target.checked })} />
                <div className="col-span-11 sm:col-span-5">
                  <Input value={s.ten} onChange={(e) => sua({ ten: e.target.value })} />
                  {daCo && <div className="mt-0.5 text-xs text-orange-600">Có thể trùng: {daCo.ma_sp} {daCo.ten_sp}</div>}
                </div>
                <Select className="col-span-5 sm:col-span-2" value={s.nhom_id ?? ""} onChange={(e) => sua({ nhom_id: Number(e.target.value) || undefined })}>
                  <option value="">Nhóm...</option>
                  {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
                </Select>
                <Input className="col-span-3 sm:col-span-2" value={s.dvt ?? ""} placeholder="ĐVT" onChange={(e) => sua({ dvt: e.target.value })} />
                <div className="col-span-4 text-right text-sm sm:col-span-2">{fmtTien(s.don_gia)} đ</div>
              </div>
            );
          })}
        </div>
        <div className="mt-3"><ErrorBox msg={loi} /></div>
      </Modal>
    </div>
  );
}
