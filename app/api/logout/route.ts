import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ success: true });

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };

  response.cookies.set("app_session", "", cookieOptions);
  response.cookies.set("app_user_id", "", cookieOptions);
  response.cookies.set("app_user_name", "", cookieOptions);
  response.cookies.set("app_username", "", cookieOptions);
  response.cookies.set("app_role", "", cookieOptions);

  return response;
}