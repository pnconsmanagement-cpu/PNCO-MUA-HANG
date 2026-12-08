/** Xuất CSV (UTF-8 có BOM để Excel mở đúng tiếng Việt) */
export function xuatExcel(tenFile: string, cot: { tieu_de: string; gia_tri: (r: never) => unknown }[], dong: unknown[]) {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cot.map((c) => esc(c.tieu_de)).join(",")];
  for (const r of dong) lines.push(cot.map((c) => esc(c.gia_tri(r as never))).join(","));
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = tenFile.endsWith(".csv") ? tenFile : `${tenFile}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
