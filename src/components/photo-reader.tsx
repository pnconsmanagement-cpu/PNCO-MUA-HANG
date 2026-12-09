"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { blobSangBase64, tenFileAnh, thuNhoAnh } from "@/lib/image";
import type { KetQuaAi } from "@/lib/types";
import { useApp } from "./app-context";
import { NutSnapCut } from "./snap-cut";
import { Button } from "./ui";

type MucDich = "doi_tac" | "san_pham" | "don_hang" | "chi_tieu";
const LOAI_ANH: Record<MucDich, string> = { doi_tac: "danh_thiep", san_pham: "don_hang_ncc", don_hang: "don_hang_ncc", chi_tieu: "hoa_don" };

/**
 * Nút "Chụp ảnh để AI đọc": mở camera (điện thoại) hoặc chọn file (máy tính),
 * lưu ảnh vào Storage + bảng anh_chung_tu, gọi AI đọc, trả kết quả để form điền sẵn.
 */
export function PhotoReader({
  mucDich,
  onKetQua,
  label = "Chụp ảnh để AI đọc",
  size = "md",
}: {
  mucDich: MucDich;
  onKetQua: (kq: KetQuaAi, anhId: number | null) => void;
  label?: string;
  size?: "sm" | "md";
}) {
  const { toi } = useApp();
  const ref = useRef<HTMLInputElement>(null);
  const [dang, setDang] = useState<string | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  async function xuLy(file: File) {
    setLoi(null);
    const db = supabase();
    let anhId: number | null = null;
    try {
      setDang("Đang thu nhỏ ảnh...");
      const blob = await thuNhoAnh(file);

      setDang("Đang lưu ảnh...");
      const path = `${toi.id}/${tenFileAnh()}`;
      const up = await db.storage.from("chung-tu").upload(path, blob, { contentType: "image/jpeg" });
      if (!up.error) {
        const ins = await db.from("anh_chung_tu").insert({ storage_path: `chung-tu/${path}`, loai: LOAI_ANH[mucDich] }).select("id").single();
        anhId = ins.data?.id ?? null;
      }

      setDang("AI đang đọc ảnh (10–30 giây)...");
      const res = await fetch("/api/doc-anh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anh: await blobSangBase64(blob), media_type: "image/jpeg", muc_dich: mucDich }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (anhId) await db.from("anh_chung_tu").update({ trang_thai: "loi", loi: json.loi }).eq("id", anhId);
        throw new Error(json.loi ?? "Không đọc được ảnh");
      }
      if (anhId) await db.from("anh_chung_tu").update({ trang_thai: "da_doc", ket_qua_ai: json.ket_qua }).eq("id", anhId);
      onKetQua(json.ket_qua as KetQuaAi, anhId);
    } catch (e) {
      setLoi((e as Error).message);
    } finally {
      setDang(null);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && xuLy(e.target.files[0])}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" variant="orange" size={size} onClick={() => ref.current?.click()} disabled={!!dang}>
          {dang ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
          {dang ?? label}
        </Button>
        {!dang && <NutSnapCut size={size} onAnh={(b) => xuLy(new File([b], "snap.jpg", { type: "image/jpeg" }))} />}
      </div>
      {loi && <span className="text-xs text-red-600">{loi}</span>}
    </div>
  );
}
