"use client";

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Crop, Maximize, MonitorUp, Scissors, X } from "lucide-react";
import { Button } from "./ui";

/** Trình duyệt có cho chụp màn hình không (máy tính: Chrome/Edge/Firefox/Safari mới; điện thoại: không) */
function coTheChupManHinh() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
}

/**
 * Xin chụp màn hình / cửa sổ / tab, lấy 1 khung hình rồi tắt chia sẻ ngay.
 * Giữ nguyên tab app (không nhảy sang cửa sổ được chia sẻ) để màn hình cắt hiện ngay trước mắt.
 */
async function chupManHinh(): Promise<{ url: string; w: number; h: number }> {
  type CC = { setFocusBehavior?: (b: string) => void };
  const W = window as unknown as { CaptureController?: new () => CC };
  const controller = W.CaptureController ? new W.CaptureController() : undefined;
  const opts = {
    video: { displaySurface: "monitor", cursor: "never" },
    audio: false,
    selfBrowserSurface: "include",
    monitorTypeSurfaces: "include",
    surfaceSwitching: "exclude",
    ...(controller ? { controller } : {}),
  } as DisplayMediaStreamOptions;
  const stream = await navigator.mediaDevices.getDisplayMedia(opts);
  // Chrome/Edge: không chuyển sang cửa sổ/tab vừa chọn, ở lại app để cắt
  try {
    controller?.setFocusBehavior?.("no-focus-change");
  } catch {
    /* trình duyệt cũ: bỏ qua */
  }
  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await Promise.race([
      video.play(),
      new Promise((_, loi) => setTimeout(() => loi(new Error("Không nhận được hình từ màn hình đã chọn")), 5000)),
    ]);
    // đợi có khung hình thật (tránh khung đen / kích thước 0)
    const batDau = Date.now();
    while ((!video.videoWidth || video.readyState < 2) && Date.now() - batDau < 3000) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 250));
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) throw new Error("Không nhận được hình từ màn hình đã chọn");
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")!.drawImage(video, 0, 0, w, h);
    return { url: c.toDataURL("image/png"), w, h };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    window.focus();
  }
}

/** Máy Windows (máy tính): mở thẳng khung cắt của Windows như Win + Shift + S */
function laWindows() {
  if (typeof navigator === "undefined") return false;
  const p = (navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.userAgent;
  return /windows|win32|win64/i.test(p);
}

/** Dấu nhận biết 1 ảnh trong clipboard (để không lấy nhầm ảnh cũ đã có từ trước) */
async function dauAnh(b: Blob) {
  try {
    const h = await crypto.subtle.digest("SHA-1", await b.arrayBuffer());
    return b.size + ":" + Array.from(new Uint8Array(h).slice(0, 8)).join(".");
  } catch {
    return String(b.size);
  }
}

/** Đọc ảnh đang có trong clipboard. undefined = không đọc được (chưa cho quyền / trang không ở phía trước) */
async function docAnhClipboard(): Promise<Blob | null | undefined> {
  if (!navigator.clipboard?.read) return undefined;
  try {
    const items = await navigator.clipboard.read();
    for (const it of items) {
      const t = it.types.find((x) => x.startsWith("image/"));
      if (t) return await it.getType(t);
    }
    return null;
  } catch {
    return undefined;
  }
}

/** Mở khung cắt màn hình của Windows (Snipping Tool) */
function moKhungCatWindows() {
  const a = document.createElement("a");
  a.href = "ms-screenclip:";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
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
  const [win, setWin] = useState(false);
  const [anh, setAnh] = useState<{ url: string; w: number; h: number } | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangChup, setDangChup] = useState(false);
  const [choWin, setChoWin] = useState(false);
  const onAnhRef = useRef(onAnh);
  useEffect(() => {
    onAnhRef.current = onAnh;
  }, [onAnh]);

  useEffect(() => {
    const w = laWindows();
    setWin(w);
    setHoTro(w || coTheChupManHinh());
  }, []);

  // Đang chờ cắt bằng Windows: khi quay lại app thì tự lấy ảnh vừa cắt trong clipboard, hoặc nhận Ctrl+V
  const dauCu = useRef<string | null>(null);
  useEffect(() => {
    if (!choWin) return;
    let xong = false;
    let dangDoc = false;
    const nhan = (b: Blob) => {
      if (xong) return;
      xong = true;
      setChoWin(false);
      onAnhRef.current(b);
    };
    const thu = async () => {
      if (xong || dangDoc || !document.hasFocus()) return;
      dangDoc = true;
      try {
        const b = await docAnhClipboard();
        if (b && (await dauAnh(b)) !== dauCu.current) nhan(b);
      } finally {
        dangDoc = false;
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.items ?? [])
        .find((i) => i.type.startsWith("image/"))
        ?.getAsFile();
      if (!f) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      nhan(f);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setChoWin(false);
    };
    window.addEventListener("paste", onPaste, true);
    window.addEventListener("focus", thu);
    window.addEventListener("keydown", onKey);
    const t = setInterval(thu, 600);
    const het = setTimeout(() => setChoWin(false), 3 * 60 * 1000);
    return () => {
      xong = true;
      window.removeEventListener("paste", onPaste, true);
      window.removeEventListener("focus", thu);
      window.removeEventListener("keydown", onKey);
      clearInterval(t);
      clearTimeout(het);
    };
  }, [choWin]);

  if (!hoTro) return null;

  async function catBangWindows() {
    setLoi(null);
    // ghi nhớ ảnh đang có sẵn trong clipboard (lần đầu Chrome hỏi quyền xem clipboard: bấm Cho phép)
    const cu = await docAnhClipboard();
    dauCu.current = cu ? await dauAnh(cu) : null;
    moKhungCatWindows();
    setChoWin(true);
  }

  async function batDau() {
    if (win) return catBangWindows();
    return chupTrongTrinhDuyet();
  }

  async function chupTrongTrinhDuyet() {
    setChoWin(false);
    if (!coTheChupManHinh()) return;
    setLoi(null);
    setDangChup(true);
    const t0 = Date.now();
    try {
      setAnh(await chupManHinh());
    } catch (e) {
      const ten = (e as Error).name;
      // Bấm "Hủy" ở hộp chọn màn hình: không báo lỗi
      if ((ten === "NotAllowedError" || ten === "AbortError") && Date.now() - t0 > 600) return;
      setLoi(
        ten === "NotAllowedError"
          ? "Trình duyệt đang chặn chụp màn hình cho trang này."
          : "Không chụp được màn hình: " + ((e as Error).message || ten),
      );
    } finally {
      setDangChup(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size={size}
        variant="orange"
        className={className}
        onClick={batDau}
        disabled={dangChup}
        title={win ? "Mở khung cắt màn hình của Windows (như Win + Shift + S), cắt xong ảnh tự vào form" : "Chụp màn hình rồi kéo chuột khoanh vùng cần cắt (giống Snipping Tool)"}
      >
        <Scissors size={14} /> {dangChup ? "Đang chụp..." : label}
      </Button>
      {choWin &&
        createPortal(
          <div className="fixed bottom-4 left-1/2 z-[70] flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl bg-navy-950 px-4 py-2.5 text-white shadow-xl">
            <Scissors size={16} className="text-orange-400" />
            <span className="text-xs">
              Khoanh vùng cần lấy trên màn hình. Cắt xong ảnh tự vào form (nếu không thấy, bấm{" "}
              <kbd className="rounded border border-white/30 px-1 font-mono">Ctrl</kbd> + <kbd className="rounded border border-white/30 px-1 font-mono">V</kbd>).
            </span>
            {coTheChupManHinh() && (
              <Button size="sm" variant="ghost" className="text-slate-300 hover:bg-white/10" onClick={chupTrongTrinhDuyet} title="Không mở được khung cắt Windows? Dùng cách chụp trong trình duyệt">
                <MonitorUp size={14} /> Cách khác
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-slate-300 hover:bg-white/10" onClick={() => setChoWin(false)}>
              <X size={14} /> Hủy
            </Button>
          </div>,
          document.body,
        )}
      {loi && (
        <div className="basis-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left text-xs text-red-700">
          <b>{loi}</b> Cách khác nhanh tương tự: bấm <kbd className="rounded border bg-white px-1 font-mono">Win</kbd> +{" "}
          <kbd className="rounded border bg-white px-1 font-mono">Shift</kbd> + <kbd className="rounded border bg-white px-1 font-mono">S</kbd> để cắt
          vùng màn hình, rồi bấm <kbd className="rounded border bg-white px-1 font-mono">Ctrl</kbd> +{" "}
          <kbd className="rounded border bg-white px-1 font-mono">V</kbd> vào form.
        </div>
      )}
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
