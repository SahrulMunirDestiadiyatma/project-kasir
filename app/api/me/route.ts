import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const session = request.cookies.get("app_session")?.value;
  const sessionToken = process.env.APP_SESSION_TOKEN;

  if (!sessionToken || session !== sessionToken) {
    return NextResponse.json(
      { message: "Belum login." },
      { status: 401 }
    );
  }

  const id = request.cookies.get("app_user_id")?.value;
  const fullName = request.cookies.get("app_user_name")?.value;
  const username = request.cookies.get("app_username")?.value;
  const role = request.cookies.get("app_role")?.value;

  if (!id || !fullName || !username || !role) {
    return NextResponse.json(
      { message: "Session tidak lengkap." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    id: Number(id),
    full_name: fullName,
    username,
    role,
  });
}