"use client";

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Crop, Maximize, Scissors, X } from "lucide-react";
import { Button, cx } from "./ui";

/** Trình duyệt có cho chụp màn hình không (máy tính: Chrome/Edge/Firefox/Safari mới; điện thoại: không) */
export function coTheChupManHinh() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
}

/** Xin chụp màn hình / cửa sổ / tab, lấy 1 khung hình rồi tắt chia sẻ ngay */
async function chupManHinh(): Promise<{ url: string; w: number; h: number }> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: "never" } as MediaTrackConstraints, audio: false });
  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    // đợi vài khung để hình ổn định (tránh khung đen đầu tiên)
    await new Promise((r) => setTimeout(r, 350));
    const w = video.videoWidth;
    const h = video.videoHeight;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")!.drawImage(video, 0, 0, w, h);
    return { url: c.toDataURL("image/png"), w, h };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}

type Vung = { x: number; y: number; w: number; h: number }; // tỉ lệ 0..1

async function catVung(url: string, v: Vung | null): Promise<Blob> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const r = v ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.round(r.x * img.naturalWidth);
  const sy = Math.round(r.y * img.naturalHeight);
  const sw = Math.max(1, Math.round(r.w * img.naturalWidth));
  const sh = Math.max(1, Math.round(r.h * img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return new Promise((ok, loi) => c.toBlob((b) => (b ? ok(b) : loi(new Error("Không cắt được ảnh"))), "image/jpeg", 0.92));
}

/**
 * Nút "Snap cut": chụp màn hình / cửa sổ (catalogue, báo giá, web NCC...) rồi kéo chuột khoanh vùng cần lấy.
 * Trả ảnh đã cắt qua onAnh. Trên điện thoại (không hỗ trợ chụp màn hình) nút tự ẩn.
 */
export function NutSnapCut({
  onAnh,
  size = "sm",
  label = "Snap cut",
  className,
}: {
  onAnh: (blob: Blob) => void;
  size?: "sm" | "md";
  label?: string;
  className?: string;
}) {
  const [hoTro, setHoTro] = useState(false);
  const [anh, setAnh] = useState<{ url: string; w: number; h: number } | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    setHoTro(coTheChupManHinh());
  }, []);

  if (!hoTro) return null;

  async function batDau() {
    setLoi(null);
    try {
      setAnh(await chupManHinh());
    } catch (e) {
      const ten = (e as Error).name;
      if (ten !== "NotAllowedError" && ten !== "AbortError") setLoi("Không chụp được màn hình: " + (e as Error).message);
    }
  }

  return (
    <>
      <Button
        type="button"
        size={size}
        variant="outline"
        className={cx("border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100", className)}
        onClick={batDau}
        title="Chụp màn hình / cửa sổ khác rồi khoanh vùng cần cắt"
      >
        <Scissors size={14} /> {label}
      </Button>
      {loi && <span className="text-xs text-red-600">{loi}</span>}
      {anh &&
        createPortal(
          <KhungCat
            anh={anh}
            onHuy={() => setAnh(null)}
            onXong={(b) => {
              setAnh(null);
              onAnh(b);
            }}
          />,
          document.body,
        )}
    </>
  );
}

/** Màn hình cắt: hiện ảnh vừa chụp toàn màn hình, kéo chuột để khoanh vùng */
function KhungCat({ anh, onHuy, onXong }: { anh: { url: string; w: number; h: number }; onHuy: () => void; onXong: (b: Blob) => void }) {
  const [vung, setVung] = useState<Vung | null>(null);
  const [dang, setDang] = useState(false);
  const goc = useRef<{ x: number; y: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onHuy();
      }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [onHuy]);

  function toaDo(e: RPointerEvent) {
    const r = imgRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }
  const hopLe = !!vung && vung.w > 0.01 && vung.h > 0.01;

  async function xong(caMan: boolean) {
    setDang(true);
    try {
      onXong(await catVung(anh.url, caMan ? null : vung));
    } finally {
      setDang(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-navy-950/95" onMouseDown={(e) => e.stopPropagation()}>
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2.5 text-white">
        <Scissors size={18} className="text-orange-400" />
        <span className="text-sm font-bold">Snap cut</span>
        <span className="text-xs text-slate-300">Kéo chuột để khoanh vùng cần lấy, rồi bấm “Cắt vùng đã chọn”. Esc để hủy.</span>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="orange" disabled={!hopLe || dang} onClick={() => xong(false)}>
            <Crop size={14} /> Cắt vùng đã chọn
          </Button>
          <Button size="sm" variant="outline" disabled={dang} onClick={() => xong(true)}>
            <Maximize size={14} /> Lấy cả màn hình
          </Button>
          <Button size="sm" variant="ghost" className="text-slate-300 hover:bg-white/10" onClick={onHuy}>
            <X size={14} /> Hủy
          </Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-3">
        <div
          className="relative inline-block cursor-crosshair touch-none select-none"
          onPointerDown={(e) => {
            e.preventDefault();
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            goc.current = toaDo(e);
            setVung({ ...goc.current, w: 0, h: 0 });
          }}
          onPointerMove={(e) => {
            if (!goc.current) return;
            const p = toaDo(e);
            const g = goc.current;
            setVung({ x: Math.min(g.x, p.x), y: Math.min(g.y, p.y), w: Math.abs(p.x - g.x), h: Math.abs(p.y - g.y) });
          }}
          onPointerUp={() => (goc.current = null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={imgRef} src={anh.url} alt="Ảnh chụp màn hình" draggable={false} className="block max-h-[calc(100vh-80px)] max-w-full object-contain" />
          {vung && (
            <div
              className="pointer-events-none absolute border-2 border-orange-500 shadow-[0_0_0_9999px_rgba(10,20,36,0.55)]"
              style={{ left: `${vung.x * 100}%`, top: `${vung.y * 100}%`, width: `${vung.w * 100}%`, height: `${vung.h * 100}%` }}
            >
              {hopLe && (
                <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-orange-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {Math.round(vung.w * anh.w)} × {Math.round(vung.h * anh.h)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
