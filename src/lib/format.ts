export const fmtTien = (n: number | null | undefined) =>
  n == null ? "" : new Intl.NumberFormat("vi-VN").format(Math.round(Number(n)));

export const fmtSo = (n: number | null | undefined) =>
  n == null ? "" : new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(Number(n));

export const fmtNgay = (s: string | null | undefined) => {
  if (!s) return "";
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

/** yyyy-mm-dd theo giờ máy */
export const homNay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const dauThang = (offset = 0) => {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-01`;
};

export const cuoiThang = (offset = 0) => {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth() + offset + 1, 0);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

/** Đổi lỗi Supabase/Postgres thành câu dễ hiểu */
export function loiDeHieu(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (msg.includes("row-level security")) return "Bạn không có quyền thực hiện thao tác này.";
  if (msg.includes("permission denied")) return "Phiên đăng nhập đã hết hạn hoặc thiếu quyền. Hãy đăng xuất rồi đăng nhập lại.";
  if (msg.includes("duplicate key")) {
    if (msg.includes("mst")) return "Mã số thuế này đã có trong danh sách.";
    if (msg.includes("chi_tiet_don_hang")) return "Một sản phẩm bị nhập 2 dòng trong cùng đơn. Hãy gộp lại.";
    return "Dữ liệu bị trùng với dòng đã có.";
  }
  if (msg.includes("violates foreign key")) return "Không xóa được vì dữ liệu này đang được dùng ở nơi khác.";
  if (msg.includes("Invalid login credentials")) return "Sai tài khoản hoặc mật khẩu.";
  if (/TimeoutError|timed out|due to timeout/i.test(msg)) return "Máy chủ phản hồi quá lâu (mạng chập chờn). Dữ liệu có thể chưa lưu: hãy kiểm tra lại rồi bấm lưu lần nữa.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "Mất kết nối mạng. Kiểm tra wifi / 4G rồi bấm lưu lần nữa.";
  return msg;
}

/** Đọc số tiền bằng chữ tiếng Việt (dùng cho phiếu in) */
export function docSoTien(so: number): string {
  const n = Math.round(Math.abs(so));
  if (n === 0) return "Không đồng";
  const cs = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
  const docBa = (x: number, day: boolean): string => {
    const tr = Math.floor(x / 100), ch = Math.floor((x % 100) / 10), dv = x % 10;
    const p: string[] = [];
    if (day || tr > 0) p.push(cs[tr], "trăm");
    if (ch === 0) {
      if (dv > 0 && (day || tr > 0)) p.push("lẻ");
    } else if (ch === 1) p.push("mười");
    else p.push(cs[ch], "mươi");
    if (dv > 0) {
      if (dv === 1 && ch > 1) p.push("mốt");
      else if (dv === 5 && ch > 0) p.push("lăm");
      else if (dv === 4 && ch > 1) p.push("tư");
      else p.push(cs[dv]);
    }
    return p.join(" ");
  };
  const donVi = ["", "nghìn", "triệu", "tỷ"];
  const nhom: number[] = [];
  let x = n;
  while (x > 0) {
    nhom.push(x % 1000);
    x = Math.floor(x / 1000);
  }
  const p: string[] = [];
  for (let i = nhom.length - 1; i >= 0; i--) {
    if (nhom[i] === 0) {
      if (i % 3 === 0 && i > 0 && p.length) p.push("tỷ");
      continue;
    }
    p.push(docBa(nhom[i], i < nhom.length - 1));
    const dvi = i % 3 === 0 && i > 0 ? "tỷ" : donVi[i % 3];
    if (dvi) p.push(dvi);
  }
  const s = p.join(" ").replace(/\s+/g, " ").replace(/(tỷ )+tỷ/g, "tỷ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1) + " đồng";
}

/** Chuẩn hóa để tìm kiếm không dấu: bỏ dấu tiếng Việt, đ→d, chữ thường. "Đầu báo KHÓI" → "dau bao khoi" */
export function boDau(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}
