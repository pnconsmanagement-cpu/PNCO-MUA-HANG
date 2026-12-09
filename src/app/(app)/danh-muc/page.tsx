"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import { useApp } from "@/components/app-context";
import { Button, Card, cx, ErrorBox, Input, SectionHeader, Select } from "@/components/ui";

type Muc = { id: number; ten: string; hoat_dong?: boolean; thu_tu?: number; ma?: string };

function DanhSach({
  title,
  bang,
  items,
  them,
  coHoatDong,
  coMa,
  mo_ta,
}: {
  title: string;
  bang: string;
  items: Muc[];
  them: (ten: string, ma?: string) => Record<string, unknown> | null;
  coHoatDong?: boolean;
  coMa?: boolean;
  mo_ta?: string;
}) {
  const { taiLaiDanhMuc, co } = useApp();
  const duocSua = co("danh_muc", "sua");
  const [moi, setMoi] = useState("");
  const [ma, setMa] = useState("");
  const [sua, setSua] = useState<Record<number, string>>({});
  const [loi, setLoi] = useState<string | null>(null);

  async function chay(p: PromiseLike<{ error: unknown }>) {
    setLoi(null);
    const { error } = await p;
    if (error) return setLoi(loiDeHieu(error));
    await taiLaiDanhMuc();
  }

  return (
    <Card>
      <SectionHeader title={title} count={items.length} />
      {mo_ta && <p className="px-4 pt-2 text-xs text-slate-500">{mo_ta}</p>}
      <ul className="divide-y divide-slate-100">
        {items.map((x) => (
          <li key={x.id} className={cx("flex items-center gap-2 px-4 py-1.5", x.hoat_dong === false && "opacity-50")}>
            {coMa && <span className="w-12 text-xs font-bold text-slate-500">{x.ma}</span>}
            <input
              className="flex-1 rounded border border-transparent px-2 py-1 text-sm hover:border-slate-200 focus:border-blue-400 focus:outline-none"
              value={sua[x.id] ?? x.ten}
              readOnly={!duocSua}
              onChange={(e) => setSua({ ...sua, [x.id]: e.target.value })}
            />
            {sua[x.id] != null && sua[x.id] !== x.ten && (
              <button
                className="rounded p-1 text-green-600 hover:bg-green-50"
                title="Lưu tên"
                onClick={async () => {
                  await chay(supabase().from(bang).update({ ten: sua[x.id].trim() }).eq("id", x.id));
                  setSua((m) => {
                    const r = { ...m };
                    delete r[x.id];
                    return r;
                  });
                }}
              >
                <Check size={16} />
              </button>
            )}
            {coHoatDong && duocSua && (
              <button
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                title={x.hoat_dong ? "Ẩn khỏi danh sách chọn" : "Hiện lại"}
                onClick={() => chay(supabase().from(bang).update({ hoat_dong: !x.hoat_dong }).eq("id", x.id))}
              >
                {x.hoat_dong ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
            )}
          </li>
        ))}
      </ul>
      {co("danh_muc", "them") && <div className="flex gap-2 border-t border-slate-200 p-3">
        {coMa && <Input className="w-24" placeholder="Mã" value={ma} onChange={(e) => setMa(e.target.value.toUpperCase())} />}
        <Input placeholder="Thêm mới..." value={moi} onChange={(e) => setMoi(e.target.value)} />
        <Button
          onClick={async () => {
            const row = moi.trim() ? them(moi.trim(), ma.trim()) : null;
            if (!row) return;
            await chay(supabase().from(bang).insert(row));
            setMoi("");
            setMa("");
          }}
        >
          <Plus size={16} />
        </Button>
      </div>}
      <div className="px-3 pb-3"><ErrorBox msg={loi} /></div>
    </Card>
  );
}

export default function DanhMucPage() {
  const { dm } = useApp();
  const [nhom, setNhom] = useState<number | null>(null);
  const nhomId = nhom ?? dm.nhomHang[0]?.id ?? null;
  const [nhomCon, setNhomCon] = useState<number | null>(null);
  const con = dm.nhomCon.filter((c) => c.nhom_hang_id === nhomId);
  const conId = con.some((c) => c.id === nhomCon) ? nhomCon : (con[0]?.id ?? null);
  const con2 = dm.nhomCon2.filter((c) => c.nhom_con_id === conId);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <DanhSach title="Nhóm hàng" bang="nhom_hang" items={dm.nhomHang} them={(ten) => ({ ten })} />
      <div className="space-y-2">
        <Select value={nhomId ?? ""} onChange={(e) => setNhom(Number(e.target.value))}>
          {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>Nhóm con của: {n.ten}</option>)}
        </Select>
        <DanhSach
          title="Nhóm con"
          bang="nhom_hang_con"
          items={con}
          coHoatDong
          mo_ta="Ẩn nhóm con không dùng nữa thay vì xóa, để sản phẩm cũ vẫn giữ nguyên."
          them={(ten) => (nhomId ? { ten, nhom_hang_id: nhomId, thu_tu: con.length + 1 } : null)}
        />
      </div>
      <div className="space-y-2">
        <Select value={conId ?? ""} onChange={(e) => setNhomCon(Number(e.target.value))} disabled={con.length === 0}>
          {con.length === 0 && <option value="">Chưa có nhóm con 1</option>}
          {con.map((c) => <option key={c.id} value={c.id}>Nhóm con 2 của: {c.ten}</option>)}
        </Select>
        <DanhSach
          title="Nhóm con 2 / nhà sản xuất"
          bang="nhom_hang_con_2"
          items={con2}
          coHoatDong
          mo_ta="Thuộc nhóm con 1 đang chọn. VD: Điện → MCB → Schneider, LS, Mitsubishi."
          them={(ten) => (conId ? { ten, nhom_con_id: conId, thu_tu: con2.length + 1 } : null)}
        />
      </div>
      <DanhSach
        title="Vị trí kho"
        bang="vi_tri_kho"
        items={dm.kho}
        coHoatDong
        coMa
        them={(ten, ma) => (ma ? { ten, ma } : (alert("Nhập mã kho (vd: KHO2)"), null))}
      />
      <DanhSach title="Hạng mục chi tiêu site" bang="hang_muc_chi_tieu" items={dm.hangMucChiTieu} coHoatDong them={(ten) => ({ ten, thu_tu: dm.hangMucChiTieu.length + 1 })} />
      <DanhSach title="Đơn vị tính" bang="don_vi_tinh" items={dm.dvt} them={(ten) => ({ ten })} />
    </div>
  );
}
