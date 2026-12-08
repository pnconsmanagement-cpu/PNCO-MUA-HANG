"use client";

import { useEffect, useState } from "react";

/** Đọc tham số trên URL (?tt=...) sau khi trang đã mở. Trả về null trong lần vẽ đầu. */
export function useQueryParams(): URLSearchParams | null {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    setQ(new URLSearchParams(window.location.search));
  }, []);
  return q;
}
