"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, FileSignature, FileText, FolderOpen, Paperclip, Save, Settings, TriangleAlert, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import { chuanLink } from "@/lib/hop-dong";
import { idThuMucDrive, KHOA_CAI_DAT, type LoaiHoSo } from "@/lib/ho-so";
import { useApp } from "@/components/app-context";
import { Button, Card, ErrorBox, Input, Loading } from "@/components/ui";

const MUC: { loai: LoaiHoSo; ten: string; icon: LucideIcon; giaiThich: string }[] = [
  { loai: "bao_gia", ten: "Đường link Báo giá", icon: FileText, giaiThich: "Mỗi đơn tự có 1 thư mục con theo số đơn" },
  { loai: "hop_dong", ten: "Đường link Hợp đồng", icon: FileSignature, giaiThich: "Mỗi đơn tự có 1 thư mục con theo số đơn" },
  { loai: "giao_hang", ten: "Đường link Biên bản giao nhận hàng", icon: Paperclip, giaiThich: "Mỗi đơn tự có 1 thư mục con theo số đơn" },
  { loai: "ho_so", ten: "Đường link Hồ sơ đính kèm (CO/CQ, kiểm định...)", icon: FolderOpen, giaiThich: "Mỗi đơn tự có 1 thư mục con theo số đơn" },
  { loai: "catalogue", ten: "Đường link Catalogue", icon: FolderOpen, giaiThich: "File catalogue sản phẩm, tên file có mã SKU ở đầu" },
];

const HUONG_DAN = "https://github.com/pnconsmanagement-cpu/pnco-mua-hang/blob/main/docs/HUONG_DAN_GOOGLE_DRIVE.md";

export default function CaiDatPage() {
  const { laAdmin } = useApp();
  const [gt, setGt] = useState<Record<string, string> | null>(null);
  const [goc, setGoc] = useState<Record<string, string>>({});
  const [loi, setLoi] = useState<string | null>(null);
  const [daLuu, setDaLuu] = useState(false);
  const [dang, setDang] = useState(false);
  const [driveBat, setDriveBat] = useState<boolean | null>(null);

  useEffect(() => {
    supabase()
      .from("cai_dat")
      .select("khoa, gia_tri")
      .then(({ data, error }) => {
        if (error) {
          setLoi(/cai_dat|schema cache|does not exist/i.test(error.message) ? "Chưa có bảng Cài đặt: chạy file supabase/nang-cap/26-cai-dat-link-ho-so.sql trong Supabase → SQL Editor." : loiDeHieu(error));
          setGt({});
          return;
        }
        const m: Record<string, string> = {};
        for (const r of data ?? []) m[r.khoa] = r.gia_tri ?? "";
        setGt(m);
        setGoc(m);
      });
    fetch("/api/drive-ve")
      .then((r) => r.json())
      .then((v: { bat?: boolean }) => setDriveBat(!!v.bat))
      .catch(() => setDriveBat(false));
  }, []);

  if (!laAdmin) {
    return <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Chỉ admin được vào trang Cài đặt.</div>;
  }
  if (!gt) return <Loading />;

  const doi = MUC.some((m) => (gt[KHOA_CAI_DAT[m.loai]] ?? "") !== (goc[KHOA_CAI_DAT[m.loai]] ?? ""));

  async function luu() {
    if (!gt) return;
    setDang(true);
    setLoi(null);
    const dong = MUC.map((m) => ({ khoa: KHOA_CAI_DAT[m.loai], gia_tri: chuanLink(gt[KHOA_CAI_DAT[m.loai]]) || null, updated_at: new Date().toISOString() }));
    const { error } = await supabase().from("cai_dat").upsert(dong);
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    const m: Record<string, string> = {};
    for (const d of dong) m[d.khoa] = d.gia_tri ?? "";
    setGt(m);
    setGoc(m);
    setDaLuu(true);
    setTimeout(() => setDaLuu(false), 2500);
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Settings size={20} className="text-blue-600" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold uppercase text-slate-900">Cài đặt: thư mục lưu hồ sơ</h2>
            <p className="text-xs text-slate-500">
              File Báo giá, Hợp đồng, Biên bản giao nhận, Hồ sơ đính kèm, Catalogue thả vào app được lưu thẳng vào các thư mục Google Drive dưới đây. App không lưu file trên Supabase.
            </p>
          </div>
        </div>

        <div className="space-y-4 p-4">
          <ErrorBox msg={loi} />
          {MUC.map((m) => {
            const k = KHOA_CAI_DAT[m.loai];
            const v = gt[k] ?? "";
            const sai = v.trim() && !idThuMucDrive(v);
            return (
              <div key={k}>
                <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                  <m.icon size={15} className="text-blue-600" /> {m.ten}
                  <span className="font-normal text-slate-400">· {m.giaiThich}</span>
                </div>
                <div className="flex gap-2">
                  <Input value={v} onChange={(e) => setGt({ ...gt, [k]: e.target.value })} placeholder="https://drive.google.com/drive/folders/..." />
                  {v.trim() && (
                    <a href={chuanLink(v)} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-700 hover:bg-blue-100">
                      <ExternalLink size={14} /> Mở
                    </a>
                  )}
                </div>
                {sai && <p className="mt-1 text-xs text-amber-700">Đây không phải link thư mục Google Drive (dạng drive.google.com/drive/folders/...): app không lưu file vào đây được.</p>}
              </div>
            );
          })}
          <div className="flex items-center justify-end gap-3">
            {daLuu && <span className="inline-flex items-center gap-1 text-sm font-semibold text-green-700"><CheckCircle2 size={15} /> Đã lưu</span>}
            <Button variant="green" onClick={luu} disabled={!doi || dang}>
              <Save size={15} /> {dang ? "Đang lưu..." : "Lưu cài đặt"}
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="space-y-2 p-4 text-sm">
          <div className="flex items-center gap-2 font-semibold">
            {driveBat ? <CheckCircle2 size={16} className="text-green-600" /> : <TriangleAlert size={16} className="text-amber-600" />}
            Script Google Drive: {driveBat === null ? "đang kiểm tra..." : driveBat ? "đã cài, app lưu file lên Drive được" : "chưa cài, chưa lưu file được"}
          </div>
          <p className="text-slate-600">
            App gửi file lên Drive qua một script nhỏ chạy bằng tài khoản Google của công ty (tài khoản đó phải có quyền sửa các thư mục ở trên).
            Cài 1 lần theo{" "}
            <a href={HUONG_DAN} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline">hướng dẫn cài script Google Drive</a>
            , rồi thêm 2 biến <code className="rounded bg-slate-100 px-1">GOOGLE_DRIVE_SCRIPT_URL</code> và <code className="rounded bg-slate-100 px-1">GOOGLE_DRIVE_SCRIPT_SECRET</code> trên Vercel.
          </p>
        </div>
      </Card>
    </div>
  );
}
