"use client"

import React from "react"
import { usePathname } from "next/navigation"
import { Search, Bell } from "lucide-react"
import UserMenu from "./UserMenu"

export default function Navbar() {
    const pathname = usePathname()

    const getSectionLabel = () => {
        if (!pathname) return "Dashboard"
        if (pathname.includes("/study-rooms")) return "Study Rooms"
        if (pathname.includes("/ai-matching")) return "AI Matching"
        if (pathname.includes("/doubt-solver")) return "Doubt Solver"
        if (pathname.includes("/analytics")) return "Analytics"
        if (pathname.includes("/profile")) return "Profile"
        if (pathname.includes("/settings")) return "Settings"
        return "Dashboard"
    }

    return (
        <header className="h-[60px] w-full bg-surface border-b border-white/8 px-6 flex items-center justify-between sticky top-0 z-30">
            {/* Left: current section breadcrumb */}
            <div className="flex items-center">
                <h1 className="text-text-heading font-medium text-[15px] tracking-wide">
                    {getSectionLabel()}
                </h1>
            </div>

            {/* Center: Search-bar mock button */}
            <div className="hidden sm:flex flex-1 max-w-[320px] mx-4">
                <button
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg border border-white/8 bg-[#171D33] text-text-body/40 text-[13px] hover:border-white/15 transition-all"
                    onClick={() => console.log("Search clicked")}
                >
                    <div className="flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-text-body/40" />
                        <span>Search...</span>
                    </div>
                    <kbd className="h-5 select-none items-center gap-0.5 rounded border border-white/8 bg-surface px-1.5 font-mono text-[9px] font-medium text-text-body/60 flex">
                        <span>⌘</span>K
                    </kbd>
                </button>
            </div>

            {/* Right: Notifications & UserMenu */}
            <div className="flex items-center gap-3.5">
                {/* Notification Bell */}
                <button
                    className="relative w-9 h-9 flex items-center justify-center rounded-lg border border-white/8 bg-[#171D33] text-text-body hover:text-white hover:border-white/15 transition-all"
                    onClick={() => console.log("Open notifications")}
                >
                    <Bell className="w-4 h-4" />
                    {/* Amber status notification badge */}
                    <span className="absolute top-[7px] right-[7px] w-2 h-2 rounded-full bg-brand-amber shadow-sm shadow-brand-amber/35 border-2 border-[#171D33]" />
                </button>

                {/* User Dropdown */}
                <UserMenu />
            </div>
        </header>
    )
}