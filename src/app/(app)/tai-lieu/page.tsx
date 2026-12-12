"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { BookOpen, ExternalLink, Factory, Link2, Pencil, Plus, Search, StickyNote, Tag, Trash2, Type } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { boDau, loiDeHieu } from "@/lib/format";
import { useApp } from "@/components/app-context";
import { Button, Card, cx, Empty, ErrorBox, Field, Input, Loading, Modal, Select, Textarea } from "@/components/ui";

type TaiLieu = {
  id: number;
  nhom_hang_id: number | null;
  hang_sx: string | null;
  tieu_de: string;
  link: string;
  ghi_chu: string | null;
  created_at: string;
};
type FormTL = { id?: number; nhom_hang_id: string; hang_sx: string; tieu_de: string; link: string; ghi_chu: string };

/** "www.abb.com/..." → "https://www.abb.com/..." */
const chuanLink = (s: string) => {
  const t = s.trim();
  return !t || /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
};
const tenMien = (s: string) => {
  try {
    return new URL(s).hostname.replace(/^www\./, "");
  } catch {
    return s;
  }
};

export default function TaiLieuPage() {
  const { dm, co } = useApp();
  const duocThem = co("tai_lieu", "them");
  const duocSua = co("tai_lieu", "sua");
  const duocXoa = co("tai_lieu", "xoa");
  const [ds, setDs] = useState<TaiLieu[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [tim, setTim] = useState("");
  const [nhom, setNhom] = useState(""); // "" = tất cả, "0" = chưa phân loại
  const [hang, setHang] = useState("");
  const [form, setForm] = useState<FormTL | null>(null);
  const [loiForm, setLoiForm] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  async function tai() {
    const { data, error } = await supabase().from("tai_lieu_ky_thuat").select("*").order("hang_sx").order("tieu_de");
    if (error) {
      setLoi(
        /tai_lieu_ky_thuat|schema cache|does not exist/i.test(error.message)
          ? "Chưa có bảng tài liệu trên máy chủ: Admin chạy file supabase/nang-cap/22-tai-lieu-ky-thuat.sql trong Supabase → SQL Editor."
          : loiDeHieu(error),
      );
      setDs([]);
      return;
    }
    setLoi(null);
    setDs(data as TaiLieu[]);
  }
  useEffect(() => {
    void tai();
  }, []);

  const tenNhom = useMemo(() => new Map(dm.nhomHang.map((n) => [n.id, n.ten])), [dm.nhomHang]);
  const cacHang = useMemo(
    () => [...new Set((ds ?? []).map((x) => x.hang_sx?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "vi")),
    [ds],
  );

  const timHoan = useDeferredValue(tim);
  const loc = useMemo(() => {
    const s = boDau(timHoan.trim());
    return (ds ?? []).filter(
      (x) =>
        (!nhom || (nhom === "0" ? x.nhom_hang_id == null : x.nhom_hang_id === Number(nhom))) &&
        (!hang || (x.hang_sx ?? "").trim() === hang) &&
        (!s || boDau(`${x.tieu_de} ${x.hang_sx ?? ""} ${x.ghi_chu ?? ""} ${x.link} ${tenNhom.get(x.nhom_hang_id ?? -1) ?? ""}`).includes(s)),
    );
  }, [ds, timHoan, nhom, hang, tenNhom]);

  const dem = useMemo(() => {
    const m = new Map<number, number>();
    let chua = 0;
    for (const x of ds ?? []) {
      if (x.nhom_hang_id == null) chua++;
      else m.set(x.nhom_hang_id, (m.get(x.nhom_hang_id) ?? 0) + 1);
    }
    return { m, chua };
  }, [ds]);

  // Sắp theo lĩnh vực (thứ tự như trang Sản phẩm), rồi hãng, rồi tên tài liệu
  const sapXep = useMemo(() => {
    const thuTu = new Map(dm.nhomHang.map((n, i) => [n.id, i]));
    const vt = (x: TaiLieu) => (x.nhom_hang_id == null ? 9999 : thuTu.get(x.nhom_hang_id) ?? 9998);
    return [...loc].sort(
      (a, b) => vt(a) - vt(b) || (a.hang_sx ?? "").localeCompare(b.hang_sx ?? "", "vi") || a.tieu_de.localeCompare(b.tieu_de, "vi"),
    );
  }, [loc, dm.nhomHang]);

  function moMoi() {
    setLoiForm(null);
    setForm({ nhom_hang_id: nhom && nhom !== "0" ? nhom : "", hang_sx: hang, tieu_de: "", link: "", ghi_chu: "" });
  }
  function moSua(x: TaiLieu) {
    setLoiForm(null);
    setForm({ id: x.id, nhom_hang_id: x.nhom_hang_id ? String(x.nhom_hang_id) : "", hang_sx: x.hang_sx ?? "", tieu_de: x.tieu_de, link: x.link, ghi_chu: x.ghi_chu ?? "" });
  }

  async function luu() {
    if (!form) return;
    const link = chuanLink(form.link);
    if (!form.tieu_de.trim() && !form.hang_sx.trim()) return setLoiForm("Nhập tên tài liệu hoặc hãng sản xuất.");
    if (!/^https?:\/\/\S+\.\S+/i.test(link)) return setLoiForm("Link chưa đúng. Dán đầy đủ địa chỉ, VD: https://new.abb.com/low-voltage");
    const row = {
      nhom_hang_id: form.nhom_hang_id ? Number(form.nhom_hang_id) : null,
      hang_sx: form.hang_sx.trim() || null,
      tieu_de: form.tieu_de.trim() || `Catalogue ${form.hang_sx.trim()}`,
      link,
      ghi_chu: form.ghi_chu.trim() || null,
    };
    setDang(true);
    setLoiForm(null);
    try {
      const { error } = form.id
        ? await supabase().from("tai_lieu_ky_thuat").update(row).eq("id", form.id)
        : await supabase().from("tai_lieu_ky_thuat").insert(row);
      if (error) return setLoiForm(loiDeHieu(error));
      setForm(null);
      await tai();
    } finally {
      setDang(false);
    }
  }

  async function xoa(x: TaiLieu) {
    if (!confirm(`Xóa “${x.tieu_de}”?`)) return;
    const { error } = await supabase().from("tai_lieu_ky_thuat").delete().eq("id", x.id);
    if (error) return setLoi(loiDeHieu(error));
    setDs((d) => d?.filter((y) => y.id !== x.id) ?? d);
  }

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 bg-navy-900 px-4 py-3 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
            <BookOpen size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[15px] font-extrabold uppercase tracking-wide">Tài liệu kỹ thuật &amp; Catalogue</h1>
              <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[11px] font-bold text-blue-200 ring-1 ring-blue-400/40">{ds?.length ?? 0} link</span>
              <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-[11px] font-bold text-green-300 ring-1 ring-green-400/40">{cacHang.length} hãng</span>
            </div>
            <div className="mt-0.5 hidden text-xs text-slate-300 md:block">Link catalogue, datasheet, web nhà sản xuất để tra cứu thiết bị</div>
          </div>
          {duocThem && (
            <button onClick={moMoi} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold hover:bg-green-700">
              <Plus size={14} /> Thêm link
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <div className="relative w-full md:w-auto md:min-w-[220px] md:flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Tìm theo hãng, tên tài liệu, ghi chú..." value={tim} onChange={(e) => setTim(e.target.value)} className="pl-9" />
          </div>
          <Select className="max-md:min-w-0 max-md:flex-1 md:w-56" value={hang} onChange={(e) => setHang(e.target.value)}>
            <option value="">Mọi hãng sản xuất</option>
            {cacHang.map((h) => <option key={h}>{h}</option>)}
          </Select>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 px-3 py-2.5">
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-slate-600"><Tag size={14} /> Lĩnh vực:</span>
          <Chip on={!nhom} onClick={() => setNhom("")} label="Tất cả" n={ds?.length ?? 0} />
          {dm.nhomHang.map((n) => (
            <Chip key={n.id} on={nhom === String(n.id)} onClick={() => setNhom(String(n.id))} label={n.ten} n={dem.m.get(n.id) ?? 0} />
          ))}
          {dem.chua > 0 && <Chip on={nhom === "0"} onClick={() => setNhom("0")} label="Chưa phân loại" n={dem.chua} />}
        </div>

        {loi && <div className="px-3 pt-3"><ErrorBox msg={loi} /></div>}

        {ds == null ? (
          <Loading />
        ) : loc.length === 0 ? (
          <Empty>{ds.length ? "Không có link phù hợp." : duocThem ? "Chưa có tài liệu. Bấm “Thêm link” để thêm catalogue của nhà sản xuất." : "Chưa có tài liệu nào."}</Empty>
        ) : (
          <>
            {/* Máy tính: dạng bảng như trang Sản phẩm */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    <th className="w-12 px-3 py-2.5">STT</th>
                    <th className="px-1.5 py-2.5">Lĩnh vực</th>
                    <th className="px-1.5 py-2.5">Hãng sản xuất</th>
                    <th className="px-1.5 py-2.5">Tên tài liệu</th>
                    <th className="px-1.5 py-2.5">Link</th>
                    <th className="px-1.5 py-2.5">Ghi chú</th>
                    {(duocSua || duocXoa) && <th className="px-1.5 py-2.5 text-center">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sapXep.map((x, i) => (
                    <tr key={x.id} className="hover:bg-blue-50/40">
                      <td className="so px-3 py-2 text-slate-500">{i + 1}</td>
                      <td className="px-1.5 py-2">
                        <span className="inline-flex max-w-[140px] items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                          <Tag size={11} className="shrink-0" />
                          <span className="truncate">{x.nhom_hang_id ? tenNhom.get(x.nhom_hang_id) ?? "Khác" : "Chưa phân loại"}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2 font-bold uppercase text-blue-700">{x.hang_sx || <span className="font-normal text-slate-400">—</span>}</td>
                      <td className="px-1.5 py-2">
                        <a href={x.link} target="_blank" rel="noopener noreferrer" className="line-clamp-2 font-semibold leading-snug text-slate-900 hover:text-blue-700 hover:underline" title={x.tieu_de}>
                          {x.tieu_de}
                        </a>
                      </td>
                      <td className="px-1.5 py-2">
                        <a href={x.link} target="_blank" rel="noopener noreferrer" title={x.link} className="inline-flex max-w-[220px] items-center gap-1 text-blue-700 hover:underline">
                          <ExternalLink size={13} className="shrink-0" />
                          <span className="truncate">{tenMien(x.link)}</span>
                        </a>
                      </td>
                      <td className="px-1.5 py-2 text-slate-600">
                        {x.ghi_chu ? <div className="line-clamp-2 max-w-[280px]" title={x.ghi_chu}>{x.ghi_chu}</div> : <span className="text-slate-400">—</span>}
                      </td>
                      {(duocSua || duocXoa) && (
                        <td className="px-1.5 py-2">
                          <div className="flex items-center justify-center gap-0.5">
                            {duocSua && <button onClick={() => moSua(x)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa"><Pencil size={15} /></button>}
                            {duocXoa && <button onClick={() => xoa(x)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa"><Trash2 size={15} /></button>}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Điện thoại: dạng danh sách gọn */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {sapXep.map((x, i) => (
                <li key={x.id} className="flex items-start gap-2 px-3 py-2.5 text-[13px]">
                  <span className="so w-6 shrink-0 pt-0.5 text-slate-400">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {x.hang_sx && <span className="font-bold uppercase text-blue-700">{x.hang_sx}</span>}
                      <span className="rounded-full bg-slate-50 px-2 py-px text-slate-600 ring-1 ring-slate-200">{x.nhom_hang_id ? tenNhom.get(x.nhom_hang_id) ?? "Khác" : "Chưa phân loại"}</span>
                    </div>
                    <a href={x.link} target="_blank" rel="noopener noreferrer" className="block font-semibold leading-snug text-slate-900 hover:underline">{x.tieu_de}</a>
                    {x.ghi_chu && <div className="line-clamp-2 text-xs text-slate-500">{x.ghi_chu}</div>}
                    <a href={x.link} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-blue-600">
                      <ExternalLink size={12} className="shrink-0" /><span className="truncate">{tenMien(x.link)}</span>
                    </a>
                  </div>
                  {duocSua && <button onClick={() => moSua(x)} className="rounded p-1.5 text-slate-400" title="Sửa"><Pencil size={15} /></button>}
                  {duocXoa && <button onClick={() => xoa(x)} className="rounded p-1.5 text-slate-400" title="Xóa"><Trash2 size={15} /></button>}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? "Sửa tài liệu" : "Thêm tài liệu / catalogue"}
        icon={BookOpen}
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>Hủy</Button>
            <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu"}</Button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Lĩnh vực" icon={Tag}>
              <Select value={form.nhom_hang_id} onChange={(e) => setForm({ ...form, nhom_hang_id: e.target.value })}>
                <option value="">Chưa phân loại</option>
                {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
              </Select>
            </Field>
            <Field label="Hãng / nhà sản xuất" icon={Factory}>
              <Input list="ds-hang-sx" placeholder="VD: ABB, Schneider, Tyco..." value={form.hang_sx} onChange={(e) => setForm({ ...form, hang_sx: e.target.value })} />
              <datalist id="ds-hang-sx">{cacHang.map((h) => <option key={h} value={h} />)}</datalist>
            </Field>
            <Field label="Tên tài liệu" icon={Type} className="sm:col-span-2" hint="Bỏ trống thì lấy “Catalogue + tên hãng”">
              <Input placeholder="VD: Catalogue MCB, MCCB 2025" value={form.tieu_de} onChange={(e) => setForm({ ...form, tieu_de: e.target.value })} />
            </Field>
            <Field label="Link" icon={Link2} required className="sm:col-span-2">
              <Input placeholder="https://..." value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />
            </Field>
            <Field label="Ghi chú" icon={StickyNote} className="sm:col-span-2">
              <Textarea placeholder="VD: tra mã theo series, bản năm 2025..." value={form.ghi_chu} onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })} />
            </Field>
            {loiForm && <div className="sm:col-span-2"><ErrorBox msg={loiForm} /></div>}
          </div>
        )}
      </Modal>
    </div>
  );
}

function Chip({ on, onClick, label, n }: { on: boolean; onClick: () => void; label: string; n?: number }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition",
        on ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
      )}
    >
      {label}
      {n != null && <span className={cx("rounded-full px-1.5 text-[10px] font-bold", on ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600")}>{n}</span>}
    </button>
  );
}
