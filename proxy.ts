import { NextResponse, type NextRequest } from "next/server";

type Role = "kasir" | "admin" | "owner";

function canAccess(pathname: string, role: Role) {
  if (role === "owner") return true;

  if (role === "admin") {
    return (
      pathname === "/" ||
      pathname.startsWith("/struk") ||
      pathname.startsWith("/riwayat") ||
      pathname.startsWith("/produk") ||
      pathname.startsWith("/pengaturan/invoice") ||
      pathname.startsWith("/export") ||
      pathname.startsWith("/rekap")
    );
  }

  if (role === "kasir") {
    return pathname === "/" || pathname.startsWith("/struk");
  }

  return false;
}

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const session = request.cookies.get("app_session")?.value;
  const role = request.cookies.get("app_role")?.value as Role | undefined;
  const sessionToken = process.env.APP_SESSION_TOKEN;

  if (!sessionToken || session !== sessionToken || !role) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);

    return NextResponse.redirect(loginUrl);
  }

  if (!canAccess(pathname, role)) {
    const redirectUrl = new URL("/", request.url);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|login|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};