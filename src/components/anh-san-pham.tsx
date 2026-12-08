"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ClipboardPaste, ImagePlus, Trash2, Upload } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import { tenFileAnh, thuNhoAnh } from "@/lib/image";
import type { SanPham } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, ErrorBox, Modal } from "@/components/ui";

const BUCKET = "san-pham";

/** Đường dẫn trong bucket từ URL công khai (để xóa file cũ) */
function duongDan(url: string | null) {
  const m = url?.match(/\/storage\/v1\/object\/public\/san-pham\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Xem / đổi ảnh sản phẩm.
 * Cách thêm ảnh: chụp vùng màn hình (Win+Shift+S / Snipping Tool) rồi Ctrl+V,
 * kéo thả file, chọn file, hoặc chụp bằng camera điện thoại.
 */
export function AnhSanPhamModal({ sp, onClose }: { sp: SanPham | null; onClose: () => void }) {
  const { taiLaiDanhMuc } = useApp();
  const [xemTruoc, setXemTruoc] = useState<{ blob: Blob; url: string } | null>(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [keo, setKeo] = useState(false);
  const chonFile = useRef<HTMLInputElement>(null);
  const chupCam = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setXemTruoc(null);
    setLoi(null);
  }, [sp?.id]);

  async function nhanAnh(file: File | Blob | null | undefined) {
    if (!file || !file.type.startsWith("image/")) return setLoi("Không thấy ảnh. Hãy chụp vùng màn hình rồi bấm Ctrl+V, hoặc chọn file ảnh.");
    setLoi(null);
    try {
      const f = file instanceof File ? file : new File([file], "anh.png", { type: file.type });
      const blob = await thuNhoAnh(f, 1000, 0.85);
      setXemTruoc((cu) => {
        if (cu) URL.revokeObjectURL(cu.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
    } catch (e) {
      setLoi(loiDeHieu(e));
    }
  }

  // Ctrl+V khi hộp đang mở
  useEffect(() => {
    if (!sp) return;
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      if (item) {
        e.preventDefault();
        nhanAnh(item.getAsFile());
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [sp]);

  async function dan() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const t = it.types.find((x) => x.startsWith("image/"));
        if (t) return nhanAnh(await it.getType(t));
      }
      setLoi("Bộ nhớ tạm chưa có ảnh. Bấm Win+Shift+S để chụp vùng màn hình trước.");
    } catch {
      setLoi("Trình duyệt chưa cho đọc bộ nhớ tạm. Hãy bấm Ctrl+V ngay trong hộp này.");
    }
  }

  async function luu() {
    if (!sp || !xemTruoc) return;
    setDang(true);
    setLoi(null);
    try {
      const db = supabase();
      const path = `${sp.id}/${tenFileAnh()}`;
      const up = await db.storage.from(BUCKET).upload(path, xemTruoc.blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      const { error } = await db.from("san_pham").update({ hinh_anh: url }).eq("id", sp.id);
      if (error) throw error;
      const cu = duongDan(sp.hinh_anh);
      if (cu) await db.storage.from(BUCKET).remove([cu]);
      await taiLaiDanhMuc();
      onClose();
    } catch (e) {
      const m = loiDeHieu(e);
      setLoi(/bucket not found/i.test(m) ? "Chưa tạo kho ảnh sản phẩm. Hãy chạy file nâng cấp 02-anh-san-pham.sql trong Supabase." : m);
    } finally {
      setDang(false);
    }
  }

  async function xoaAnh() {
    if (!sp?.hinh_anh || !confirm("Xóa ảnh của sản phẩm này?")) return;
    setDang(true);
    const db = supabase();
    const { error } = await db.from("san_pham").update({ hinh_anh: null }).eq("id", sp.id);
    const cu = duongDan(sp.hinh_anh);
    if (!error && cu) await db.storage.from(BUCKET).remove([cu]);
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    await taiLaiDanhMuc();
    onClose();
  }

  const anh = xemTruoc?.url ?? (sp?.hinh_anh && /^https?:/.test(sp.hinh_anh) ? sp.hinh_anh : null);

  return (
    <Modal
      open={!!sp}
      onClose={onClose}
      title={sp ? `Ảnh ${sp.ma_sp}` : "Ảnh sản phẩm"}
      footer={
        <>
          {sp?.hinh_anh && !xemTruoc && (
            <Button variant="danger" className="mr-auto" onClick={xoaAnh} disabled={dang}>
              <Trash2 size={14} /> Xóa ảnh
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          {xemTruoc && <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu ảnh"}</Button>}
        </>
      }
    >
      <div className="space-y-3">
        <div className="line-clamp-2 text-sm font-semibold text-slate-800">{sp?.ten_sp}</div>
        <div
          onDragOver={(e) => { e.preventDefault(); setKeo(true); }}
          onDragLeave={() => setKeo(false)}
          onDrop={(e) => { e.preventDefault(); setKeo(false); nhanAnh(e.dataTransfer.files[0]); }}
          className={`flex min-h-[260px] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed ${keo ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-slate-50"}`}
        >
          {anh ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={anh} alt={sp?.ten_sp ?? ""} className="max-h-[60vh] w-full object-contain" />
          ) : (
            <div className="px-6 py-8 text-center text-sm text-slate-500">
              <ImagePlus size={36} className="mx-auto mb-2 text-slate-300" />
              <div className="font-semibold text-slate-700">Chưa có ảnh</div>
              <div className="mt-1">
                Bấm <b>Win + Shift + S</b> để chụp vùng màn hình (catalogue, báo giá, web NCC...),
                <br />rồi bấm <b>Ctrl + V</b> vào đây. Hoặc kéo thả file ảnh vào khung này.
              </div>
            </div>
          )}
        </div>
        {xemTruoc && <div className="text-center text-xs font-semibold text-orange-600">Ảnh mới chưa lưu. Bấm “Lưu ảnh” để lưu.</div>}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" size="sm" onClick={dan}><ClipboardPaste size={14} /> Dán ảnh đã chụp (Ctrl+V)</Button>
          <Button variant="outline" size="sm" onClick={() => chonFile.current?.click()}><Upload size={14} /> Chọn file</Button>
          <Button variant="outline" size="sm" onClick={() => chupCam.current?.click()}><Camera size={14} /> Chụp bằng điện thoại</Button>
        </div>
        <input ref={chonFile} type="file" accept="image/*" hidden onChange={(e) => { nhanAnh(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={chupCam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { nhanAnh(e.target.files?.[0]); e.target.value = ""; }} />
        <ErrorBox msg={loi} />
      </div>
    </Modal>
  );
}
