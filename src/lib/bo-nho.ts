"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { TonKho } from "@/lib/types";

/**
 * Bộ nhớ dữ liệu từng trang (trong phiên đang mở app).
 * Chuyển qua lại giữa các trang: hiện ngay dữ liệu lần trước, đồng thời tải mới ở nền,
 * thay vì xóa trắng rồi quay vòng chờ máy chủ mỗi lần bấm sang trang khác.
 */
type O = { data: unknown; at: number };
const kho = new Map<string, O>();
const dangTai = new Map<string, Promise<unknown>>();

/**
 * Lấy dữ liệu theo khóa. Cùng khóa đang tải thì dùng chung 1 lần gọi mạng.
 * `tuoi` (ms): dữ liệu còn mới hơn mức này thì dùng luôn, không gọi máy chủ.
 */
export function layNho<T>(khoa: string, tai: () => Promise<T>, tuoi = 0): Promise<T> {
  const c = kho.get(khoa);
  if (c && Date.now() - c.at < tuoi) return Promise.resolve(c.data as T);
  const p = dangTai.get(khoa);
  if (p) return p as Promise<T>;
  const moi = tai()
    .then((d) => {
      kho.set(khoa, { data: d, at: Date.now() });
      return d;
    })
    .finally(() => dangTai.delete(khoa));
  dangTai.set(khoa, moi);
  return moi;
}

export function docNho<T>(khoa: string): T | undefined {
  return kho.get(khoa)?.data as T | undefined;
}

export function ghiNho<T>(khoa: string, data: T) {
  kho.set(khoa, { data, at: Date.now() });
}

export function xoaHetNho() {
  kho.clear();
  dangTai.clear();
}

/** Đánh dấu cũ (lần lấy sau sẽ gọi máy chủ), vẫn giữ để hiện tạm trong lúc tải */
export function lamCu(tienTo: string) {
  for (const [k, o] of kho) if (k.startsWith(tienTo)) o.at = 0;
}

/**
 * Dữ liệu cho 1 trang: trả ngay bản đã nhớ (nếu có) rồi tải mới ở nền.
 * `lan` đổi (vd. vừa lưu đơn) thì tải lại, trong lúc chờ vẫn giữ bảng cũ trên màn hình.
 * Trả undefined khi chưa từng tải khóa này (lúc đó trang hiện vòng chờ như cũ).
 */
export function useNho<T>(khoa: string | null, tai: () => Promise<T>, opt?: { lan?: number; tuoi?: number; onLoi?: (e: unknown) => void }) {
  const [st, setSt] = useState<{ khoa: string | null; v: T | undefined }>(() => ({ khoa, v: khoa ? docNho<T>(khoa) : undefined }));
  let v = st.v;
  if (st.khoa !== khoa) {
    v = khoa ? docNho<T>(khoa) : undefined;
    setSt({ khoa, v });
  }
  const taiRef = useRef(tai);
  const loiRef = useRef(opt?.onLoi);
  useEffect(() => {
    taiRef.current = tai;
    loiRef.current = opt?.onLoi;
  });
  const lan = opt?.lan ?? 0;
  const tuoi = opt?.tuoi ?? 0;
  const lanDau = useRef(lan);
  useEffect(() => {
    if (!khoa) return;
    let huy = false;
    // lần đổi `lan` sau khi mở trang: bắt buộc tải lại (bỏ qua `tuoi`)
    const ep = lan !== lanDau.current;
    layNho(khoa, () => taiRef.current(), ep ? 0 : tuoi)
      .then((x) => !huy && setSt({ khoa, v: x }))
      .catch((e) => !huy && loiRef.current?.(e));
    return () => {
      huy = true;
    };
  }, [khoa, lan, tuoi]);
  return v;
}

// ---------------- Bảng tồn kho (view nặng nhất: cộng mọi dòng đơn hàng) ----------------
// Trước đây Tổng quan, Sản phẩm, Tồn kho, form đơn hàng và số đếm trên menu mỗi nơi tự đọc lại cả view.
// Giờ đọc chung 1 lần, dùng lại trong 20 giây; lưu / duyệt / hủy đơn hoặc sửa tồn thì đọc lại.
export const KHOA_TON = "ton_kho";
export function layTonKho(moi = false): Promise<TonKho[]> {
  return layNho(
    KHOA_TON,
    async () => {
      const { data, error } = await supabase().from("v_ton_kho").select("*").order("ma_sp");
      if (error) throw error;
      return (data ?? []) as TonKho[];
    },
    moi ? 0 : 20_000,
  );
}
