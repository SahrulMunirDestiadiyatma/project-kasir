import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type AppUser = {
  id: number;
  full_name: string;
  username: string;
  role: "kasir" | "admin" | "owner";
};

export async function POST(request: Request) {
  const body = await request.json();

  const username = String(body.username || "").trim();
  const password = String(body.password || "");

  if (!username || !password) {
    return NextResponse.json(
      { message: "Username dan password wajib diisi." },
      { status: 400 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const sessionToken = process.env.APP_SESSION_TOKEN;

  if (!supabaseUrl || !supabaseAnonKey || !sessionToken) {
    return NextResponse.json(
      { message: "Konfigurasi login belum lengkap." },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
    },
  });

  const { data, error } = await supabase.rpc("login_app_user", {
    username_input: username,
    password_input: password,
  });

  if (error) {
    return NextResponse.json(
      { message: "Login gagal: " + error.message },
      { status: 500 }
    );
  }

  const user = Array.isArray(data) ? (data[0] as AppUser | undefined) : undefined;

  if (!user) {
    return NextResponse.json(
      { message: "Username atau password salah." },
      { status: 401 }
    );
  }

  const response = NextResponse.json({
    success: true,
    user,
  });

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  };

  response.cookies.set("app_session", sessionToken, cookieOptions);
  response.cookies.set("app_user_id", String(user.id), cookieOptions);
  response.cookies.set("app_user_name", user.full_name, cookieOptions);
  response.cookies.set("app_username", user.username, cookieOptions);
  response.cookies.set("app_role", user.role, cookieOptions);

  return response;
}