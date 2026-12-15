"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, FileText, FolderOpen, Loader2, Paperclip, Trash2, TriangleAlert, Upload } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import { chuanLink } from "@/lib/hop-dong";
import { fmtDungLuong, idThuMucDrive, loaiLink, tenFileLuu, TEN_HO_SO, type LoaiHoSo, type TepDonHang } from "@/lib/ho-so";
import { useApp } from "./app-context";
import { Button, cx, ErrorBox, Input, Modal } from "./ui";

const TOI_DA = 50 * 1024 * 1024; // 50 MB / file

/** Đơn hàng (Báo giá / Phiếu giao hàng) hoặc sản phẩm (Catalogue). ma: số đơn / mã SKU */
export type DoiTuongHoSo = { id: number; ma: string; link: string | null };

/** Bảng, kho lưu, hàm lưu link theo loại hồ sơ */
function cauHinh(loai: LoaiHoSo) {
  return loai === "catalogue"
    ? { bang: "tep_san_pham", khoa: "san_pham_id", bucket: "catalogue", thuMuc: (id: number) => `${id}`, file: "26-file-catalogue-san-pham.sql", trang: "san_pham" as const }
    : { bang: "tep_don_hang", khoa: "don_hang_id", bucket: "ho-so-don", thuMuc: (id: number) => `${id}/${loai}`, file: "25-bao-gia-phieu-giao-hang.sql", trang: "don_hang" as const };
}

type DangTai = { ten: string; trangThai: "dang" | "xong" | "loi"; ghiChu?: string };

type Ve = { bat: boolean; url?: string; thuMuc?: string | null; han?: number; ve?: string; loi?: string };

function docBase64(f: Blob): Promise<string> {
  return new Promise((ok, loi) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => loi(r.error);
    r.readAsDataURL(f);
  });
}

/** Gửi file thẳng tới script Google Drive của công ty (vé do server cấp). Trả link file trên Drive. */
async function guiLenDrive(ve: Ve, ten: string, f: File): Promise<string> {
  const data = await docBase64(f);
  // body dạng chuỗi => text/plain, không bị chặn CORS khi gọi Apps Script
  const r = await fetch(ve.url!, {
    method: "POST",
    body: JSON.stringify({ ve: ve.ve, han: ve.han, thuMuc: ve.thuMuc, ten, mime: f.type || "application/octet-stream", data }),
  });
  const j = (await r.json().catch(() => null)) as { ok?: boolean; url?: string; loi?: string } | null;
  if (!j?.ok || !j.url) throw new Error(j?.loi || "Script Google Drive không phản hồi");
  return j.url;
}

/** Ô trong bảng đơn hàng: số file + dấu có link, bấm để mở cửa sổ hồ sơ */
export function NutHoSo({ soTep, coLink, onClick, ten }: { soTep: number; coLink: boolean; onClick: () => void; ten: string }) {
  const co = soTep > 0 || coLink;
  return (
    <button
      onClick={onClick}
      title={co ? `${ten}: ${soTep} file${coLink ? " · có link thư mục" : ""}` : `Thêm ${ten.toLowerCase()}`}
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold",
        soTep > 0
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : coLink
            ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
            : "border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-600",
      )}
    >
      {soTep > 0 ? <Paperclip size={13} /> : coLink ? <FolderOpen size={13} /> : <Upload size={13} />}
      {soTep > 0 ? `${soTep} file` : coLink ? "Link" : "Thêm"}
    </button>
  );
}

/** Cửa sổ hồ sơ của 1 đơn: link thư mục Drive / OneDrive + thả / dán file */
export function HoSoModal({ doiTuong: don, loai, onClose, onDoi }: { doiTuong: DoiTuongHoSo | null; loai: LoaiHoSo; onClose: () => void; onDoi: () => void }) {
  const { toi, co, dm } = useApp();
  const ten = TEN_HO_SO[loai];
  const ch = cauHinh(loai);
  const BUCKET = ch.bucket;
  // catalogue: chỉ người được thêm / sửa sản phẩm mới sửa link, thêm file; đơn hàng: ai xem được đơn là được
  const duocThem = loai !== "catalogue" || co("san_pham", "them") || co("san_pham", "sua");
  const [link, setLink] = useState("");
  const [linkDaLuu, setLinkDaLuu] = useState("");
  const [teps, setTeps] = useState<TepDonHang[] | null>(null);
  const [dangTai, setDangTai] = useState<DangTai[]>([]);
  const [keo, setKeo] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [driveBat, setDriveBat] = useState<boolean | null>(null);
  const chon = useRef<HTMLInputElement>(null);
  const daDoi = useRef(false);

  const tenNguoi = (id: string | null) => dm.nhanVien.find((n) => n.id === id)?.ho_ten ?? "";

  const taiDs = useCallback(async () => {
    if (!don) return;
    let r = supabase().from(ch.bang).select("*").eq(ch.khoa, don.id);
    if (loai !== "catalogue") r = r.eq("loai", loai);
    const { data, error } = await r.order("created_at", { ascending: false });
    if (error) setLoi(error.message.includes(ch.bang) ? `Chưa tạo bảng hồ sơ. Hãy chạy file nâng cấp ${ch.file} trong Supabase.` : loiDeHieu(error));
    setTeps((data ?? []) as TepDonHang[]);
  }, [don, loai, ch.bang, ch.khoa, ch.file]);

  useEffect(() => {
    if (!don) return;
    setLink(don.link ?? "");
    setLinkDaLuu(don.link ?? "");
    setTeps(null);
    setDangTai([]);
    setLoi(null);
    daDoi.current = false;
    taiDs();
  }, [don, taiDs]);

  // link Drive: hỏi server đã cài script Google Drive chưa, để ghi chú cho đúng
  useEffect(() => {
    if (!don || !idThuMucDrive(linkDaLuu)) return;
    let huy = false;
    fetch("/api/drive-ve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: don.id, loai }) })
      .then((r) => r.json())
      .then((v: Ve) => !huy && setDriveBat(!!v.bat))
      .catch(() => {});
    return () => {
      huy = true;
    };
  }, [don, loai, linkDaLuu]);

  const dong = useCallback(() => {
    if (daDoi.current) onDoi();
    onClose();
  }, [onClose, onDoi]);

  async function luuLink(): Promise<boolean> {
    if (!don) return false;
    const { error } =
      loai === "catalogue"
        ? await supabase().rpc("luu_link_catalogue", { p_san_pham_id: don.id, p_link: chuanLink(link) })
        : await supabase().rpc("luu_link_ho_so", { p_don_hang_id: don.id, p_loai: loai, p_link: chuanLink(link) });
    if (error) {
      setLoi(loiDeHieu(error));
      return false;
    }
    setLink(chuanLink(link));
    setLinkDaLuu(chuanLink(link));
    daDoi.current = true;
    return true;
  }

  async function layVe(): Promise<Ve> {
    if (!don || !idThuMucDrive(linkDaLuu)) return { bat: false };
    try {
      const r = await fetch("/api/drive-ve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: don.id, loai }) });
      const v = (await r.json()) as Ve;
      setDriveBat(v.bat);
      return v;
    } catch {
      return { bat: false };
    }
  }

  async function taiLen(ds: File[]) {
    if (!don || !ds.length) return;
    setLoi(null);
    // link vừa sửa mà chưa bấm Lưu thì lưu luôn, để file vào đúng thư mục
    if (link.trim() !== linkDaLuu && !(await luuLink())) return;
    const ve = await layVe();
    const db = supabase();
    for (const goc of ds) {
      // ảnh chụp màn hình dán vào thường tên "image.png": đặt lại tên dễ tìm
      const tenF = /^image\.(png|jpe?g|gif|webp)$/i.test(goc.name)
        ? `${don.ma} ${ten} ${new Date().toLocaleString("sv-SE").replace(/[: ]/g, "-")}.${goc.name.split(".").pop()}`
        : goc.name;
      const f = tenF === goc.name ? goc : new File([goc], ten, { type: goc.type });
      const capNhat = (p: Partial<DangTai>) => setDangTai((cu) => cu.map((x) => (x.ten === tenF ? { ...x, ...p } : x)));
      setDangTai((cu) => [...cu.filter((x) => x.ten !== tenF), { ten: tenF, trangThai: "dang" }]);
      if (f.size > TOI_DA) {
        capNhat({ trangThai: "loi", ghiChu: "File quá 50 MB" });
        continue;
      }
      try {
        const path = `${ch.thuMuc(don.id)}/${Date.now()}-${tenFileLuu(tenF)}`;
        const up = await db.storage.from(BUCKET).upload(path, f, { contentType: f.type || "application/octet-stream" });
        if (up.error) {
          if (/bucket not found/i.test(up.error.message)) throw new Error(`Chưa tạo kho hồ sơ. Hãy chạy file nâng cấp ${ch.file} trong Supabase.`);
          throw up.error;
        }
        let driveUrl: string | null = null;
        let ghiChu: string | undefined;
        if (ve.bat && ve.thuMuc && ve.ve) {
          try {
            driveUrl = await guiLenDrive(ve, `${don.ma} - ${tenF}`, f);
          } catch (e) {
            ghiChu = `Đã lưu trong app, chưa chép được sang Drive: ${(e as Error).message}`;
          }
        }
        const { error } = await db.from(ch.bang).insert({
          [ch.khoa]: don.id,
          ...(loai === "catalogue" ? {} : { loai }),
          ten_file: tenF,
          kich_thuoc: f.size,
          mime: f.type || null,
          storage_path: path,
          drive_url: driveUrl,
          nguoi_tai_id: toi.id,
        });
        if (error) {
          void db.storage.from(BUCKET).remove([path]);
          throw error;
        }
        daDoi.current = true;
        capNhat({ trangThai: ghiChu ? "loi" : "xong", ghiChu: ghiChu ?? (driveUrl ? "Đã lưu vào app và Google Drive" : "Đã lưu vào app") });
      } catch (e) {
        capNhat({ trangThai: "loi", ghiChu: loiDeHieu(e) });
      }
    }
    taiDs();
  }

  // Ctrl+V dán file / ảnh chụp màn hình khi cửa sổ đang mở (trừ khi đang gõ trong ô link)
  const taiLenRef = useRef(taiLen);
  useEffect(() => {
    taiLenRef.current = taiLen;
  });
  useEffect(() => {
    if (!don || !duocThem) return;
    const h = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (!files.length) return;
      e.preventDefault();
      taiLenRef.current(files);
    };
    window.addEventListener("paste", h);
    return () => window.removeEventListener("paste", h);
  }, [don, duocThem]);

  async function mo(t: TepDonHang) {
    if (t.drive_url) return window.open(t.drive_url, "_blank", "noopener");
    if (!t.storage_path) return;
    const w = window.open("", "_blank");
    const { data, error } = await supabase().storage.from(BUCKET).createSignedUrl(t.storage_path, 3600);
    if (error || !data) {
      w?.close();
      return setLoi(loiDeHieu(error));
    }
    if (w) w.location.href = data.signedUrl;
  }

  async function taiVe(t: TepDonHang) {
    if (!t.storage_path) return;
    const { data, error } = await supabase().storage.from(BUCKET).createSignedUrl(t.storage_path, 600, { download: t.ten_file });
    if (error || !data) return setLoi(loiDeHieu(error));
    window.location.href = data.signedUrl;
  }

  async function xoa(t: TepDonHang) {
    if (!confirm(`Xóa file "${t.ten_file}" khỏi app?${t.drive_url ? "\n\nBản trên Google Drive vẫn giữ nguyên." : ""}`)) return;
    const db = supabase();
    const { error } = await db.from(ch.bang).delete().eq("id", t.id);
    if (error) return setLoi(loiDeHieu(error));
    if (t.storage_path) void db.storage.from(BUCKET).remove([t.storage_path]);
    daDoi.current = true;
    taiDs();
  }

  const kieuLink = loaiLink(linkDaLuu);
  const thuMucDrive = idThuMucDrive(linkDaLuu);

  return (
    <Modal open={!!don} onClose={dong} icon={loai === "giao_hang" ? Paperclip : FileText} title={ten} ma={don?.ma}
      footer={<Button variant="outline" onClick={dong}>Đóng</Button>}
    >
      <div className="space-y-4">
        <ErrorBox msg={loi} />

        <div>
          <div className="mb-1 text-sm font-semibold text-slate-700">{loai === "catalogue" ? "Link catalogue hoặc thư mục Google Drive / OneDrive" : "Link thư mục Google Drive / OneDrive"}</div>
          <div className="flex gap-2">
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && duocThem && luuLink()}
              readOnly={!duocThem}
              placeholder={duocThem ? "Dán link thư mục, VD: https://drive.google.com/drive/folders/..." : "Chưa có link"}
            />
            {duocThem && <Button variant="navy" onClick={luuLink} disabled={link.trim() === linkDaLuu}>Lưu</Button>}
            {linkDaLuu && (
              <a href={chuanLink(linkDaLuu)} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-700 hover:bg-blue-100" title="Mở link">
                <ExternalLink size={14} /> Mở
              </a>
            )}
          </div>
          {duocThem && <p className="mt-1 text-xs text-slate-500">
            {kieuLink === "drive" && !thuMucDrive
              ? "Link này là 1 file, không phải thư mục: bấm Mở vẫn xem được. Muốn app tự chép file vào Drive thì dán link thư mục."
              : kieuLink === "drive" && driveBat === false
                ? "Chưa cài script Google Drive cho app nên file chỉ lưu trong app. Xem hướng dẫn cài trong docs/HUONG_DAN_GOOGLE_DRIVE.md."
                : kieuLink === "drive" && driveBat
                  ? "File thả vào sẽ lưu trong app và tự chép vào thư mục Drive này."
                  : kieuLink === "drive"
                    ? `File thả vào luôn được lưu trong app, gắn với ${loai === "catalogue" ? "sản phẩm" : "đơn"} này.`
                  : kieuLink === "onedrive"
                    ? "OneDrive: app lưu link để bấm mở. File thả vào được lưu trong app (chưa tự chép sang OneDrive)."
                    : `File thả vào luôn được lưu trong app, gắn với ${loai === "catalogue" ? "sản phẩm" : "đơn"} này.`}
          </p>}
        </div>

        {duocThem && <div
          onDragOver={(e) => {
            e.preventDefault();
            setKeo(true);
          }}
          onDragLeave={() => setKeo(false)}
          onDrop={(e) => {
            e.preventDefault();
            setKeo(false);
            taiLen(Array.from(e.dataTransfer.files));
          }}
          onClick={() => chon.current?.click()}
          className={cx(
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-8 text-center transition",
            keo ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40",
          )}
        >
          <Upload size={28} className={keo ? "text-blue-600" : "text-slate-400"} />
          <div className="text-sm font-semibold text-slate-700">Kéo thả file vào đây, hoặc bấm để chọn file</div>
          <div className="text-xs text-slate-500">Có thể dán (Ctrl+V) ảnh chụp màn hình hoặc file đã copy · PDF, ảnh, Excel, Word... tối đa 50 MB/file</div>
          <input
            ref={chon}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              taiLen(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </div>}

        {dangTai.length > 0 && (
          <ul className="space-y-1 text-sm">
            {dangTai.map((x) => (
              <li key={x.ten} className="flex items-start gap-2">
                {x.trangThai === "dang" ? (
                  <Loader2 size={15} className="mt-0.5 shrink-0 animate-spin text-blue-600" />
                ) : x.trangThai === "xong" ? (
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-green-600" />
                ) : (
                  <TriangleAlert size={15} className="mt-0.5 shrink-0 text-amber-600" />
                )}
                <span className="min-w-0">
                  <span className="font-medium">{x.ten}</span>
                  {x.ghiChu && <span className={cx("ml-1.5 text-xs", x.trangThai === "loi" ? "text-amber-700" : "text-slate-500")}>{x.ghiChu}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div>
          <div className="mb-1.5 text-sm font-semibold text-slate-700">File đã lưu {teps && teps.length > 0 && <span className="font-normal text-slate-500">({teps.length})</span>}</div>
          {!teps ? (
            <div className="text-sm text-slate-400">Đang tải...</div>
          ) : teps.length === 0 ? (
            <div className="rounded-lg border border-slate-200 px-3 py-3 text-sm text-slate-400">Chưa có file nào.</div>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {teps.map((t) => (
                <li key={t.id} className="flex items-center gap-2 px-3 py-2">
                  <FileText size={16} className="shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <button onClick={() => mo(t)} className="block max-w-full truncate text-left text-sm font-medium text-blue-700 hover:underline" title={t.ten_file}>
                      {t.ten_file}
                    </button>
                    <div className="text-xs text-slate-500">
                      {[fmtDungLuong(t.kich_thuoc), tenNguoi(t.nguoi_tai_id), new Date(t.created_at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })].filter(Boolean).join(" · ")}
                      {t.drive_url && <span className="ml-1.5 rounded bg-green-50 px-1.5 py-0.5 font-semibold text-green-700">Drive</span>}
                    </div>
                  </div>
                  {t.storage_path && (
                    <button onClick={() => taiVe(t)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Tải về">
                      <Upload size={15} className="rotate-180" />
                    </button>
                  )}
                  {(t.nguoi_tai_id === toi.id || co(ch.trang, "xoa")) && (
                    <button onClick={() => xoa(t)} className="rounded p-1.5 text-red-500 hover:bg-red-50" title="Xóa file">
                      <Trash2 size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
