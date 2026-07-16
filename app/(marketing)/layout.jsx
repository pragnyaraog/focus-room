import React from "react"
import MarketingNavbar from "@/components/landing/MarketingNavbar"
import Footer from "@/components/layout/footer"

export default function MarketingLayout({ children }) {
  return (
    <div className="min-h-screen bg-background text-white flex flex-col">
      <MarketingNavbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
