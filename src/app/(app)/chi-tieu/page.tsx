"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Camera, ChevronDown, ChevronRight, CircleDollarSign, ClipboardList, FileDown, FileText, HardHat, ImagePlus, Pencil, Plus, Sparkles, Tag, Trash2, Wallet, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtNgay, fmtTien, homNay, loiDeHieu } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { tenFileAnh, thuNhoAnh } from "@/lib/image";
import { useQueryParams } from "@/lib/use-query";
import type { ChiTieuView } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { PhotoReader } from "@/components/photo-reader";
import { NutSnapCut } from "@/components/snap-cut";
import { Button, Card, cx, Empty, ErrorBox, Field, FormSection, Input, Loading, Modal, SectionHeader, Select, Table, Td, Th, Textarea } from "@/components/ui";

type Form = {
  id?: number;
  ngay: string;
  du_an_id: string;
  hang_muc_id: string;
  so_tien: string;
  noi_dung: string;
  ghi_chu: string;
  anh_bill: string[];
  nguoi_nhap_id?: string;
};

type Chon = { nam?: number; thang?: number; nv?: string };

export default function ChiTieuPage() {
  const { dm, toi, co } = useApp();
  const duocThem = co("chi_tieu", "them");
  // xem chi tiêu của mọi người → hiện cột / cây theo nhân viên
  const laAdmin = co("chi_tieu", "xem") || co("chi_tieu", "sua");
  const cuaMinh = (id?: string) => !id || (id === toi.id && duocThem);
  const q = useQueryParams();
  const namNay = new Date().getFullYear();
  const [nam, setNam] = useState(namNay);
  const [duAn, setDuAn] = useState("");
  const [rows, setRows] = useState<ChiTieuView[] | null>(null);
  const [chon, setChon] = useState<Chon>({});
  const [mo, setMo] = useState<Record<string, boolean>>({ [String(namNay)]: true });
  const [anhUrl, setAnhUrl] = useState<Record<string, string>>({});
  const [form, setForm] = useState<Form | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const [xemAnh, setXemAnh] = useState<string | null>(null);

  const formMoi = useCallback(
    (): Form => ({
      ngay: homNay(),
      du_an_id: duAn || String(dm.duAn.find((d) => d.trang_thai === "Đang thi công")?.id ?? ""),
      hang_muc_id: String(dm.hangMucChiTieu[0]?.id ?? ""),
      so_tien: "",
      noi_dung: "",
      ghi_chu: "",
      anh_bill: [],
    }),
    [duAn, dm.duAn, dm.hangMucChiTieu],
  );

  useEffect(() => {
    if (!q) return;
    if (q.get("du_an")) setDuAn(q.get("du_an")!);
    if (q.get("them") && duocThem && dm.hangMucChiTieu.length) setForm(formMoi());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, dm.hangMucChiTieu.length]);

  const tai = useCallback(async () => {
    let r = supabase().from("v_chi_tieu").select("*").gte("ngay", `${nam}-01-01`).lte("ngay", `${nam}-12-31`).order("ngay", { ascending: false });
    if (duAn) r = r.eq("du_an_id", duAn);
    const { data } = await r;
    const ds = (data ?? []) as ChiTieuView[];
    setRows(ds);
    const paths = ds.flatMap((x) => x.anh_bill).filter((p) => !anhUrl[p]);
    if (paths.length) {
      const { data: s } = await supabase().storage.from("chi-tieu").createSignedUrls(paths.map((p) => p.replace(/^chi-tieu\//, "")), 3600);
      const m: Record<string, string> = {};
      s?.forEach((x, i) => x.signedUrl && (m[paths[i]] = x.signedUrl));
      setAnhUrl((a) => ({ ...a, ...m }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nam, duAn]);

  useEffect(() => {
    tai();
  }, [tai]);

  // Cây Năm > Tháng > Nhân viên
  const cay = useMemo(() => {
    const thang = new Map<number, { tong: number; nv: Map<string, { ten: string; tong: number }> }>();
    for (const r of rows ?? []) {
      const t = thang.get(r.thang) ?? { tong: 0, nv: new Map() };
      t.tong += Number(r.so_tien);
      const n = t.nv.get(r.nguoi_nhap_id) ?? { ten: r.nguoi_nhap, tong: 0 };
      n.tong += Number(r.so_tien);
      t.nv.set(r.nguoi_nhap_id, n);
      thang.set(r.thang, t);
    }
    return [...thang.entries()].sort((a, b) => b[0] - a[0]);
  }, [rows]);

  const loc = useMemo(
    () => (rows ?? []).filter((r) => (!chon.thang || r.thang === chon.thang) && (!chon.nv || r.nguoi_nhap_id === chon.nv)),
    [rows, chon],
  );
  const theoHangMuc = useMemo(() => {
    const m = new Map<string, ChiTieuView[]>();
    for (const r of loc) m.set(r.hang_muc, [...(m.get(r.hang_muc) ?? []), r]);
    return [...m.entries()];
  }, [loc]);
  const tongNam = (rows ?? []).reduce((s, r) => s + Number(r.so_tien), 0);
  const tongLoc = loc.reduce((s, r) => s + Number(r.so_tien), 0);

  async function themAnh(files: FileList | File[]) {
    if (!form) return;
    setDang(true);
    setLoi(null);
    try {
      const moi: string[] = [];
      for (const f of Array.from(files)) {
        const blob = await thuNhoAnh(f, 1600, 0.8);
        const path = `${toi.id}/${tenFileAnh()}`;
        const { error } = await supabase().storage.from("chi-tieu").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw error;
        const s = await supabase().storage.from("chi-tieu").createSignedUrl(path, 3600);
        if (s.data) setAnhUrl((a) => ({ ...a, [path]: s.data.signedUrl }));
        moi.push(path);
      }
      setForm((x) => x && { ...x, anh_bill: [...x.anh_bill, ...moi] });
    } catch (e) {
      setLoi(loiDeHieu(e));
    } finally {
      setDang(false);
    }
  }

  async function luu() {
    if (!form) return;
    if (!form.du_an_id) return setLoi("Chọn dự án");
    if (!(Number(form.so_tien) > 0)) return setLoi("Nhập số tiền");
    setDang(true);
    const row = {
      ngay: form.ngay,
      du_an_id: Number(form.du_an_id),
      hang_muc_id: Number(form.hang_muc_id),
      so_tien: Number(form.so_tien),
      noi_dung: form.noi_dung || null,
      ghi_chu: form.ghi_chu || null,
      anh_bill: form.anh_bill,
    };
    const db = supabase();
    const { error } = form.id ? await db.from("chi_tieu").update(row).eq("id", form.id) : await db.from("chi_tieu").insert(row);
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    setForm(null);
    tai();
  }

  async function xoa() {
    if (!form?.id || !confirm("Xóa phiếu chi này?")) return;
    const { error } = await supabase().from("chi_tieu").delete().eq("id", form.id);
    if (error) return setLoi(loiDeHieu(error));
    if (form.anh_bill.length) await supabase().storage.from("chi-tieu").remove(form.anh_bill);
    setForm(null);
    tai();
  }

  const nutCay = (key: string, label: string, tong: number, sel: boolean, onClick: () => void, cap: number, coCon: boolean) => (
    <button
      onClick={onClick}
      className={cx("flex w-full items-center gap-1 rounded-md py-1.5 pr-2 text-left text-sm", sel ? "bg-blue-600 text-white" : "hover:bg-slate-100")}
      style={{ paddingLeft: 6 + cap * 14 }}
    >
      {coCon ? (
        <span onClick={(e) => { e.stopPropagation(); setMo((m) => ({ ...m, [key]: !m[key] })); }}>
          {mo[key] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
      ) : (
        <span className="w-3.5" />
      )}
      <span className="flex-1 truncate">{label}</span>
      <span className={cx("text-xs font-semibold", sel ? "text-white" : "text-slate-500")}>{fmtTien(tong)}</span>
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={nam} onChange={(e) => { setNam(Number(e.target.value)); setChon({}); }} className="w-28">
          {Array.from({ length: 6 }, (_, i) => namNay - i).map((y) => <option key={y}>{y}</option>)}
        </Select>
        <Select value={duAn} onChange={(e) => setDuAn(e.target.value)} className="w-72 max-w-full">
          <option value="">Mọi dự án</option>
          {dm.duAn.map((d) => <option key={d.id} value={d.id}>{d.ma_du_an} – {d.ten_du_an}</option>)}
        </Select>
        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            onClick={() =>
              xuatExcel(`chi-tieu-${nam}`, [
                { tieu_de: "Số phiếu", gia_tri: (r: ChiTieuView) => r.so_phieu },
                { tieu_de: "Ngày", gia_tri: (r: ChiTieuView) => fmtNgay(r.ngay) },
                { tieu_de: "Nhân viên", gia_tri: (r: ChiTieuView) => r.nguoi_nhap },
                { tieu_de: "Dự án", gia_tri: (r: ChiTieuView) => `${r.ma_du_an} ${r.ten_du_an}` },
                { tieu_de: "Khách hàng", gia_tri: (r: ChiTieuView) => r.khach_hang },
                { tieu_de: "Hạng mục", gia_tri: (r: ChiTieuView) => r.hang_muc },
                { tieu_de: "Nội dung", gia_tri: (r: ChiTieuView) => r.noi_dung },
                { tieu_de: "Số tiền", gia_tri: (r: ChiTieuView) => r.so_tien },
                { tieu_de: "Số ảnh bill", gia_tri: (r: ChiTieuView) => r.anh_bill.length },
              ], loc)
            }
          >
            <FileDown size={16} /> Xuất Excel
          </Button>
          {duocThem && <Button variant="green" onClick={() => { setLoi(null); setForm(formMoi()); }}><Camera size={16} /> + Chi tiêu</Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="h-fit p-2">
          <div className="px-2 pb-2 pt-1 text-xs font-bold uppercase tracking-wide text-slate-500">
            {laAdmin ? "Năm > Tháng > Nhân viên" : "Năm > Tháng"}
          </div>
          {nutCay(String(nam), `Năm ${nam}`, tongNam, !chon.thang, () => setChon({}), 0, cay.length > 0)}
          {mo[String(nam)] &&
            cay.map(([th, t]) => (
              <div key={th}>
                {nutCay(`${nam}-${th}`, `Tháng ${th}`, t.tong, chon.thang === th && !chon.nv, () => setChon({ thang: th }), 1, laAdmin)}
                {laAdmin &&
                  mo[`${nam}-${th}`] &&
                  [...t.nv.entries()].map(([id, n]) =>
                    nutCay(`${nam}-${th}-${id}`, n.ten, n.tong, chon.thang === th && chon.nv === id, () => setChon({ thang: th, nv: id }), 2, false),
                  )}
              </div>
            ))}
        </Card>

        <Card>
          <SectionHeader title={`Chi tiêu ${chon.thang ? `tháng ${chon.thang}/` : "năm "}${nam}`} count={loc.length}>
            <span className="text-sm">Tổng: <b>{fmtTien(tongLoc)} đ</b></span>
          </SectionHeader>
          {!rows ? (
            <Loading />
          ) : loc.length === 0 ? (
            <Empty>Chưa có phiếu chi. Bấm “+ Chi tiêu” để chụp bill và nhập.</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Ngày</Th>
                  <Th>Bill</Th>
                  <Th>Nội dung</Th>
                  <Th>Dự án</Th>
                  {laAdmin && <Th>Nhân viên</Th>}
                  <Th className="text-right">Số tiền</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {theoHangMuc.map(([hm, ds]) => (
                  <HangMucGroup key={hm} hm={hm} ds={ds} laAdmin={laAdmin}>
                    {ds.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <Td className="so whitespace-nowrap text-slate-600">{fmtNgay(r.ngay)}</Td>
                        <Td>
                          <div className="flex gap-1">
                            {r.anh_bill.slice(0, 3).map((p) =>
                              anhUrl[p] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={p} src={anhUrl[p]} alt="bill" onClick={() => setXemAnh(anhUrl[p])} className="h-10 w-10 cursor-zoom-in rounded object-cover ring-1 ring-slate-200" />
                              ) : (
                                <div key={p} className="h-10 w-10 rounded bg-slate-100" />
                              ),
                            )}
                          </div>
                        </Td>
                        <Td className="max-w-[260px]">{r.noi_dung}</Td>
                        <Td className="text-xs">{r.ma_du_an} – {r.ten_du_an}</Td>
                        {laAdmin && <Td>{r.nguoi_nhap}</Td>}
                        <Td className="so text-right font-semibold">{fmtTien(r.so_tien)}</Td>
                        <Td>
                          {(cuaMinh(r.nguoi_nhap_id) || co("chi_tieu", "sua") || co("chi_tieu", "xoa")) && (
                            <button
                              onClick={() => {
                                setLoi(null);
                                setForm({
                                  id: r.id,
                                  ngay: r.ngay,
                                  du_an_id: String(r.du_an_id),
                                  hang_muc_id: String(r.hang_muc_id),
                                  so_tien: String(r.so_tien),
                                  noi_dung: r.noi_dung ?? "",
                                  ghi_chu: r.ghi_chu ?? "",
                                  anh_bill: r.anh_bill,
                                  nguoi_nhap_id: r.nguoi_nhap_id,
                                });
                              }}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                              title="Sửa"
                            >
                              <Pencil size={16} />
                            </button>
                          )}
                        </Td>
                      </tr>
                    ))}
                  </HangMucGroup>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        icon={Wallet}
        title={form?.id ? "Sửa phiếu chi" : "Thêm mới chi tiêu tại site"}
        footer={
          <>
            {form?.id && (cuaMinh(form.nguoi_nhap_id) || co("chi_tieu", "xoa")) && <Button variant="danger" className="mr-auto" onClick={xoa}><Trash2 size={16} /></Button>}
            <Button variant="outline" onClick={() => setForm(null)}>Đóng</Button>
            {(cuaMinh(form?.nguoi_nhap_id) || co("chi_tieu", "sua")) && <Button variant="green" onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu"}</Button>}
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            {!form.id && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/60 px-3 py-2.5 text-xs text-orange-800">
                <Sparkles size={15} className="shrink-0 text-orange-500" />
                <PhotoReader
                  size="sm"
                  mucDich="chi_tieu"
                  label="AI đọc bill"
                  onKetQua={(kq) =>
                    setForm((x) =>
                      x && {
                        ...x,
                        so_tien: kq.tong_tien != null ? String(kq.tong_tien) : x.so_tien,
                        ngay: kq.ngay && /^\d{4}-\d{2}-\d{2}$/.test(kq.ngay) ? kq.ngay : x.ngay,
                        noi_dung: kq.noi_dung ?? x.noi_dung,
                      },
                    )
                  }
                />
                <span>Chụp bill để AI điền số tiền, ngày, nội dung. (Ảnh bill vẫn thêm ở khung bên dưới.)</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Dự án / công trình" icon={HardHat} required>
                <Select value={form.du_an_id} onChange={(e) => setForm({ ...form, du_an_id: e.target.value })}>
                  <option value="">Chọn dự án...</option>
                  {dm.duAn.map((d) => <option key={d.id} value={d.id}>{d.ma_du_an} – {d.ten_du_an}</option>)}
                </Select>
              </Field>
              <Field label="Hạng mục chi" icon={Tag} required>
                <Select value={form.hang_muc_id} onChange={(e) => setForm({ ...form, hang_muc_id: e.target.value })}>
                  {dm.hangMucChiTieu.filter((h) => h.hoat_dong || String(h.id) === form.hang_muc_id).map((h) => <option key={h.id} value={h.id}>{h.ten}</option>)}
                </Select>
              </Field>
            </div>
            <FormSection tone="green" title="Số tiền & ngày chi" icon={CircleDollarSign}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Số tiền" required hint={form.so_tien ? `${fmtTien(Number(form.so_tien))} đ` : "Tổng tiền trên bill"}>
                  <div className="relative">
                    <Input type="number" inputMode="numeric" min={0} value={form.so_tien} onChange={(e) => setForm({ ...form, so_tien: e.target.value })} placeholder="VD: 250000" className="pr-12" />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">VNĐ</span>
                  </div>
                </Field>
                <Field label="Ngày chi" icon={CalendarDays} required>
                  <Input type="date" value={form.ngay} onChange={(e) => setForm({ ...form, ngay: e.target.value })} />
                </Field>
              </div>
            </FormSection>
            <Field label="Chi cho việc gì" icon={ClipboardList}>
              <Input value={form.noi_dung} onChange={(e) => setForm({ ...form, noi_dung: e.target.value })} placeholder="VD: Mua thêm 20m ống PPR" />
            </Field>
            <FormSection tone="gray" title="Ảnh bill / hóa đơn" icon={ImagePlus} note="Chụp hoặc chọn nhiều ảnh">
              <div className="flex flex-wrap gap-2">
                {form.anh_bill.map((p) => (
                  <div key={p} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {anhUrl[p] ? <img src={anhUrl[p]} alt="bill" className="h-20 w-20 rounded-lg object-cover ring-1 ring-slate-200" /> : <div className="h-20 w-20 rounded-lg bg-slate-100" />}
                    <button onClick={() => setForm({ ...form, anh_bill: form.anh_bill.filter((x) => x !== p) })} className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-0.5 text-white">
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-white text-xs text-slate-500 hover:border-blue-400">
                  <ImagePlus size={20} />
                  Chụp / chọn
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && themAnh(e.target.files)} />
                </label>
                <div className="flex items-center">
                  <NutSnapCut onAnh={(b) => themAnh([new File([b], "snap.jpg", { type: "image/jpeg" })])} />
                </div>
              </div>
            </FormSection>
            <Field label="Ghi chú" icon={FileText}>
              <Textarea value={form.ghi_chu} onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })} />
            </Field>
            <ErrorBox msg={loi} />
          </div>
        )}
      </Modal>

      {xemAnh && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setXemAnh(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={xemAnh} alt="bill" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
      {duocThem && <button
        onClick={() => { setLoi(null); setForm(formMoi()); }}
        className="fixed bottom-5 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white shadow-lg lg:hidden"
        aria-label="Thêm chi tiêu"
      >
        <Plus size={26} />
      </button>}
    </div>
  );
}

function HangMucGroup({ hm, ds, laAdmin, children }: { hm: string; ds: ChiTieuView[]; laAdmin: boolean; children: React.ReactNode }) {
  const tong = ds.reduce((s, r) => s + Number(r.so_tien), 0);
  return (
    <>
      <tr className="bg-blue-50">
        <td colSpan={laAdmin ? 5 : 4} className="px-3 py-1.5 text-sm font-bold text-blue-900">
          {hm} <span className="font-normal text-blue-700">({ds.length})</span>
        </td>
        <td className="px-3 py-1.5 text-right text-sm font-bold text-blue-900">{fmtTien(tong)}</td>
        <td />
      </tr>
      {children}
    </>
  );
}
