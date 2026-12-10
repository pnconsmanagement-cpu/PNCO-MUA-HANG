import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

// Đọc ảnh chứng từ (đơn NCC, báo giá, hóa đơn, danh thiếp, bill) bằng Claude.
// Trả về JSON nháp; người dùng duyệt trên form rồi mới lưu (AI không ghi thẳng vào database).

export const maxDuration = 60;

const KetQua = z.object({
  loai_chung_tu: z.string().describe("Loại ảnh: don_hang_ncc, bao_gia, hoa_don, danh_thiep, bill, khac"),
  ncc: z
    .object({
      ten: z.string().nullable().describe("Tên công ty / cửa hàng phát hành chứng từ (bên bán)"),
      mst: z.string().nullable().describe("Mã số thuế, chỉ chữ số và dấu -"),
      dia_chi: z.string().nullable(),
      sdt: z.string().nullable(),
      email: z.string().nullable(),
      nguoi_lien_he: z.string().nullable(),
      so_tai_khoan: z.string().nullable().describe("Số tài khoản ngân hàng của bên bán, chỉ chữ số"),
      ngan_hang: z.string().nullable().describe("Tên ngân hàng (kèm chi nhánh nếu có), ghi đầy đủ như trên ảnh"),
      chu_tai_khoan: z.string().nullable().describe("Tên chủ tài khoản nếu ghi trên ảnh"),
    })
    .nullable(),
  so_chung_tu: z.string().nullable().describe("Số báo giá / số đơn / số hóa đơn"),
  ngay: z.string().nullable().describe("Ngày trên chứng từ, dạng YYYY-MM-DD"),
  san_pham: z.array(
    z.object({
      ten: z.string(),
      ma_ncc: z.string().nullable().describe("Mã hàng in trên chứng từ"),
      thong_so: z.string().nullable().describe("Quy cách, model, hãng, kích thước"),
      dvt: z.string().nullable().describe("Đơn vị tính, ví dụ Cái, Bộ, Mét, Cuộn"),
      so_luong: z.number().nullable(),
      don_gia: z.number().nullable().describe("Đơn giá CHƯA VAT, đơn vị VNĐ"),
      vat: z.number().nullable().describe("Thuế VAT theo %, ví dụ 8 hoặc 10"),
      nhom_goi_y: z.string().nullable().describe("Một trong: Cơ Khí, Điện, Tự Động Hóa, PCCC"),
    }),
  ),
  tong_tien: z.number().nullable().describe("Tổng tiền thanh toán (đã gồm VAT), VNĐ"),
  noi_dung: z.string().nullable().describe("Tóm tắt ngắn nội dung chi (dùng cho bill chi tiêu)"),
});

const HUONG_DAN = `Bạn đọc ảnh chứng từ cho một công ty thầu cơ điện (M&E) ở Việt Nam.
Ảnh có thể là: đơn hàng / báo giá của nhà cung cấp, hóa đơn VAT, danh thiếp, hoặc bill chi tiêu nhỏ (ăn uống, xe, vật tư lẻ).
Trích thông tin vào đúng các trường. Quy tắc:
- Chỉ ghi điều nhìn thấy trên ảnh. Trường không có hoặc không đọc rõ thì để null; không đoán.
- Số tiền là số nguyên VNĐ, bỏ dấu chấm/phẩy ngăn cách hàng nghìn (ví dụ "1.250.000" là 1250000).
- "ncc" là bên bán / bên phát hành chứng từ, không phải bên mua. Nếu bên mua là PNCONs thì bỏ qua thông tin bên mua.
- Tài khoản ngân hàng: dòng kiểu "TK ngân hàng / STK / Số tài khoản: 10004144176 - Ngân hàng TMCP Tiên Phong" thì so_tai_khoan = "10004144176", ngan_hang = "Ngân hàng TMCP Tiên Phong". Chỉ lấy tài khoản của bên bán.
- Với danh thiếp: điền ncc, san_pham để mảng rỗng.
- nhom_goi_y: ống, van, phụ kiện ống, thép → Cơ Khí; dây cáp, tủ điện, CB, đèn → Điện; PLC, cảm biến, biến tần → Tự Động Hóa; bình chữa cháy, đầu phun, báo cháy → PCCC.`;

export async function POST(req: Request) {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ loi: "Chưa cài khóa ANTHROPIC_API_KEY trên server, nên chưa đọc ảnh được. Bạn vẫn nhập tay bình thường." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { anh?: string; media_type?: string; muc_dich?: string } | null;
  if (!body?.anh) return Response.json({ loi: "Thiếu ảnh" }, { status: 400 });
  if (body.anh.length > 7_000_000) return Response.json({ loi: "Ảnh quá lớn" }, { status: 413 });
  const mediaType = (["image/jpeg", "image/png", "image/webp"].includes(body.media_type ?? "") ? body.media_type : "image/jpeg") as
    | "image/jpeg"
    | "image/png"
    | "image/webp";

  const mucDich: Record<string, string> = {
    doi_tac: "Mục đích: lấy thông tin nhà cung cấp / khách hàng.",
    san_pham: "Mục đích: lấy danh sách sản phẩm / vật tư.",
    don_hang: "Mục đích: lập đơn mua hàng từ chứng từ của nhà cung cấp (lấy NCC và từng dòng hàng).",
    chi_tieu: "Mục đích: ghi chi tiêu tại công trình (lấy ngày, tổng tiền, nội dung chi).",
  };

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: HUONG_DAN,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: body.anh } },
            { type: "text", text: `${mucDich[body.muc_dich ?? ""] ?? ""}\nHãy đọc ảnh này.` },
          ],
        },
      ],
      output_config: { format: betaZodOutputFormat(KetQua) },
    });
    if (res.stop_reason === "refusal") {
      return Response.json({ loi: "AI không đọc được ảnh này. Hãy nhập tay." }, { status: 422 });
    }
    if (!res.parsed_output) {
      return Response.json({ loi: "AI chưa đọc ra được dữ liệu. Thử chụp rõ hơn hoặc nhập tay." }, { status: 422 });
    }
    return Response.json({ ket_qua: res.parsed_output });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) {
      return Response.json({ loi: "AI đang bận, thử lại sau ít phút." }, { status: 429 });
    }
    if (e instanceof Anthropic.APIError) {
      return Response.json({ loi: `Lỗi khi gọi AI (${e.status ?? "mạng"}).` }, { status: 502 });
    }
    throw e;
  }
}
