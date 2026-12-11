import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/dang-nhap", "/manifest.webmanifest", "/icon.png", "/icon-192.png", "/icon-512.png", "/apple-icon.png"];

/**
 * Chỉ điều hướng (chưa đăng nhập → /dang-nhap), KHÔNG gọi Supabase ở đây để mỗi lần chuyển trang
 * không phải chờ một vòng mạng tới máy chủ Supabase. Bảo mật dữ liệu do RLS trong database đảm nhận;
 * phiên đăng nhập được trình duyệt tự làm mới (supabase-js), API route tự kiểm tra lại người dùng.
 */
export function proxy(request: NextRequest) {
  const loggedIn = request.cookies.getAll().some((c) => /^sb-.+-auth-token(\.0)?$/.test(c.name) && c.value);
  const path = request.nextUrl.pathname;

  if (!loggedIn && !PUBLIC_PATHS.some((p) => path.startsWith(p)) && !path.startsWith("/api/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dang-nhap";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (loggedIn && path === "/dang-nhap") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
