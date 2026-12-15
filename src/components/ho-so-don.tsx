"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, FileText, FolderOpen, Loader2, Paperclip, Trash2, TriangleAlert, Upload } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import { chuanLink } from "@/lib/hop-dong";
import { fmtDungLuong, idFileDrive, idThuMucDrive, KHOA_CAI_DAT, loaiLink, TEN_HO_SO, type LoaiHoSo, type TepDonHang } from "@/lib/ho-so";
import { useApp } from "./app-context";
import { Button, cx, ErrorBox, Input, Modal } from "./ui";

const TOI_DA = 45 * 1024 * 1024; // giới hạn gửi qua script Google (~50 MB sau khi mã hóa)
const KHO_CU = "ho-so-don"; // file tải lên trước đây (trên Supabase), chỉ còn để xem / xóa

/** Đơn hàng (Báo giá / Hợp đồng / Biên bản giao nhận) hoặc sản phẩm (Catalogue). ma: số đơn / mã SKU */
export type DoiTuongHoSo = { id: number; ma: string; link: string | null };

/** Bảng ghi danh sách file theo loại hồ sơ */
function cauHinh(loai: LoaiHoSo) {
  return loai === "catalogue"
    ? { bang: "tep_san_pham", khoa: "san_pham_id", trang: "san_pham" as const }
    : { bang: "tep_don_hang", khoa: "don_hang_id", trang: "don_hang" as const };
}

type DangTai = { ten: string; trangThai: "dang" | "xong" | "loi"; ghiChu?: string };

type Ve = { bat: boolean; url?: string; thuMuc?: string | null; thuMucCon?: string; han?: number; ve?: string; loi?: string };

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
    body: JSON.stringify({ ve: ve.ve, han: ve.han, thuMuc: ve.thuMuc, thuMucCon: ve.thuMucCon ?? "", ten, mime: f.type || "application/octet-stream", data }),
  });
  const j = (await r.json().catch(() => null)) as { ok?: boolean; url?: string; loi?: string } | null;
  if (!j?.ok || !j.url) throw new Error(j?.loi || "Script Google Drive không phản hồi");
  return j.url;
}

/** Ô trong bảng: số file + dấu có link, bấm để mở */
export function NutHoSo({ soTep, coLink, onClick, ten, nhacThieu }: { soTep: number; coLink: boolean; onClick: () => void; ten: string; nhacThieu?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={soTep > 0 ? `${ten}: ${soTep} file, bấm để xem` : coLink ? `${ten}: có link` : nhacThieu ? `Đơn cần ${ten.toLowerCase()} nhưng chưa có` : `Thêm ${ten.toLowerCase()}`}
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold",
        soTep > 0
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : coLink
            ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
            : nhacThieu
              ? "border-dashed border-amber-400 text-amber-600 hover:bg-amber-50"
              : "border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-600",
      )}
    >
      {soTep > 0 ? <Paperclip size={13} /> : coLink ? <FolderOpen size={13} /> : <Upload size={13} />}
      {soTep > 0 ? `${soTep} file` : coLink ? "Link" : nhacThieu ? "Chưa có" : "Thêm"}
    </button>
  );
}

/** Link xem trước của file trên Drive */
function linkXemDrive(t: TepDonHang) {
  const id = idFileDrive(t.drive_url);
  return id ? `https://drive.google.com/file/d/${id}/preview` : t.drive_url;
}

/**
 * Cửa sổ hồ sơ. File chỉ lưu trên Google Drive (không lưu trên Supabase).
 * xemNgay: đã có file thì mở thẳng file (xem trước), bấm "Thêm / quản lý file" mới ra phần link + vùng thả file.
 */
export function HoSoModal({ doiTuong: don, loai, onClose, onDoi, xemNgay }: { doiTuong: DoiTuongHoSo | null; loai: LoaiHoSo; onClose: () => void; onDoi: () => void; xemNgay?: boolean }) {
  const { toi, co, dm, laAdmin } = useApp();
  const ten = TEN_HO_SO[loai];
  const ch = cauHinh(loai);
  // catalogue: chỉ người được thêm / sửa sản phẩm mới sửa link, thêm file; đơn hàng: ai xem được đơn là được
  const duocThem = loai !== "catalogue" || co("san_pham", "them") || co("san_pham", "sua");
  const [link, setLink] = useState("");
  const [linkDaLuu, setLinkDaLuu] = useState("");
  const [macDinh, setMacDinh] = useState<string | null>(null); // link thư mục chung trong Cài đặt
  const [teps, setTeps] = useState<TepDonHang[] | null>(null);
  const [dangTai, setDangTai] = useState<DangTai[]>([]);
  const [keo, setKeo] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [driveBat, setDriveBat] = useState<boolean | null>(null);
  const [xem, setXem] = useState<TepDonHang | null>(null); // file đang xem trước
  const [xemUrl, setXemUrl] = useState<string | null>(null);
  const chon = useRef<HTMLInputElement>(null);
  const daDoi = useRef(false);
  const daMoNgay = useRef(false);

  const tenNguoi = (id: string | null) => dm.nhanVien.find((n) => n.id === id)?.ho_ten ?? "";

  const taiDs = useCallback(async () => {
    if (!don) return;
    let r = supabase().from(ch.bang).select("*").eq(ch.khoa, don.id);
    if (loai !== "catalogue") r = r.eq("loai", loai);
    const { data, error } = await r.order("created_at", { ascending: false });
    if (error) setLoi(error.message.includes(ch.bang) ? "Chưa cập nhật database. Hãy chạy file nâng cấp 26-cai-dat-link-ho-so.sql trong Supabase." : loiDeHieu(error));
    setTeps((data ?? []) as TepDonHang[]);
  }, [don, loai, ch.bang, ch.khoa]);

  useEffect(() => {
    if (!don) return;
    setLink(don.link ?? "");
    setLinkDaLuu(don.link ?? "");
    setTeps(null);
    setDangTai([]);
    setLoi(null);
    setXem(null);
    daDoi.current = false;
    daMoNgay.current = false;
    taiDs();
    let huy = false;
    supabase()
      .from("cai_dat")
      .select("gia_tri")
      .eq("khoa", KHOA_CAI_DAT[loai])
      .maybeSingle()
      .then(({ data }) => !huy && setMacDinh(data?.gia_tri ?? null));
    fetch("/api/drive-ve")
      .then((r) => r.json())
      .then((v: Ve) => !huy && setDriveBat(!!v.bat))
      .catch(() => {});
    return () => {
      huy = true;
    };
  }, [don, loai, taiDs]);

  // mở cửa sổ từ ô "N file": hiện luôn file mới nhất
  useEffect(() => {
    if (!xemNgay || daMoNgay.current || !teps) return;
    daMoNgay.current = true;
    if (teps.length) setXem(teps[0]);
  }, [xemNgay, teps]);

  // link xem trước
  useEffect(() => {
    setXemUrl(null);
    if (!xem) return;
    if (xem.drive_url) {
      setXemUrl(linkXemDrive(xem));
      return;
    }
    if (!xem.storage_path) return;
    let huy = false;
    supabase()
      .storage.from(KHO_CU)
      .createSignedUrl(xem.storage_path, 3600)
      .then(({ data, error }) => {
        if (huy) return;
        if (error || !data) setLoi(loiDeHieu(error));
        else setXemUrl(data.signedUrl);
      });
    return () => {
      huy = true;
    };
  }, [xem]);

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

  async function taiLen(ds: File[]) {
    if (!don || !ds.length) return;
    setLoi(null);
    // link vừa sửa mà chưa bấm Lưu thì lưu luôn, để file vào đúng thư mục
    if (link.trim() !== linkDaLuu && !(await luuLink())) return;
    let ve: Ve;
    try {
      const r = await fetch("/api/drive-ve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: don.id, loai }) });
      ve = (await r.json()) as Ve;
    } catch {
      return setLoi("Không kết nối được máy chủ, hãy thử lại.");
    }
    if (ve.loi) return setLoi(ve.loi);
    if (!ve.bat) return setLoi("Chưa cài script Google Drive cho app nên chưa lưu file được. Admin xem mục 12. Cài đặt.");
    if (!ve.thuMuc) return setLoi(`Chưa có thư mục Google Drive để lưu: dán link thư mục ở trên, hoặc admin đặt link ${ten} trong mục 12. Cài đặt.`);
    const db = supabase();
    for (const goc of ds) {
      // ảnh chụp màn hình dán vào thường tên "image.png": đặt lại tên dễ tìm
      const tenF = /^image\.(png|jpe?g|gif|webp)$/i.test(goc.name)
        ? `${ten} ${new Date().toLocaleString("sv-SE").replace(/[: ]/g, "-")}.${goc.name.split(".").pop()}`
        : goc.name;
      const capNhat = (p: Partial<DangTai>) => setDangTai((cu) => cu.map((x) => (x.ten === tenF ? { ...x, ...p } : x)));
      setDangTai((cu) => [...cu.filter((x) => x.ten !== tenF), { ten: tenF, trangThai: "dang" }]);
      if (goc.size > TOI_DA) {
        capNhat({ trangThai: "loi", ghiChu: "File quá 45 MB, hãy tải thẳng lên Drive" });
        continue;
      }
      try {
        const driveUrl = await guiLenDrive(ve, `${don.ma} - ${tenF}`, goc);
        const { error } = await db.from(ch.bang).insert({
          [ch.khoa]: don.id,
          ...(loai === "catalogue" ? {} : { loai }),
          ten_file: tenF,
          kich_thuoc: goc.size,
          mime: goc.type || null,
          drive_url: driveUrl,
          nguoi_tai_id: toi.id,
        });
        if (error) throw error;
        daDoi.current = true;
        capNhat({ trangThai: "xong", ghiChu: "Đã lưu vào Google Drive" });
      } catch (e) {
        capNhat({ trangThai: "loi", ghiChu: loiDeHieu(e) });
      }
    }
    taiDs();
  }

  // Ctrl+V dán file / ảnh chụp màn hình khi cửa sổ đang mở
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

  async function taiVe(t: TepDonHang) {
    if (t.drive_url) {
      const id = idFileDrive(t.drive_url);
      window.open(id ? `https://drive.google.com/uc?export=download&id=${id}` : t.drive_url, "_blank", "noopener");
      return;
    }
    if (!t.storage_path) return;
    const { data, error } = await supabase().storage.from(KHO_CU).createSignedUrl(t.storage_path, 600, { download: t.ten_file });
    if (error || !data) return setLoi(loiDeHieu(error));
    window.location.href = data.signedUrl;
  }

  async function xoa(t: TepDonHang) {
    if (!confirm(`Xóa file "${t.ten_file}"?${t.drive_url ? "\n\nFile trên Google Drive sẽ vào Thùng rác của Drive (khôi phục được trong 30 ngày)." : ""}`)) return;
    setLoi(null);
    // xóa trên Drive trước (qua script, vé do server cấp); script bản cũ chưa có chức năng xóa thì vẫn bỏ khỏi app và báo
    let canhBao: string | null = null;
    if (t.drive_url) {
      try {
        const r = await fetch("/api/drive-ve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ xoa_tep: t.id, loai }) });
        const v = (await r.json()) as { bat?: boolean; url?: string; idFile?: string | null; han?: number; ve?: string; loi?: string };
        if (v.loi) return setLoi(v.loi);
        if (v.bat && v.idFile && v.url) {
          const kq = await fetch(v.url, { method: "POST", body: JSON.stringify({ xoa: v.idFile, han: v.han, ve: v.ve }) });
          const j = (await kq.json().catch(() => null)) as { ok?: boolean; loi?: string } | null;
          if (!j?.ok) canhBao = `Đã bỏ khỏi app nhưng chưa xóa được trên Drive (${j?.loi || "script không phản hồi"}). Hãy cập nhật script Google bản mới, hoặc xóa tay trên Drive.`;
        }
      } catch {
        canhBao = "Đã bỏ khỏi app nhưng chưa xóa được trên Drive. Hãy xóa tay trên Drive.";
      }
    }
    const db = supabase();
    const { error } = await db.from(ch.bang).delete().eq("id", t.id);
    if (error) return setLoi(loiDeHieu(error));
    if (t.storage_path) void db.storage.from(KHO_CU).remove([t.storage_path]);
    daDoi.current = true;
    // đang xem file vừa xóa: chuyển sang file kế tiếp, hết file thì về phần thả file
    if (xem?.id === t.id) setXem(teps?.find((x) => x.id !== t.id) ?? null);
    if (canhBao) setLoi(canhBao);
    taiDs();
  }

  const kieuLink = loaiLink(linkDaLuu);
  const thuMucRieng = idThuMucDrive(linkDaLuu);
  const thuMucChung = idThuMucDrive(macDinh);
  let ghiChu: React.ReactNode = "";
  let canhBao = false;
  if (driveBat === false) {
    canhBao = true;
    ghiChu = <>Chưa cài script Google Drive nên chưa lưu file được. {laAdmin ? <Link href="/cai-dat" className="font-semibold underline">Mở Cài đặt</Link> : "Nhờ admin cài trong mục 12. Cài đặt."}</>;
  } else if (thuMucRieng) {
    ghiChu = "File thả vào sẽ lưu thẳng vào thư mục Drive ở link trên.";
  } else if (thuMucChung) {
    ghiChu =
      (kieuLink ? "Link trên không phải thư mục Google Drive (bấm Mở vẫn xem được). " : "") +
      (loai === "catalogue" ? "File thả vào sẽ lưu vào thư mục Catalogue chung (mục 12. Cài đặt)." : `File thả vào sẽ lưu vào thư mục ${ten} chung (mục 12. Cài đặt), trong thư mục con ${don?.ma ?? ""}.`);
  } else if (driveBat) {
    canhBao = true;
    ghiChu = `Chưa có thư mục Google Drive để lưu: dán link thư mục ở trên, hoặc admin đặt link ${ten} trong mục 12. Cài đặt.`;
  }

  return (
    <Modal open={!!don} onClose={dong} icon={loai === "giao_hang" ? Paperclip : FileText} title={ten} ma={don?.ma} wide={!!xem}
      footer={
        xem ? (
          <>
            <div className="mr-auto flex gap-2">
              <Button variant="outline" onClick={() => setXem(null)}>
                <Upload size={14} /> {duocThem ? "Thêm / quản lý file" : "Danh sách file"}
              </Button>
              {(xem.nguoi_tai_id === toi.id || co(ch.trang, "xoa")) && (
                <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => xoa(xem)}>
                  <Trash2 size={14} /> Xóa file này
                </Button>
              )}
            </div>
            {xem.drive_url && (
              <a href={xem.drive_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                <ExternalLink size={14} /> Mở trên Drive
              </a>
            )}
            <Button variant="outline" onClick={() => taiVe(xem)}><Upload size={14} className="rotate-180" /> Tải về</Button>
            <Button variant="outline" onClick={dong}>Đóng</Button>
          </>
        ) : (
          <Button variant="outline" onClick={dong}>Đóng</Button>
        )
      }
    >
      {xem ? (
        <div className="space-y-2">
          <ErrorBox msg={loi} />
          {teps && teps.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {teps.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setXem(t)}
                  title={t.ten_file}
                  className={cx(
                    "inline-flex max-w-[260px] shrink-0 items-center gap-1 truncate rounded-md border px-2.5 py-1 text-xs font-semibold",
                    t.id === xem.id ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <FileText size={13} className="shrink-0" /> <span className="truncate">{t.ten_file}</span>
                </button>
              ))}
            </div>
          )}
          <div className="truncate text-sm font-semibold text-slate-800" title={xem.ten_file}>
            {xem.ten_file}
            <span className="ml-2 text-xs font-normal text-slate-500">
              {[fmtDungLuong(xem.kich_thuoc), tenNguoi(xem.nguoi_tai_id), new Date(xem.created_at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })].filter(Boolean).join(" · ")}
            </span>
          </div>
          <div className="flex h-[70vh] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {!xemUrl ? <Loader2 size={24} className="animate-spin text-slate-400" /> : <iframe src={xemUrl} title={xem.ten_file} className="h-full w-full bg-white" allow="autoplay" />}
          </div>
          {xem.drive_url && <p className="text-xs text-slate-500">Không hiện được file? Đăng nhập Google bằng tài khoản có quyền xem thư mục Drive này, hoặc bấm Mở trên Drive.</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <ErrorBox msg={loi} />

          <div>
            <div className="mb-1 text-sm font-semibold text-slate-700">
              {loai === "catalogue" ? "Link catalogue hoặc thư mục Google Drive riêng" : "Link thư mục Google Drive riêng cho đơn này"}
              {thuMucChung && <span className="ml-1 font-normal text-slate-400">(không bắt buộc)</span>}
            </div>
            <div className="flex gap-2">
              <Input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && duocThem && luuLink()}
                readOnly={!duocThem}
                placeholder={thuMucChung ? "Bỏ trống: dùng thư mục chung trong Cài đặt" : "Dán link thư mục, VD: https://drive.google.com/drive/folders/..."}
              />
              {duocThem && <Button variant="navy" onClick={luuLink} disabled={link.trim() === linkDaLuu}>Lưu</Button>}
              {(linkDaLuu || macDinh) && (
                <a
                  href={chuanLink(linkDaLuu || macDinh)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-700 hover:bg-blue-100"
                  title={linkDaLuu ? "Mở link" : "Mở thư mục chung trong Cài đặt"}
                >
                  <ExternalLink size={14} /> Mở
                </a>
              )}
            </div>
            {duocThem && ghiChu && <p className={cx("mt-1 text-xs", canhBao ? "text-amber-700" : "text-slate-500")}>{ghiChu}</p>}
          </div>

          {duocThem && (
            <div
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
              <div className="text-xs text-slate-500">Có thể dán (Ctrl+V) ảnh chụp màn hình hoặc file đã copy · File lưu trên Google Drive, tối đa 45 MB/file</div>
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
            </div>
          )}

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
                      <button onClick={() => setXem(t)} className="block max-w-full truncate text-left text-sm font-medium text-blue-700 hover:underline" title={t.ten_file}>
                        {t.ten_file}
                      </button>
                      <div className="text-xs text-slate-500">
                        {[fmtDungLuong(t.kich_thuoc), tenNguoi(t.nguoi_tai_id), new Date(t.created_at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })].filter(Boolean).join(" · ")}
                        {t.drive_url ? (
                          <span className="ml-1.5 rounded bg-green-50 px-1.5 py-0.5 font-semibold text-green-700">Drive</span>
                        ) : (
                          <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700" title="Tải lên trước khi chuyển sang chỉ lưu trên Drive. Nên tải về, thả lại để lên Drive rồi bỏ bản này.">Bản cũ trong app</span>
                        )}
                      </div>
                    </div>
                    <button onClick={() => taiVe(t)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Tải về">
                      <Upload size={15} className="rotate-180" />
                    </button>
                    {(t.nguoi_tai_id === toi.id || co(ch.trang, "xoa")) && (
                      <button onClick={() => xoa(t)} className="rounded p-1.5 text-red-500 hover:bg-red-50" title="Bỏ file khỏi danh sách">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
