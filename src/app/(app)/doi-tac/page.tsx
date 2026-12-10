"use client";

import { useEffect, useMemo, useState } from "react";
import { Briefcase, Building2, FileDown, MapPin, Pencil, Plus, Trash2, Truck, Users } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { xuatExcel } from "@/lib/csv";
import { fmtTien, loiDeHieu, boDau } from "@/lib/format";
import type { DoiTac } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { DoiTacForm } from "@/components/forms";
import { Button, Card, cx, Empty, ErrorBox, Input, Pill, SectionHeader, TabBar, Table, Td, Th, ViewToggle } from "@/components/ui";

type Tab = "" | "Khách hàng" | "Nhà cung cấp";
type TongDon = { ban: number; mua: number };
type TongChi = { so: number; tien: number };

const tenLoai = (l: DoiTac["loai"]) => (l === "Khách hàng" ? "Khách hàng" : l === "Cả hai" ? "NCC & Khách hàng" : "Nhà cung cấp");
const mauLoai = (l: DoiTac["loai"]) => (l === "Khách hàng" ? "purple" : l === "Cả hai" ? "blue" : "green") as "purple" | "blue" | "green";

export default function DoiTacPage() {
  const { dm, co, ghiDong } = useApp();
  const [tab, setTab] = useState<Tab>("");
  const [tim, setTim] = useState("");
  const [che, setChe] = useState<"the" | "bang">("the");
  const [form, setForm] = useState<Partial<DoiTac> | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [tongDon, setTongDon] = useState<Record<number, TongDon>>({});
  const [chiDuAn, setChiDuAn] = useState<Record<number, TongChi>>({});

  // Tổng giá trị đơn bán / mua theo đối tác và chi phí site theo dự án (RLS tự giới hạn theo người xem)
  useEffect(() => {
    const db = supabase();
    db.from("v_don_hang")
      .select("doi_tac_id,hang_muc,tong_thanh_toan")
      .neq("trang_thai", "Đã hủy")
      .then(({ data }) => {
        const m: Record<number, TongDon> = {};
        for (const r of data ?? []) {
          const x = (m[r.doi_tac_id] ??= { ban: 0, mua: 0 });
          if (r.hang_muc === "Bán hàng") x.ban += Number(r.tong_thanh_toan);
          else x.mua += Number(r.tong_thanh_toan);
        }
        setTongDon(m);
      });
    db.from("chi_tieu")
      .select("du_an_id,so_tien")
      .then(({ data }) => {
        const m: Record<number, TongChi> = {};
        for (const r of data ?? []) {
          const x = (m[r.du_an_id] ??= { so: 0, tien: 0 });
          x.so += 1;
          x.tien += Number(r.so_tien);
        }
        setChiDuAn(m);
      });
  }, [dm.doiTac.length]);

  const loc = useMemo(() => {
    const s = boDau(tim.trim());
    return dm.doiTac.filter(
      (x) =>
        (!tab || x.loai === tab || x.loai === "Cả hai") &&
        (!s || boDau(`${x.ma} ${x.ten} ${x.ten_viet_tat ?? ""} ${x.mst ?? ""} ${x.sdt ?? ""} ${x.nguoi_lien_he ?? ""} ${x.so_tai_khoan ?? ""}`).includes(s)),
    );
  }, [dm.doiTac, tab, tim]);

  const duAnCua = (id: number) => dm.duAn.filter((d) => d.khach_hang_id === id);
  const chiCua = (id: number) =>
    duAnCua(id).reduce<TongChi>((t, d) => ({ so: t.so + (chiDuAn[d.id]?.so ?? 0), tien: t.tien + (chiDuAn[d.id]?.tien ?? 0) }), { so: 0, tien: 0 });

  async function xoa(x: DoiTac) {
    if (!confirm(`Xóa ${x.ma} - ${x.ten}?`)) return;
    setLoi(null);
    const { error } = await supabase().from("doi_tac").delete().eq("id", x.id);
    if (error) {
      const msg = loiDeHieu(error);
      return setLoi(
        msg.startsWith("Không xóa được")
          ? `Không xóa được ${x.ten} vì đã có đơn hàng, dự án hoặc sản phẩm dùng đối tác này. Hãy bấm Sửa và chuyển Trạng thái sang “Ngừng”.`
          : msg,
      );
    }
    ghiDong("doiTac", { xoa: x.id });
  }

  const NutSuaXoa = ({ x }: { x: DoiTac }) => (
    <div className="flex shrink-0 items-center gap-0.5">
      <button onClick={() => setForm(x)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa">
        <Pencil size={16} />
      </button>
      {co("doi_tac", "xoa") && (
        <button onClick={() => xoa(x)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa">
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <TabBar<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { key: "", label: "Tất cả đối tác", icon: Users, count: dm.doiTac.length },
          { key: "Khách hàng", label: "Tên khách hàng", icon: Building2, count: dm.doiTac.filter((x) => x.loai !== "Nhà cung cấp").length },
          { key: "Nhà cung cấp", label: "Tên nhà cung cấp", icon: Truck, count: dm.doiTac.filter((x) => x.loai !== "Khách hàng").length },
        ]}
      />
      <Card>
        <SectionHeader title="Danh sách khách hàng / nhà cung cấp" count={loc.length} donVi="đối tác">
          <ViewToggle mode={che} onChange={setChe} />
          <Button
            variant="green"
            size="sm"
            onClick={() =>
              xuatExcel("doi-tac", [
                { tieu_de: "Mã", gia_tri: (r: DoiTac) => r.ma },
                { tieu_de: "Tên", gia_tri: (r: DoiTac) => r.ten },
                { tieu_de: "Tên viết tắt", gia_tri: (r: DoiTac) => r.ten_viet_tat },
                { tieu_de: "Loại", gia_tri: (r: DoiTac) => r.loai },
                { tieu_de: "MST", gia_tri: (r: DoiTac) => r.mst },
                { tieu_de: "Điện thoại", gia_tri: (r: DoiTac) => r.sdt },
                { tieu_de: "Email", gia_tri: (r: DoiTac) => r.email },
                { tieu_de: "Địa chỉ", gia_tri: (r: DoiTac) => r.dia_chi },
                { tieu_de: "Người liên hệ", gia_tri: (r: DoiTac) => r.nguoi_lien_he },
                { tieu_de: "Số tài khoản", gia_tri: (r: DoiTac) => r.so_tai_khoan },
                { tieu_de: "Ngân hàng", gia_tri: (r: DoiTac) => r.ngan_hang },
                { tieu_de: "Chủ tài khoản", gia_tri: (r: DoiTac) => r.chu_tai_khoan },
                { tieu_de: "Tổng giá trị đơn bán", gia_tri: (r: DoiTac) => tongDon[r.id]?.ban ?? 0 },
                { tieu_de: "Tổng giá trị đơn mua", gia_tri: (r: DoiTac) => tongDon[r.id]?.mua ?? 0 },
                { tieu_de: "Chi phí site", gia_tri: (r: DoiTac) => chiCua(r.id).tien },
              ], loc)
            }
          >
            <FileDown size={14} /> Xuất Excel
          </Button>
          {co("doi_tac", "them") && (
            <Button variant="navy" size="sm" onClick={() => setForm({ loai: tab || "Khách hàng" })}>
              <Plus size={14} /> Thêm (tay / chụp ảnh)
            </Button>
          )}
        </SectionHeader>
        <div className="border-b border-slate-200 p-3">
          <Input placeholder="Tìm tên, tên viết tắt, mã, MST, số điện thoại..." value={tim} onChange={(e) => setTim(e.target.value)} />
        </div>
        {loi && (
          <div className="px-3 pt-3">
            <ErrorBox msg={loi} />
          </div>
        )}
        {loc.length === 0 ? (
          <Empty>Chưa có dữ liệu. Bấm “Thêm” để nhập tay hoặc chụp danh thiếp / hóa đơn.</Empty>
        ) : che === "bang" ? (
          <Table>
            <thead>
              <tr>
                <Th>STT</Th>
                <Th>Mã</Th>
                <Th>Tên</Th>
                <Th>Loại</Th>
                <Th>MST</Th>
                <Th>Liên hệ</Th>
                <Th>Địa chỉ</Th>
                <Th>Dự án</Th>
                <Th className="text-right">Giá trị đơn</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody>
              {loc.map((x, i) => (
                <tr key={x.id} className={cx("hover:bg-slate-50", !x.hoat_dong && "opacity-50")}>
                  <Td className="so text-slate-500">{i + 1}</Td>
                  <Td className="so font-medium text-blue-700">{x.ma}</Td>
                  <Td className="min-w-[220px]">
                    <div>{x.ten} {x.nguon === "anh" && <Pill color="orange">ảnh</Pill>}</div>
                    {x.ten_viet_tat && <div className="text-xs text-blue-700">{x.ten_viet_tat}</div>}
                  </Td>
                  <Td><Pill color={mauLoai(x.loai)}>{tenLoai(x.loai)}</Pill></Td>
                  <Td className="so">{x.mst}</Td>
                  <Td className="text-xs">{[x.nguoi_lien_he, x.sdt, x.email].filter(Boolean).join(" · ")}</Td>
                  <Td className="max-w-[240px] truncate text-xs">{x.dia_chi}</Td>
                  <Td>{duAnCua(x.id).length || ""}</Td>
                  <Td className="so text-right">{fmtTien((tongDon[x.id]?.ban ?? 0) + (tongDon[x.id]?.mua ?? 0)) || ""}</Td>
                  <Td><NutSuaXoa x={x} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <div className="grid grid-cols-1 gap-3 bg-nen p-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {loc.map((x, i) => {
              const duAn = duAnCua(x.id);
              const chi = chiCua(x.id);
              const don = tongDon[x.id];
              const laKhach = x.loai !== "Nhà cung cấp";
              const laNcc = x.loai !== "Khách hàng";
              return (
                <div key={x.id} className={cx("flex flex-col rounded-xl border border-slate-200 bg-white p-3 text-[13px] shadow-sm", !x.hoat_dong && "opacity-60")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-navy-900 px-2 py-0.5 text-xs font-bold text-white">STT #{i + 1}</span>
                      <span className="so rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">{x.ma}</span>
                      <span className={cx(
                        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold uppercase ring-1 ring-inset",
                        x.loai === "Khách hàng" ? "bg-purple-50 text-purple-700 ring-purple-200" : x.loai === "Cả hai" ? "bg-blue-50 text-blue-700 ring-blue-200" : "bg-green-50 text-green-700 ring-green-200",
                      )}>
                        {laKhach ? <Building2 size={12} /> : <Truck size={12} />} {tenLoai(x.loai)}
                      </span>
                      {!x.hoat_dong && <Pill color="gray">Ngừng</Pill>}
                    </div>
                    <NutSuaXoa x={x} />
                  </div>

                  <div className="mt-1.5 text-[15px] font-extrabold leading-snug text-slate-900">{x.ten}</div>
                  {x.ten_viet_tat && <div className="text-xs font-medium text-blue-700">Tên viết tắt: {x.ten_viet_tat}</div>}

                  <div className="mt-2 space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                    <Dong nhan="Mã số thuế" giaTri={x.mst} so />
                    <Dong nhan="Người liên hệ" giaTri={x.nguoi_lien_he} />
                    <Dong nhan="Điện thoại" giaTri={x.sdt} so xanh />
                    {x.email && <Dong nhan="Email" giaTri={x.email} />}
                    {x.so_tai_khoan && <Dong nhan="Tài khoản" giaTri={[x.so_tai_khoan, x.ngan_hang].filter(Boolean).join(" – ")} />}
                    <div className="flex gap-1.5 border-t border-slate-200 pt-1.5 text-xs text-slate-500">
                      <MapPin size={13} className="mt-0.5 shrink-0" />
                      <span>{x.dia_chi || "Chưa có địa chỉ"}</span>
                    </div>
                  </div>

                  {laKhach && (
                    <div className="mt-2">
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <Briefcase size={13} className="text-blue-600" /> Dự án thi công liên kết ({duAn.length}):
                      </div>
                      {duAn.length === 0 ? (
                        <div className="rounded-md border border-dashed border-slate-200 px-2 py-1 text-xs text-slate-400">Chưa có dự án</div>
                      ) : (
                        <div className="space-y-1">
                          {duAn.map((d) => (
                            <div key={d.id} className="rounded-md border border-blue-100 bg-blue-50/50 px-2 py-1.5">
                              <div className="text-[13px] font-semibold leading-snug text-slate-800">
                                {d.ten_du_an} <span className="so text-xs text-blue-700">({d.ma_du_an})</span>
                              </div>
                              <div className="mt-0.5 flex justify-between gap-2 text-xs text-slate-500">
                                <span className="flex min-w-0 items-center gap-1"><MapPin size={12} className="shrink-0 text-red-500" /><span className="truncate">{d.dia_chi_site || "—"}</span></span>
                                <span className="shrink-0">CHT: <b className="text-slate-700">{d.chi_huy_truong || "—"}</b></span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="min-h-2 flex-1" />
                  <div className="space-y-1 border-t border-slate-200 pt-2 text-xs">
                                        {laKhach && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Tổng giá trị hợp đồng:</span>
                        <span className="so font-bold text-blue-700">{fmtTien(don?.ban ?? 0)} đ</span>
                      </div>
                    )}
                    {laNcc && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Tổng giá trị mua hàng:</span>
                        <span className="so font-bold text-blue-700">{fmtTien(don?.mua ?? 0)} đ</span>
                      </div>
                    )}
                    {laKhach && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Chi tiết chi phí site:</span>
                        <span className="so rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-800">
                          {chi.so} giao dịch ({fmtTien(chi.tien)} đ)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <DoiTacForm open={!!form} banDau={form} onClose={() => setForm(null)} onSaved={() => setForm(null)} />
    </div>
  );
}

function Dong({ nhan, giaTri, so, xanh }: { nhan: string; giaTri: string | null | undefined; so?: boolean; xanh?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="shrink-0 text-slate-500">{nhan}:</span>
      <span className={cx("truncate text-right font-semibold", so && "so", xanh ? "text-blue-700" : "text-slate-800")} title={giaTri ?? ""}>
        {giaTri || "—"}
      </span>
    </div>
  );
}
