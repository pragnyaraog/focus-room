"use client"

import { usePathname } from "next/navigation"
import MainLayout from "@/components/layout/MainLayout"

export default function DashboardLayout({ children }) {
  const pathname = usePathname()

  // Whiteboard needs full-screen — skip shell layout entirely
  if (pathname?.startsWith("/whiteboard")) {
    return <>{children}</>
  }

  return <MainLayout>{children}</MainLayout>
}
