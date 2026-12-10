"use client";

import { useEffect, useState } from "react";
import { ImageIcon, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import type { SanPham } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { KhungAnh, duongDanAnhSp, luuAnhSanPham } from "@/components/khung-anh";
import { Button, ErrorBox, Modal } from "@/components/ui";

/**
 * Xem / đổi ảnh sản phẩm.
 * Cách thêm ảnh: chụp vùng màn hình (Win+Shift+S / Snipping Tool) rồi Ctrl+V,
 * kéo thả file, chọn file, hoặc chụp bằng camera điện thoại; kéo chuột để cắt.
 */
export function AnhSanPhamModal({ sp, onClose }: { sp: SanPham | null; onClose: () => void }) {
  const { ghiDong } = useApp();
  const [moi, setMoi] = useState<Blob | null>(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    setMoi(null);
    setLoi(null);
  }, [sp?.id]);

  async function luu() {
    if (!sp || !moi) return;
    setDang(true);
    setLoi(null);
    try {
      const url = await luuAnhSanPham(sp.id, moi, sp.hinh_anh);
      ghiDong("sanPham", { ...sp, hinh_anh: url });
      onClose();
    } catch (e) {
      setLoi(loiDeHieu(e));
    } finally {
      setDang(false);
    }
  }

  async function xoaAnh() {
    if (!sp?.hinh_anh || !confirm("Xóa ảnh của sản phẩm này?")) return;
    setDang(true);
    const db = supabase();
    const { error } = await db.from("san_pham").update({ hinh_anh: null }).eq("id", sp.id);
    const cu = duongDanAnhSp(sp.hinh_anh);
    if (!error && cu) await db.storage.from("san-pham").remove([cu]);
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    ghiDong("sanPham", { ...sp, hinh_anh: null });
    onClose();
  }

  return (
    <Modal
      open={!!sp}
      onClose={onClose}
      icon={ImageIcon}
      title="Hình ảnh vật tư"
      ma={sp?.ma_sp}
      footer={
        <>
          {sp?.hinh_anh && !moi && (
            <Button variant="danger" className="mr-auto" onClick={xoaAnh} disabled={dang}>
              <Trash2 size={14} /> Xóa ảnh
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          {moi && <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu ảnh"}</Button>}
        </>
      }
    >
      <div className="space-y-3">
        <div className="line-clamp-2 text-sm font-semibold text-slate-800">{sp?.ten_sp}</div>
        {sp && <KhungAnh key={sp.id} anhHienTai={sp.hinh_anh} onChange={setMoi} />}
        {moi && <div className="text-center text-xs font-semibold text-orange-600">Ảnh mới chưa lưu. Bấm “Lưu ảnh” để lưu.</div>}
        <ErrorBox msg={loi} />
      </div>
    </Modal>
  );
}
