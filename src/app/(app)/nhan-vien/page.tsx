"use client";

import { useEffect, useState } from "react";
import { KeyRound, Mail, Pencil, Phone, ShieldCheck, UserPlus, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtNgay, loiDeHieu } from "@/lib/format";
import { useQueryParams } from "@/lib/use-query";
import type { NhanVien } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, Card, cx, ErrorBox, Field, FormSection, Input, Modal, Pill, SectionHeader, Select, Table, Td, Th } from "@/components/ui";

type Form = Partial<NhanVien> & { mat_khau?: string };

async function goiApi(method: "POST" | "PATCH", body: unknown) {
  const res = await fetch("/api/nhan-vien", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.loi ?? "Có lỗi xảy ra");
  return j;
}

export default function NhanVienPage() {
  const { dm, laAdmin, toi, taiLaiDanhMuc } = useApp();
  const q = useQueryParams();
  const [form, setForm] = useState<Form | null>(null);
  const [doiMk, setDoiMk] = useState<NhanVien | null>(null);
  const [mk, setMk] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  useEffect(() => {
    if (q?.get("them")) setForm({ vai_tro: "nhan_vien", phu_trach_don: false });
  }, [q]);

  if (!laAdmin) return <ErrorBox msg="Chỉ admin xem được trang này." />;

  async function luu() {
    if (!form) return;
    setLoi(null);
    setDang(true);
    try {
      if (form.id) {
        const { error } = await supabase()
          .from("nhan_vien")
          .update({ ho_ten: form.ho_ten, sdt: form.sdt || null, vai_tro: form.vai_tro, phu_trach_don: form.phu_trach_don })
          .eq("id", form.id);
        if (error) throw error;
      } else {
        await goiApi("POST", form);
      }
      await taiLaiDanhMuc();
      setForm(null);
    } catch (e) {
      setLoi(loiDeHieu(e));
    } finally {
      setDang(false);
    }
  }

  async function khoa(n: NhanVien) {
    if (!confirm(n.hoat_dong ? `Khóa tài khoản ${n.ho_ten}? Người này sẽ không đăng nhập được nữa (dữ liệu cũ vẫn giữ).` : `Mở lại tài khoản ${n.ho_ten}?`)) return;
    try {
      await goiApi("PATCH", { id: n.id, hoat_dong: !n.hoat_dong });
      await taiLaiDanhMuc();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function luuMk() {
    if (!doiMk) return;
    setLoi(null);
    try {
      await goiApi("PATCH", { id: doiMk.id, mat_khau: mk });
      setDoiMk(null);
    } catch (e) {
      setLoi((e as Error).message);
    }
  }

  return (
    <Card>
      <SectionHeader title="Nhân viên" count={dm.nhanVien.length}>
        <Button size="sm" onClick={() => { setLoi(null); setForm({ vai_tro: "nhan_vien", phu_trach_don: false }); }}>
          <UserPlus size={14} /> Thêm nhân viên
        </Button>
      </SectionHeader>
      <Table>
        <thead>
          <tr>
            <Th>Họ tên</Th>
            <Th>Tài khoản đăng nhập</Th>
            <Th>Điện thoại</Th>
            <Th>Vai trò</Th>
            <Th>Phụ trách đơn</Th>
            <Th>Trạng thái</Th>
            <Th>Ngày tạo</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {dm.nhanVien.map((n) => (
            <tr key={n.id} className={cx("hover:bg-slate-50", !n.hoat_dong && "opacity-60")}>
              <Td className="font-medium">{n.ho_ten}{n.id === toi.id && <span className="text-xs text-slate-400"> (bạn)</span>}</Td>
              <Td>{n.email ?? n.tai_khoan}</Td>
              <Td>{n.sdt}</Td>
              <Td><Pill color={n.vai_tro === "admin" ? "purple" : "gray"}>{n.vai_tro === "admin" ? "Admin" : "Nhân viên"}</Pill></Td>
              <Td>{(n.vai_tro === "admin" || n.phu_trach_don) && <Pill color="blue">Có</Pill>}</Td>
              <Td>
                <button onClick={() => n.id !== toi.id && khoa(n)} disabled={n.id === toi.id}>
                  <Pill color={n.hoat_dong ? "green" : "red"}>{n.hoat_dong ? "Đang hoạt động" : "Đã khóa"}</Pill>
                </button>
              </Td>
              <Td>{fmtNgay(n.created_at)}</Td>
              <Td>
                <div className="flex gap-1">
                  <button onClick={() => { setLoi(null); setForm(n); }} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa"><Pencil size={16} /></button>
                  <button onClick={() => { setLoi(null); setMk(""); setDoiMk(n); }} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Đặt lại mật khẩu"><KeyRound size={16} /></button>
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="px-4 py-3 text-xs text-slate-500">
        Nhân viên chỉ thấy đơn hàng và chi tiêu của chính mình. Admin thấy tất cả. “Phụ trách đơn” được thấy và tiếp nhận đơn của mọi người.
      </p>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        icon={UserPlus}
        title={form?.id ? "Sửa thông tin nhân viên" : "Thêm mới nhân viên"}
        ma={form?.id ? form.tai_khoan : null}
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>Đóng</Button>
            <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu"}</Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Họ tên" icon={UserRound} required>
                <Input value={form.ho_ten ?? ""} onChange={(e) => setForm({ ...form, ho_ten: e.target.value })} placeholder="VD: Nguyễn Văn An" />
              </Field>
              <Field label="Điện thoại" icon={Phone}>
                <Input value={form.sdt ?? ""} onChange={(e) => setForm({ ...form, sdt: e.target.value })} placeholder="VD: 0909 123 456" />
              </Field>
            </div>
            {!form.id && (
              <FormSection tone="blue" title="Tài khoản đăng nhập" icon={KeyRound} note="Gửi cho nhân viên qua Zalo / tin nhắn">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Tài khoản" required hint="Chữ thường, không dấu">
                    <Input value={form.tai_khoan ?? ""} placeholder="VD: an.nguyen" onChange={(e) => setForm({ ...form, tai_khoan: e.target.value })} />
                  </Field>
                  <Field label="Mật khẩu ban đầu" required hint="Ít nhất 6 ký tự">
                    <Input value={form.mat_khau ?? ""} onChange={(e) => setForm({ ...form, mat_khau: e.target.value })} />
                  </Field>
                  <Field label="Email" icon={Mail} className="sm:col-span-2" hint="Không bắt buộc. Có email thì đăng nhập được bằng email.">
                    <Input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="ten@congty.vn" />
                  </Field>
                </div>
              </FormSection>
            )}
            <FormSection tone="yellow" title="Phân quyền" icon={ShieldCheck}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Vai trò" hint="Admin thấy và sửa được toàn bộ dữ liệu">
                  <Select value={form.vai_tro} onChange={(e) => setForm({ ...form, vai_tro: e.target.value as NhanVien["vai_tro"] })} disabled={form.id === toi.id}>
                    <option value="nhan_vien">Nhân viên</option>
                    <option value="admin">Admin</option>
                  </Select>
                </Field>
                <label className="flex items-start gap-2 self-center rounded-lg border border-amber-200 bg-white px-3 py-2.5 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={!!form.phu_trach_don} onChange={(e) => setForm({ ...form, phu_trach_don: e.target.checked })} />
                  <span><b className="text-navy-800">Phụ trách đơn</b><span className="block text-xs text-slate-500">Được tiếp nhận / xử lý đơn hàng của mọi người</span></span>
                </label>
              </div>
            </FormSection>
            <ErrorBox msg={loi} />
          </div>
        )}
      </Modal>

      <Modal
        open={!!doiMk}
        onClose={() => setDoiMk(null)}
        icon={KeyRound}
        title={`Đặt lại mật khẩu: ${doiMk?.ho_ten ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setDoiMk(null)}>Đóng</Button>
            <Button onClick={luuMk}>Lưu mật khẩu</Button>
          </>
        }
      >
        <Field label="Mật khẩu mới" icon={KeyRound} required hint="Ít nhất 6 ký tự">
          <Input value={mk} onChange={(e) => setMk(e.target.value)} />
        </Field>
        <div className="mt-3"><ErrorBox msg={loi} /></div>
      </Modal>
    </Card>
  );
}
