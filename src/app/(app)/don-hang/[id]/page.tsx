"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp } from "@/components/app-context";
import { Loading } from "@/components/ui";

/**
 * Đường dẫn cũ /don-hang/moi?loai=mua&sp=1,2 hoặc /don-hang/123:
 * chuyển về danh sách đơn và mở đơn trong cửa sổ nổi.
 */
export default function MoDonTuDuongDan() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { moDon } = useApp();
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const num = (k: string) => (q.get(k) ? Number(q.get(k)) : null);
    moDon(
      id === "moi"
        ? {
            id: "moi",
            loai: q.get("loai") === "ban" ? "ban" : "mua",
            sp: (q.get("sp") ?? "").split(",").map(Number).filter(Boolean),
            du_an: num("du_an"),
            kho: num("kho"),
          }
        : { id: Number(id) },
    );
    router.replace("/don-hang");
  }, [id, moDon, router]);
  return <Loading />;
}
