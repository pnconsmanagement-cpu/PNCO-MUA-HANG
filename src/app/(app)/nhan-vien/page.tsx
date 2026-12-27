"use client";

import { useEffect, useState } from "react";
import { KeyRound, Mail, Pencil, Phone, ShieldCheck, UserPlus, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtNgay, loiDeHieu } from "@/lib/format";
import { useQueryParams } from "@/lib/use-query";
import type { NhanVien } from "@/lib/types";
import { CAC_TRANG, HANH_DONG, MAU_QUYEN, boSungGiaSp, quyenCu, type HanhDong, type Quyen, type TrangQuyen } from "@/lib/quyen";
import { useApp } from "@/components/app-context";
import { Button, Card, cx, ErrorBox, Field, FormSection, Input, Modal, Pill, SectionHeader, Select, Table, Td, Th } from "@/components/ui";

type Form = Partial<NhanVien> & { mat_khau?: string };

const MAC_DINH = MAU_QUYEN[0].quyen;

/** tên mẫu nếu bảng tick trùng một mẫu, không thì "Tùy chỉnh" */
function tenMau(q: Quyen) {
  const chuan = (x: Quyen) => JSON.stringify(CAC_TRANG.map((t) => t.co.map((h) => !!x[t.ma]?.[h])));
  return MAU_QUYEN.find((m) => chuan(m.quyen) === chuan(q))?.ten ?? "Tùy chỉnh";
}
const quyenCua = (n: Partial<NhanVien>) => boSungGiaSp(n.quyen ?? quyenCu(!!n.phu_trach_don));

function BangQuyen({ quyen, onChange }: { quyen: Quyen; onChange: (q: Quyen) => void }) {
  function doi(trang: TrangQuyen, hd: HanhDong, bat: boolean) {
    const dong = { ...(quyen[trang] ?? {}), [hd]: bat };
    // xem mọi người là điều kiện để sửa / xóa của mọi người
    if (bat && (hd === "sua" || hd === "xoa")) dong.xem = true;
    if (!bat && hd === "xem") {
      dong.sua = false;
      dong.xoa = false;
    }
    onChange({ ...quyen, [trang]: dong });
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-600">Tick nhanh theo mẫu:</span>
        {MAU_QUYEN.map((m) => (
          <button
            key={m.ten}
            type="button"
            title={m.moTa}
            onClick={() => onChange(structuredClone(m.quyen))}
            className={cx(
              "rounded-full border px-3 py-1 text-xs font-semibold",
              tenMau(quyen) === m.ten ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            {m.ten}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-amber-50 text-[12px] uppercase tracking-wide text-navy-800">
            <tr>
              <th className="px-3 py-2 text-left">Trang</th>
              {HANH_DONG.map((h) => (
                <th key={h.ma} className="w-16 px-2 py-2 text-center">{h.ten}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {CAC_TRANG.map((t) => (
              <tr key={t.ma}>
                <td className="px-3 py-2">
                  <div className="font-semibold text-navy-800">{t.ten}</div>
                  {Object.keys(t.giaiThich).length > 0 && (
                    <div className="text-[11px] leading-snug text-slate-500">
                      {HANH_DONG.filter((h) => t.giaiThich[h.ma]).map((h) => `${h.ten}: ${t.giaiThich[h.ma]}`).join(" · ")}
                    </div>
                  )}
                </td>
                {HANH_DONG.map((h) => (
                  <td key={h.ma} className="px-2 py-2 text-center">
                    {t.co.includes(h.ma) ? (
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-blue-600"
                        checked={!!quyen[t.ma]?.[h.ma]}
                        onChange={(e) => doi(t.ma, h.ma, e.target.checked)}
                        aria-label={`${t.ten}: ${h.ten}`}
                      />
                    ) : (
                      <span className="text-slate-300">–</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-500">
        Bỏ ô “Xem” thì trang đó ẩn khỏi menu. Sản phẩm, NCC, dự án, danh mục vẫn hiện trong ô chọn khi lập đơn / chi tiêu.
      </p>
    </div>
  );
}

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
    if (q?.get("them")) setForm({ vai_tro: "nhan_vien", phu_trach_don: false, quyen: structuredClone(MAC_DINH) });
  }, [q]);

  if (!laAdmin) return <ErrorBox msg="Chỉ admin xem được trang này." />;

  async function luu() {
    if (!form) return;
    setLoi(null);
    if (!form.ho_ten?.trim()) return setLoi("Chưa nhập họ tên");
    setDang(true);
    try {
      if (form.id) {
        const { error } = await supabase()
          .from("nhan_vien")
          .update({
            ho_ten: form.ho_ten,
            sdt: form.sdt || null,
            vai_tro: form.vai_tro,
            quyen: quyenCua(form),
            phu_trach_don: !!quyenCua(form).don_hang?.sua,
          })
          .eq("id", form.id);
        if (error) throw error;
        // đổi tên đăng nhập / mật khẩu (qua server, cần khóa bí mật Supabase)
        const cu = dm.nhanVien.find((n) => n.id === form.id);
        const tkMoi = (form.tai_khoan ?? "").trim().toLowerCase();
        const doiTk = !!cu && (form.tai_khoan ?? "").trim() !== cu.tai_khoan;
        if (doiTk || form.mat_khau) {
          await goiApi("PATCH", { id: form.id, ...(doiTk ? { tai_khoan: tkMoi } : {}), ...(form.mat_khau ? { mat_khau: form.mat_khau } : {}) });
        }
      } else {
        await goiApi("POST", form);
      }
      await taiLaiDanhMuc(["nhanVien"]);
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
      await taiLaiDanhMuc(["nhanVien"]);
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
        <Button size="sm" onClick={() => { setLoi(null); setForm({ vai_tro: "nhan_vien", phu_trach_don: false, quyen: structuredClone(MAC_DINH) }); }}>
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
            <Th>Quyền</Th>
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
              <Td>{n.vai_tro === "admin" ? <Pill color="purple">Toàn quyền</Pill> : <Pill color={tenMau(quyenCua(n)) === "Tùy chỉnh" ? "orange" : "blue"}>{tenMau(quyenCua(n))}</Pill>}</Td>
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
        Admin có toàn quyền và quản lý tài khoản. Nhân viên làm được gì do bảng tick quyền quyết định (bấm nút sửa để xem). Đơn và chi tiêu do mình lập thì luôn thấy.
      </p>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        icon={UserPlus}
        title={form?.id ? "Sửa thông tin nhân viên" : "Thêm mới nhân viên"}
        ma={form?.id ? form.tai_khoan : null}
        footer={
          <>
            {loi && <span className="mr-auto min-w-0 truncate text-xs font-semibold text-red-600" title={loi}>{loi}</span>}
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
            <FormSection
              tone="blue"
              title="Tài khoản đăng nhập"
              icon={KeyRound}
              note={form.id ? "Để trống mật khẩu nếu không đổi" : "Gửi cho nhân viên qua Zalo / tin nhắn"}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Tên đăng nhập" required hint="Chữ thường, không dấu, số, . _ -">
                  <Input value={form.tai_khoan ?? ""} placeholder="VD: an.nguyen" autoComplete="off" onChange={(e) => setForm({ ...form, tai_khoan: e.target.value })} />
                </Field>
                <Field label={form.id ? "Mật khẩu mới" : "Mật khẩu ban đầu"} required={!form.id} hint="Ít nhất 6 ký tự">
                  <Input
                    value={form.mat_khau ?? ""}
                    autoComplete="new-password"
                    placeholder={form.id ? "Để trống = giữ mật khẩu cũ" : ""}
                    onChange={(e) => setForm({ ...form, mat_khau: e.target.value })}
                  />
                </Field>
                {!form.id ? (
                  <Field label="Email" icon={Mail} className="sm:col-span-2" hint="Không bắt buộc. Có email thì đăng nhập bằng email.">
                    <Input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="ten@congty.vn" />
                  </Field>
                ) : (
                  form.email && <p className="text-xs text-slate-500 sm:col-span-2">Người này đăng nhập bằng email <b>{form.email}</b>.</p>
                )}
              </div>
            </FormSection>
            <FormSection tone="yellow" title="Phân quyền" icon={ShieldCheck}>
              <div className="space-y-3">
                <Field label="Vai trò" hint={form.vai_tro === "admin" ? "Admin có toàn quyền mọi trang và quản lý tài khoản nhân viên" : "Làm được gì theo bảng tick bên dưới"}>
                  <Select value={form.vai_tro} onChange={(e) => setForm({ ...form, vai_tro: e.target.value as NhanVien["vai_tro"] })} disabled={form.id === toi.id}>
                    <option value="nhan_vien">Nhân viên (theo bảng quyền)</option>
                    <option value="admin">Admin (toàn quyền)</option>
                  </Select>
                </Field>
                {form.vai_tro !== "admin" && <BangQuyen quyen={quyenCua(form)} onChange={(quyen) => setForm({ ...form, quyen })} />}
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
