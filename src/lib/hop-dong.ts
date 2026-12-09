/** Đơn trên mức này (tổng thanh toán) thì cần hợp đồng */
export const MUC_CAN_HOP_DONG = 20_000_000;

/** Thêm https:// nếu người dùng dán link thiếu */
export const chuanLink = (s: string | null | undefined) => {
  const t = (s ?? "").trim();
  return !t ? "" : /^https?:\/\//i.test(t) ? t : `https://${t}`;
};
