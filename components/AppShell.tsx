"use client";

import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const isSelfOrderPage = pathname.startsWith("/self-order");
  const isStrukPage =
    pathname.startsWith("/struk") || pathname.startsWith("/struk-kitchen");

  const hidePosSidebar = isSelfOrderPage || isStrukPage;

  if (hidePosSidebar) {
    return <main className="min-h-screen bg-slate-100">{children}</main>;
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />
      <main className="flex-1">{children}</main>
    </div>
  );
}