"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Activity, Building2, CalendarDays, ExternalLink, FileText, HardHat, Map as MapIcon, MapPin, Pencil, Plus, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtNgay, fmtTien, loiDeHieu, boDau } from "@/lib/format";
import type { DuAn } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Combobox, optDoiTac } from "@/components/combobox";
import { Button, Card, Empty, ErrorBox, Field, FormSection, Input, Modal, Pill, SectionHeader, Select, Table, Td, Th, Textarea, type PillColor } from "@/components/ui";

const TT: DuAn["trang_thai"][] = ["Chuẩn bị", "Đang thi công", "Tạm dừng", "Hoàn thành"];
const mauTT: Record<string, PillColor> = { "Chuẩn bị": "gray", "Đang thi công": "blue", "Tạm dừng": "orange", "Hoàn thành": "green" };

export default function DuAnPage() {
  const { dm, co, ghiDong } = useApp();
  const xemHetTien = co("don_hang", "xem") && co("chi_tieu", "xem");
  const [tim, setTim] = useState("");
  const [tt, setTt] = useState("");
  const [form, setForm] = useState<Partial<DuAn> | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [chiTieu, setChiTieu] = useState<Record<number, number>>({});
  const [muaHang, setMuaHang] = useState<Record<number, number>>({});

  useEffect(() => {
    const db = supabase();
    db.from("chi_tieu").select("du_an_id,so_tien").then(({ data }) => {
      const m: Record<number, number> = {};
      for (const r of data ?? []) m[r.du_an_id] = (m[r.du_an_id] ?? 0) + Number(r.so_tien);
      setChiTieu(m);
    });
    db.from("v_don_hang").select("du_an_id,tong_thanh_toan").eq("hang_muc", "Mua hàng").neq("trang_thai", "Đã hủy").not("du_an_id", "is", null).then(({ data }) => {
      const m: Record<number, number> = {};
      for (const r of data ?? []) m[r.du_an_id] = (m[r.du_an_id] ?? 0) + Number(r.tong_thanh_toan);
      setMuaHang(m);
    });
  }, []);

  const loc = useMemo(() => {
    const s = boDau(tim.trim());
    return dm.duAn.filter((x) => (!tt || x.trang_thai === tt) && (!s || boDau(`${x.ma_du_an} ${x.ten_du_an} ${x.dia_chi_site ?? ""} ${tenKh(x.khach_hang_id)}`).includes(s)));
    function tenKh(id: number) {
      return dm.doiTac.find((d) => d.id === id)?.ten ?? "";
    }
  }, [dm.duAn, dm.doiTac, tim, tt]);

  const khachHang = dm.doiTac.filter((d) => d.loai !== "Nhà cung cấp").map((d) => optDoiTac(d));

  async function luu() {
    if (!form) return;
    if (!form.ten_du_an?.trim() || !form.khach_hang_id) return setLoi("Nhập tên dự án và chọn khách hàng");
    if (form.link_ban_do?.trim() && !/^https?:\/\//i.test(form.link_ban_do.trim())) return setLoi("Link Google Maps phải bắt đầu bằng http:// hoặc https://");
    const row = {
      ten_du_an: form.ten_du_an.trim(),
      khach_hang_id: form.khach_hang_id,
      dia_chi_site: form.dia_chi_site?.trim() || null,
      link_ban_do: form.link_ban_do?.trim() || null,
      chi_huy_truong: form.chi_huy_truong?.trim() || null,
      ngay_bat_dau: form.ngay_bat_dau || null,
      ngay_ket_thuc: form.ngay_ket_thuc || null,
      trang_thai: form.trang_thai ?? "Đang thi công",
      ghi_chu: form.ghi_chu || null,
    };
    const db = supabase();
    const { data, error } = form.id
      ? await db.from("du_an").update(row).eq("id", form.id).select().single()
      : await db.from("du_an").insert(row).select().single();
    if (error) return setLoi(loiDeHieu(error));
    ghiDong("duAn", data as DuAn); // hiện ngay, tải lại riêng bảng dự án ở nền
    setForm(null);
  }

  async function xoa() {
    if (!form?.id || !confirm(`Xóa dự án ${form.ten_du_an}?`)) return;
    const { error } = await supabase().from("du_an").delete().eq("id", form.id);
    if (error) return setLoi(loiDeHieu(error));
    ghiDong("duAn", { xoa: form.id });
    setForm(null);
  }

  return (
    <Card>
      <SectionHeader title="Dự án / công trình" count={loc.length}>
        {co("du_an", "them") && <Button size="sm" onClick={() => { setLoi(null); setForm({ trang_thai: "Đang thi công" }); }}><Plus size={14} /> Thêm dự án</Button>}
      </SectionHeader>
      <div className="grid grid-cols-1 gap-2 border-b border-slate-200 p-3 sm:grid-cols-3">
        <Input placeholder="Tìm mã, tên dự án, địa chỉ, khách hàng..." value={tim} onChange={(e) => setTim(e.target.value)} className="sm:col-span-2" />
        <Select value={tt} onChange={(e) => setTt(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          {TT.map((t) => <option key={t}>{t}</option>)}
        </Select>
      </div>
      {loc.length === 0 ? (
        <Empty>{co("du_an", "them") ? "Chưa có dự án. Thêm khách hàng trước, rồi bấm “Thêm dự án”." : "Chưa có dự án. Admin sẽ thêm dự án."}</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Mã</Th>
              <Th>Tên dự án</Th>
              <Th>Khách hàng</Th>
              <Th>Địa chỉ dự án</Th>
              <Th>Bản đồ</Th>
              <Th>Thời gian</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Mua hàng</Th>
              <Th className="text-right">Chi tiêu site</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {loc.map((x) => (
              <tr key={x.id} className="hover:bg-slate-50">
                <Td className="so font-medium text-blue-700">{x.ma_du_an}</Td>
                <Td>{x.ten_du_an}</Td>
                <Td>{dm.doiTac.find((d) => d.id === x.khach_hang_id)?.ten}</Td>
                <Td className="max-w-64 text-xs text-slate-600">{x.dia_chi_site}</Td>
                <Td>
                  {x.link_ban_do && (
                    <a href={x.link_ban_do} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-blue-600 hover:underline" title={x.link_ban_do}>
                      <MapIcon size={14} /> Google Maps
                    </a>
                  )}
                </Td>
                <Td className="text-xs">{fmtNgay(x.ngay_bat_dau)}{x.ngay_ket_thuc && ` → ${fmtNgay(x.ngay_ket_thuc)}`}</Td>
                <Td><Pill color={mauTT[x.trang_thai]}>{x.trang_thai}</Pill></Td>
                <Td className="so text-right">
                  <Link href={`/bao-cao?du_an=${x.id}`} className="hover:underline">{fmtTien(muaHang[x.id] ?? 0)}</Link>
                </Td>
                <Td className="so text-right">
                  <Link href={`/chi-tieu?du_an=${x.id}`} className="hover:underline">{fmtTien(chiTieu[x.id] ?? 0)}</Link>
                </Td>
                <Td>
                  {co("du_an", "sua") && (
                    <button onClick={() => { setLoi(null); setForm(x); }} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa"><Pencil size={16} /></button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {!xemHetTien && <p className="px-4 py-2 text-xs text-slate-400">Số tiền chỉ gồm phần bạn được xem (đơn / chi tiêu do bạn lập, hoặc theo quyền được cấp).</p>}

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        icon={HardHat}
        title={form?.id ? "Sửa dự án / công trình" : "Thêm mới dự án / công trình"}
        ma={form?.id ? form.ma_du_an : "Mã tự sinh"}
        footer={
          <>
            {form?.id && co("du_an", "xoa") && <Button variant="danger" className="mr-auto" onClick={xoa}>Xóa</Button>}
            <Button variant="outline" onClick={() => setForm(null)}>Đóng</Button>
            <Button onClick={luu}>Lưu dự án</Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Tên dự án / công trình" icon={HardHat} required className="sm:col-span-2">
                <Input value={form.ten_du_an ?? ""} onChange={(e) => setForm({ ...form, ten_du_an: e.target.value })} placeholder="VD: Cải tạo nhà xưởng Coherent DS3-4" />
              </Field>
              <Field label="Trạng thái" icon={Activity}>
                <Select value={form.trang_thai} onChange={(e) => setForm({ ...form, trang_thai: e.target.value as DuAn["trang_thai"] })}>
                  {TT.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
              <Field label="Khách hàng / chủ đầu tư" icon={Building2} required className="sm:col-span-3" hint="Chọn từ danh sách NCC / Khách hàng">
                <Combobox options={khachHang} value={form.khach_hang_id} onChange={(v) => setForm({ ...form, khach_hang_id: v ? Number(v) : undefined })} placeholder="Gõ hoặc chọn khách hàng..." />
              </Field>
            </div>
            <FormSection tone="yellow" title="Công trường" icon={MapPin}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Địa chỉ dự án / công trình" icon={MapPin} className="sm:col-span-2" hint="In lên đơn hàng khi giao tới dự án">
                  <Input value={form.dia_chi_site ?? ""} onChange={(e) => setForm({ ...form, dia_chi_site: e.target.value })} placeholder="VD: KCN VSIP 3, Tân Uyên, Bình Dương" />
                </Field>
                <Field label="Link Google Maps" icon={MapIcon} className="sm:col-span-2" hint="Mở Google Maps → Chia sẻ → Sao chép đường liên kết, rồi dán vào đây. Đơn hàng in sẽ có mã QR để tài xế quét.">
                  <div className="flex gap-2">
                    <Input value={form.link_ban_do ?? ""} onChange={(e) => setForm({ ...form, link_ban_do: e.target.value })} placeholder="https://maps.app.goo.gl/..." />
                    {form.link_ban_do?.trim() && /^https?:\/\//i.test(form.link_ban_do.trim()) && (
                      <a href={form.link_ban_do.trim()} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-600 hover:bg-slate-50" title="Mở thử link">
                        <ExternalLink size={14} /> Mở
                      </a>
                    )}
                  </div>
                </Field>
                <Field label="Chỉ huy trưởng (CHT)" icon={UserRound} className="sm:col-span-2">
                  <Input value={form.chi_huy_truong ?? ""} onChange={(e) => setForm({ ...form, chi_huy_truong: e.target.value })} placeholder="Họ tên CHT phụ trách công trường" />
                </Field>
              </div>
            </FormSection>
            <FormSection tone="blue" title="Tiến độ" icon={CalendarDays}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Ngày bắt đầu">
                  <Input type="date" value={form.ngay_bat_dau ?? ""} onChange={(e) => setForm({ ...form, ngay_bat_dau: e.target.value })} />
                </Field>
                <Field label="Ngày kết thúc" hint="Dự kiến bàn giao">
                  <Input type="date" value={form.ngay_ket_thuc ?? ""} onChange={(e) => setForm({ ...form, ngay_ket_thuc: e.target.value })} />
                </Field>
              </div>
            </FormSection>
            <Field label="Ghi chú" icon={FileText}>
              <Textarea value={form.ghi_chu ?? ""} onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })} placeholder="Giá trị hợp đồng, phạm vi M&E..." />
            </Field>
            <ErrorBox msg={loi} />
          </div>
        )}
      </Modal>
    </Card>
  );
}
