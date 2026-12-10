"use client";

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Camera, Check, ClipboardPaste, Crop, Scissors, Upload, X } from "lucide-react";
import { loiDeHieu } from "@/lib/format";
import { thuNhoAnh } from "@/lib/image";
import { supabase } from "@/lib/supabase/client";
import { tenFileAnh } from "@/lib/image";
import { NutSnapCut } from "./snap-cut";
import { Button, cx } from "./ui";

const BUCKET = "san-pham";

/** Đường dẫn trong bucket từ URL công khai (để xóa file cũ) */
export function duongDanAnhSp(url: string | null | undefined) {
  const m = url?.match(/\/storage\/v1\/object\/public\/san-pham\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** Tải ảnh sản phẩm lên kho, ghi URL vào san_pham.hinh_anh, xóa ảnh cũ */
export async function luuAnhSanPham(spId: number, blob: Blob, cu: string | null | undefined) {
  const db = supabase();
  const path = `${spId}/${tenFileAnh()}`;
  const up = await db.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) {
    if (/bucket not found/i.test(up.error.message)) throw new Error("Chưa tạo kho ảnh sản phẩm. Hãy chạy file nâng cấp 02-anh-san-pham.sql trong Supabase.");
    throw up.error;
  }
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("san_pham").update({ hinh_anh: url }).eq("id", spId);
  if (error) throw error;
  const p = duongDanAnhSp(cu);
  if (p) void db.storage.from(BUCKET).remove([p]); // xóa ảnh cũ ở nền, không bắt chờ
  return url;
}

type Vung = { x: number; y: number; w: number; h: number }; // tỉ lệ 0..1 theo ảnh

async function catAnh(url: string, v: Vung): Promise<Blob> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const sx = Math.round(v.x * img.naturalWidth);
  const sy = Math.round(v.y * img.naturalHeight);
  const sw = Math.max(1, Math.round(v.w * img.naturalWidth));
  const sh = Math.max(1, Math.round(v.h * img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return new Promise((ok, loi) => c.toBlob((b) => (b ? ok(b) : loi(new Error("Không cắt được ảnh"))), "image/jpeg", 0.9));
}

/**
 * Khung ảnh dùng trong form: dán ảnh chụp màn hình (Ctrl+V), kéo thả, chọn file,
 * chụp bằng điện thoại, rồi kéo chuột trên ảnh để cắt đúng phần cần lấy.
 * Trả ảnh mới (đã thu nhỏ, chưa tải lên) qua onChange.
 */
export function KhungAnh({
  anhHienTai,
  onChange,
  batDan = true,
}: {
  /** URL ảnh đang có (nếu có) */
  anhHienTai?: string | null;
  /** ảnh mới chọn / đã cắt; null khi bỏ ảnh mới */
  onChange: (blob: Blob | null) => void;
  /** nghe Ctrl+V trên cả cửa sổ */
  batDan?: boolean;
}) {
  const [moi, setMoi] = useState<{ blob: Blob; url: string } | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [keo, setKeo] = useState(false);
  const [dangCat, setDangCat] = useState(false);
  const [vung, setVung] = useState<Vung | null>(null);
  const goc = useRef<{ x: number; y: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const chonFile = useRef<HTMLInputElement>(null);
  const chupCam = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  function datMoi(blob: Blob | null) {
    setMoi((cu) => {
      if (cu) URL.revokeObjectURL(cu.url);
      return blob ? { blob, url: URL.createObjectURL(blob) } : null;
    });
    setVung(null);
    setDangCat(false);
    onChangeRef.current(blob);
  }

  async function nhanAnh(file: File | Blob | null | undefined, catTiep = true) {
    if (!file || !file.type.startsWith("image/")) return setLoi("Không thấy ảnh. Hãy chụp vùng màn hình rồi bấm Ctrl+V, hoặc chọn file ảnh.");
    setLoi(null);
    try {
      const f = file instanceof File ? file : new File([file], "anh.png", { type: file.type });
      const blob = await thuNhoAnh(f, 1000, 0.85);
      datMoi(blob);
      setDangCat(catTiep);
    } catch (e) {
      setLoi(loiDeHieu(e));
    }
  }
  const nhanAnhRef = useRef(nhanAnh);
  useEffect(() => {
    nhanAnhRef.current = nhanAnh;
  });

  useEffect(() => {
    if (!batDan) return;
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      if (item) {
        e.preventDefault();
        nhanAnhRef.current(item.getAsFile());
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [batDan]);

  async function dan() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const t = it.types.find((x) => x.startsWith("image/"));
        if (t) return nhanAnh(await it.getType(t));
      }
      setLoi("Bộ nhớ tạm chưa có ảnh. Bấm Win+Shift+S để chụp vùng màn hình trước.");
    } catch {
      setLoi("Trình duyệt chưa cho đọc bộ nhớ tạm. Hãy bấm Ctrl+V khi form đang mở.");
    }
  }

  // ----- kéo chuột để chọn vùng cắt -----
  function toaDo(e: RPointerEvent) {
    const r = imgRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }
  function batDauKeo(e: RPointerEvent) {
    if (!dangCat || !imgRef.current) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    goc.current = toaDo(e);
    setVung({ ...goc.current, w: 0, h: 0 });
  }
  function dangKeo(e: RPointerEvent) {
    if (!goc.current) return;
    const p = toaDo(e);
    const g = goc.current;
    setVung({ x: Math.min(g.x, p.x), y: Math.min(g.y, p.y), w: Math.abs(p.x - g.x), h: Math.abs(p.y - g.y) });
  }
  function hetKeo() {
    goc.current = null;
  }
  async function apDungCat() {
    if (!moi || !vung || vung.w < 0.02 || vung.h < 0.02) return setLoi("Kéo chuột trên ảnh để chọn vùng cần cắt.");
    setLoi(null);
    try {
      const blob = await catAnh(moi.url, vung);
      datMoi(blob);
    } catch (e) {
      setLoi(loiDeHieu(e));
    }
  }

  const anh = moi?.url ?? (anhHienTai && /^https?:/.test(anhHienTai) ? anhHienTai : null);

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => { e.preventDefault(); setKeo(true); }}
        onDragLeave={() => setKeo(false)}
        onDrop={(e) => { e.preventDefault(); setKeo(false); nhanAnh(e.dataTransfer.files[0]); }}
        className={cx(
          "flex min-h-[170px] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed p-3 transition",
          keo ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-white",
        )}
      >
        {anh ? (
          <div className="relative inline-block touch-none select-none" onPointerDown={batDauKeo} onPointerMove={dangKeo} onPointerUp={hetKeo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imgRef} src={anh} alt="Ảnh sản phẩm" draggable={false} className={cx("block max-h-[320px] max-w-full object-contain", dangCat && "cursor-crosshair")} />
            {dangCat && vung && (
              <div
                className="pointer-events-none absolute border-2 border-orange-500 bg-orange-400/10 shadow-[0_0_0_9999px_rgba(15,27,45,0.45)]"
                style={{ left: `${vung.x * 100}%`, top: `${vung.y * 100}%`, width: `${vung.w * 100}%`, height: `${vung.h * 100}%` }}
              />
            )}
          </div>
        ) : (
          <div className="py-4 text-center">
            <div className="mb-3 flex justify-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sky-600"><ClipboardPaste size={17} /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-green-600"><Upload size={17} /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 text-orange-600"><Scissors size={17} /></span>
            </div>
            <div className="text-sm font-bold text-navy-800">Bấm “Snap cut” để chụp & cắt màn hình, hoặc dán ảnh (Ctrl + V) / tải ảnh lên</div>
            <div className="mt-0.5 text-xs text-slate-500">Snap cut: mở khung cắt màn hình như Win + Shift + S, khoanh vùng catalogue / báo giá / web NCC là ảnh tự vào form. Ảnh dán hoặc tải lên cũng kéo chuột cắt được ngay tại đây.</div>
          </div>
        )}
      </div>

      {moi && dangCat && <div className="text-center text-xs font-semibold text-orange-600">Kéo chuột trên ảnh để chọn vùng, rồi bấm “Cắt ảnh”. Không cần cắt thì bấm “Giữ nguyên”.</div>}

      <div className="flex flex-wrap justify-center gap-2">
        {moi && dangCat ? (
          <>
            <Button size="sm" variant="orange" onClick={apDungCat} disabled={!vung || vung.w < 0.02}><Crop size={14} /> Cắt ảnh</Button>
            <Button size="sm" variant="outline" onClick={() => { setDangCat(false); setVung(null); }}><Check size={14} /> Giữ nguyên</Button>
          </>
        ) : (
          <>
            <NutSnapCut onAnh={(b) => nhanAnh(b, false)} />
            <Button size="sm" variant="outline" onClick={dan}><ClipboardPaste size={14} /> Dán ảnh (Ctrl+V)</Button>
            <Button size="sm" variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100" onClick={() => chonFile.current?.click()}><Upload size={14} /> Tải ảnh từ máy</Button>
            <Button size="sm" variant="outline" onClick={() => chupCam.current?.click()}><Camera size={14} /> Chụp</Button>
            {moi && <Button size="sm" variant="outline" onClick={() => setDangCat(true)}><Crop size={14} /> Cắt lại</Button>}
            {moi && <Button size="sm" variant="ghost" onClick={() => datMoi(null)}><X size={14} /> Bỏ ảnh mới</Button>}
          </>
        )}
      </div>
      <input ref={chonFile} type="file" accept="image/*" hidden onChange={(e) => { nhanAnh(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={chupCam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { nhanAnh(e.target.files?.[0]); e.target.value = ""; }} />
      {loi && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{loi}</div>}
    </div>
  );
}
