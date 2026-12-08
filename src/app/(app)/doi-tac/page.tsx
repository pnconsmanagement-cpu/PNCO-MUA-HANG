"use client";

import { useMemo, useState } from "react";
import { Building2, FileDown, Pencil, Plus, Truck, Users } from "lucide-react";
import { xuatExcel } from "@/lib/csv";
import type { DoiTac } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { DoiTacForm } from "@/components/forms";
import { Button, Card, cx, Empty, TabBar, Input, Pill, SectionHeader, Table, Td, Th, ViewToggle } from "@/components/ui";

export default function DoiTacPage() {
  const { dm } = useApp();
  const [tab, setTab] = useState<"" | "Nhà cung cấp" | "Khách hàng">("");
  const [tim, setTim] = useState("");
  const [che, setChe] = useState<"the" | "bang">("bang");
  const [form, setForm] = useState<Partial<DoiTac> | null>(null);

  const loc = useMemo(() => {
    const s = tim.trim().toLowerCase();
    return dm.doiTac.filter(
      (x) =>
        (!tab || x.loai === tab || x.loai === "Cả hai") &&
        (!s || `${x.ma} ${x.ten} ${x.mst ?? ""} ${x.sdt ?? ""} ${x.nguoi_lien_he ?? ""}`.toLowerCase().includes(s)),
    );
  }, [dm.doiTac, tab, tim]);

  const soDuAn = (id: number) => dm.duAn.filter((d) => d.khach_hang_id === id).length;

  return (
    <div className="space-y-4">
      <TabBar<"" | "Nhà cung cấp" | "Khách hàng">
        value={tab}
        onChange={setTab}
        items={[
          { key: "", label: "Tất cả đối tác", icon: Users, count: dm.doiTac.length },
          { key: "Nhà cung cấp", label: "Tên nhà cung cấp", icon: Truck, count: dm.doiTac.filter((x) => x.loai !== "Khách hàng").length },
          { key: "Khách hàng", label: "Tên khách hàng", icon: Building2, count: dm.doiTac.filter((x) => x.loai !== "Nhà cung cấp").length },
        ]}
      />
      <Card>
        <SectionHeader title="Danh sách nhà cung cấp / khách hàng" count={loc.length} donVi="đối tác">
          <ViewToggle mode={che} onChange={setChe} />
          <Button
            variant="green"
            size="sm"
            onClick={() =>
              xuatExcel("doi-tac", [
                { tieu_de: "Mã", gia_tri: (r: DoiTac) => r.ma },
                { tieu_de: "Tên", gia_tri: (r: DoiTac) => r.ten },
                { tieu_de: "Loại", gia_tri: (r: DoiTac) => r.loai },
                { tieu_de: "MST", gia_tri: (r: DoiTac) => r.mst },
                { tieu_de: "Điện thoại", gia_tri: (r: DoiTac) => r.sdt },
                { tieu_de: "Email", gia_tri: (r: DoiTac) => r.email },
                { tieu_de: "Địa chỉ", gia_tri: (r: DoiTac) => r.dia_chi },
                { tieu_de: "Người liên hệ", gia_tri: (r: DoiTac) => r.nguoi_lien_he },
              ], loc)
            }
          >
            <FileDown size={14} /> Xuất Excel
          </Button>
          <Button variant="navy" size="sm" onClick={() => setForm({ loai: tab || "Nhà cung cấp" })}><Plus size={14} /> Thêm (tay / chụp ảnh)</Button>
        </SectionHeader>
        <div className="border-b border-slate-200 p-3">
          <Input placeholder="Tìm tên, mã, MST, số điện thoại..." value={tim} onChange={(e) => setTim(e.target.value)} />
        </div>
        {loc.length === 0 ? (
          <Empty>Chưa có dữ liệu. Bấm “Thêm” để nhập tay hoặc chụp danh thiếp / hóa đơn.</Empty>
        ) : che === "bang" ? (
          <Table>
            <thead>
              <tr>
                <Th>Mã</Th>
                <Th>Tên</Th>
                <Th>Loại</Th>
                <Th>MST</Th>
                <Th>Liên hệ</Th>
                <Th>Địa chỉ</Th>
                <Th>Dự án</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody>
              {loc.map((x) => (
                <tr key={x.id} className={cx("hover:bg-slate-50", !x.hoat_dong && "opacity-50")}>
                  <Td className="so font-medium text-blue-700">{x.ma}</Td>
                  <Td>{x.ten} {x.nguon === "anh" && <Pill color="orange">ảnh</Pill>}</Td>
                  <Td><Pill color={x.loai === "Khách hàng" ? "purple" : x.loai === "Cả hai" ? "blue" : "green"}>{x.loai}</Pill></Td>
                  <Td>{x.mst}</Td>
                  <Td className="text-xs">{[x.nguoi_lien_he, x.sdt, x.email].filter(Boolean).join(" · ")}</Td>
                  <Td className="max-w-[260px] truncate text-xs">{x.dia_chi}</Td>
                  <Td>{soDuAn(x.id) || ""}</Td>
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
                  <span className="font-bold text-blue-700">{x.ma}</span>
                  <Pill color={x.loai === "Khách hàng" ? "purple" : "green"}>{x.loai}</Pill>
                </div>
                <div className="mt-1 font-medium">{x.ten}</div>
                <div className="text-xs text-slate-500">{[x.mst && `MST ${x.mst}`, x.sdt, x.nguoi_lien_he].filter(Boolean).join(" · ")}</div>
                {x.dia_chi && <div className="mt-1 truncate text-xs text-slate-400">{x.dia_chi}</div>}
              </button>
            ))}
          </div>
        )}
      </Card>
      <DoiTacForm open={!!form} banDau={form} onClose={() => setForm(null)} onSaved={() => setForm(null)} />
    </div>
  );
}
