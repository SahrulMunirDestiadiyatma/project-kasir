import type { Metadata } from "next";
import "../app/globals.css";
import Sidebar from "../components/Sidebar";

export const metadata: Metadata = {
  title: "Project Kasir",
  description: "Sistem kasir makanan",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>
        <div className="flex min-h-screen bg-slate-100">
          <Sidebar />
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}