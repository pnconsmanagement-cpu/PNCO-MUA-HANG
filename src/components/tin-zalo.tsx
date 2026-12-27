"use client";

import { useEffect, useState } from "react";
import { Copy, MessageCircle, Share2 } from "lucide-react";
import { soanTinZalo, type TinZalo } from "@/lib/tin-zalo";
import { thongBao } from "@/components/thong-bao";
import { Button, Modal, Textarea } from "@/components/ui";

const SU_KIEN = "pnco-tin-zalo";

/** Mở cửa sổ tin nhắn Zalo của 1 đơn hàng (gọi được cả sau khi form đơn đã đóng) */
export function moTinZalo(tin: TinZalo) {
  window.dispatchEvent(new CustomEvent(SU_KIEN, { detail: tin }));
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt("Copy nội dung sau:", text);
    return false;
  }
}

/** Đặt 1 lần trong khung app: hiện tin nhắn đã soạn để copy / chia sẻ sang Zalo */
export function KhungTinZalo() {
  const [tin, setTin] = useState<{ so_don: string; text: string } | null>(null);
  useEffect(() => {
    const h = (e: Event) => {
      const t = (e as CustomEvent<TinZalo>).detail;
      setTin({ so_don: t.so_don, text: soanTinZalo(t) });
    };
    window.addEventListener(SU_KIEN, h);
    return () => window.removeEventListener(SU_KIEN, h);
  }, []);
  if (!tin) return null;

  const dong = () => setTin(null);
  // Điện thoại: bảng Chia sẻ của máy cho chọn thẳng nhóm / người trong Zalo. Máy tính: copy rồi mở Zalo Web.
  const chiaSeDuoc = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

  async function chiaSe() {
    try {
      await navigator.share({ text: tin!.text });
      dong();
    } catch (e) {
      if ((e as Error).name !== "AbortError" && (await copy(tin!.text))) thongBao("Đã copy tin nhắn, mở Zalo rồi dán vào");
    }
  }
  async function copyTin() {
    if (await copy(tin!.text)) thongBao("Đã copy tin nhắn, dán vào Zalo để gửi");
  }
  function moZalo() {
    // copy trước, mở tab ngay trong lần bấm để trình duyệt không chặn cửa sổ mới
    void copyTin();
    window.open("https://chat.zalo.me/", "_blank", "noopener");
  }

  return (
    <Modal
      open
      onClose={dong}
      icon={MessageCircle}
      title="Tin nhắn Zalo"
      ma={tin.so_don}
      footer={
        <>
          <Button variant="outline" onClick={dong}>Đóng</Button>
          <Button variant="outline" onClick={copyTin}><Copy size={16} /> Copy tin</Button>
          {chiaSeDuoc ? (
            <Button onClick={chiaSe}><Share2 size={16} /> Gửi qua Zalo</Button>
          ) : (
            <Button onClick={moZalo}><MessageCircle size={16} /> Copy và mở Zalo</Button>
          )}
        </>
      }
    >
      <p className="mb-3 text-sm text-slate-600">
        {chiaSeDuoc ? "Bấm Gửi qua Zalo, chọn Zalo rồi chọn nhóm hoặc người nhận." : "Bấm Copy và mở Zalo, chọn nhóm hoặc người nhận rồi dán (Ctrl+V)."} Sửa được nội dung trước khi gửi.
      </p>
      <Textarea
        aria-label="Nội dung tin nhắn"
        value={tin.text}
        onChange={(e) => setTin({ ...tin, text: e.target.value })}
        rows={Math.min(14, Math.max(7, tin.text.split("\n").length + 2))}
      />
    </Modal>
  );
}
