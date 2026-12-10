import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * fetch có giới hạn thời gian. Trình duyệt mặc định chờ vô hạn khi mạng chập chờn
 * (máy vừa mở lại sau khi ngủ, đổi wifi / 4G...), làm nút Lưu quay mãi = app "đơ".
 * Hết giờ thì báo lỗi để người dùng bấm lưu lại, không treo nữa.
 */
const HAN_THUONG = 30_000; // truy vấn / lưu dữ liệu
const HAN_TAI_ANH = 120_000; // tải ảnh lên kho ảnh

function fetchCoHan(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof AbortSignal === "undefined" || !("timeout" in AbortSignal)) return fetch(input, init);
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const han = AbortSignal.timeout(url.includes("/storage/v1/") ? HAN_TAI_ANH : HAN_THUONG);
  let signal: AbortSignal = han;
  if (init?.signal) {
    if (!("any" in AbortSignal)) return fetch(input, init); // trình duyệt cũ: giữ nguyên như trước
    signal = AbortSignal.any([init.signal, han]);
  }
  return fetch(input, { ...init, signal });
}

export function supabase(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { global: { fetch: fetchCoHan } },
    );
  }
  return client;
}
