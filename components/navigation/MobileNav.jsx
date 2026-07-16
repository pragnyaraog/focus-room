"use client"

import React, { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import {
    Home,
    Users,
    Target,
    MessageSquare,
    BarChart2,
    User,
    Settings,
    Menu
} from "lucide-react"
import { Sheet, SheetTrigger, SheetContent, SheetClose } from "@/components/ui/sheet"
import Logo from "@/components/common/Logo"
import { Separator } from "@/components/ui/separator"

export default function MobileNav() {
    const pathname = usePathname()
    const router = useRouter()
    const [isOpen, setIsOpen] = useState(false)

    const navItems = [
        { label: "Dashboard", icon: Home, href: "/dashboard" },
        { label: "Study Rooms", icon: Users, href: "/study-rooms" },
        { label: "AI Matching", icon: Target, href: "/ai-matching" },
        { label: "Doubt Solver", icon: MessageSquare, href: "/doubt-solver" },
        { label: "Analytics", icon: BarChart2, href: "/analytics" },
    ]

    const bottomItems = [
        { label: "Profile", icon: User, href: "/profile" },
        { label: "Settings", icon: Settings, href: "/settings" },
    ]

    const isActive = (href) => {
        if (!pathname) return false
        if (href === "/dashboard") {
            return pathname === href
        }
        return pathname.startsWith(href)
    }

    // 5 items for mobile bottom bar: Home, Rooms, AI (Doubt Solver), Analytics, Profile
    const bottomTabBarItems = [
        { label: "Home", icon: Home, href: "/dashboard" },
        { label: "Rooms", icon: Users, href: "/study-rooms" },
        { label: "AI", icon: MessageSquare, href: "/doubt-solver" },
        { label: "Analytics", icon: BarChart2, href: "/analytics" },
        { label: "Profile", icon: User, href: "/profile" },
    ]

    return (
        <div className="md:hidden">
            {/* Top Mobile Action Bar */}
            <div className="fixed top-0 left-0 right-0 h-[60px] bg-surface border-b border-white/8 px-4 flex items-center justify-between z-30">
                <Sheet open={isOpen} onOpenChange={setIsOpen}>
                    <SheetTrigger asChild>
                        <button className="w-9 h-9 flex items-center justify-center rounded-lg border border-white/8 bg-[#171D33] text-text-body hover:text-white transition-all">
                            <Menu className="w-5 h-5" />
                        </button>
                    </SheetTrigger>
                    <SheetContent side="left" className="w-[248px] bg-surface p-0 flex flex-col justify-between h-full border-r border-white/8">
                        <div className="flex flex-col w-full">
                            {/* Drawer Top Header */}
                            <div className="h-[60px] flex items-center px-5 border-b border-white/8">
                                <Logo expanded={true} />
                            </div>

                            {/* Drawer Navigation Links */}
                            <nav className="flex flex-col gap-1 py-4 w-full">
                                {navItems.map((item) => (
                                    <SheetClose asChild key={item.label}>
                                        <Link
                                            href={item.href}
                                            className={`flex items-center h-12 px-5 gap-3.5 border-l-[3px] transition-all duration-150 ${isActive(item.href)
                                                    ? "bg-[#171D33] text-white border-brand-amber font-medium"
                                                    : "text-text-body border-transparent hover:bg-white/5"
                                                }`}
                                        >
                                            <item.icon
                                                className={`w-5 h-5 flex-shrink-0 ${isActive(item.href) ? "text-brand-amber-light" : "text-text-body"}`}
                                                fill={isActive(item.href) ? "currentColor" : "none"}
                                            />
                                            <span className="text-[13.5px] tracking-wide">{item.label}</span>
                                        </Link>
                                    </SheetClose>
                                ))}
                            </nav>
                        </div>

                        {/* Bottom actions inside Drawer */}
                        <div className="flex flex-col w-full pb-4">
                            <div className="px-4 mb-2">
                                <Separator />
                            </div>
                            <div className="flex flex-col gap-1 w-full">
                                {bottomItems.map((item) => (
                                    <SheetClose asChild key={item.label}>
                                        <Link
                                            href={item.href}
                                            className={`flex items-center h-12 px-5 gap-3.5 border-l-[3px] transition-all duration-150 ${isActive(item.href)
                                                    ? "bg-[#171D33] text-white border-brand-amber font-medium"
                                                    : "text-text-body border-transparent hover:bg-white/5"
                                                }`}
                                        >
                                            <item.icon
                                                className={`w-5 h-5 flex-shrink-0 ${isActive(item.href) ? "text-brand-amber-light" : "text-text-body"}`}
                                                fill={isActive(item.href) ? "currentColor" : "none"}
                                            />
                                            <span className="text-[13.5px] tracking-wide">{item.label}</span>
                                        </Link>
                                    </SheetClose>
                                ))}
                            </div>
                        </div>
                    </SheetContent>
                </Sheet>

                {/* Center Logo */}
                <Logo expanded={true} />

                {/* Right User Avatar */}
                <div
                    className="w-9 h-9 rounded-full bg-brand-violet/10 border border-brand-violet/20 flex items-center justify-center text-[13px] font-semibold text-brand-violet-light select-none cursor-pointer"
                    onClick={() => router.push("/profile")}
                >
                    AK
                </div>
            </div>

            {/* Bottom Fixed Navigation Bar */}
            <nav className="fixed bottom-0 left-0 right-0 h-[60px] bg-surface border-t border-white/8 px-4 flex items-center justify-around z-30 pb-safe">
                {bottomTabBarItems.map((item) => {
                    const active = isActive(item.href)
                    return (
                        <Link
                            key={item.label}
                            href={item.href}
                            className="flex flex-col items-center justify-center flex-1 h-full gap-0.5 text-center group"
                        >
                            <item.icon
                                className={`w-5 h-5 transition-colors ${active ? "text-brand-amber-light" : "text-text-body group-hover:text-white"}`}
                                fill={active ? "currentColor" : "none"}
                            />
                            <span className={`text-[10px] font-medium tracking-wide transition-colors ${active ? "text-brand-amber" : "text-text-body group-hover:text-white"}`}>
                                {item.label}
                            </span>
                        </Link>
                    )
                })}
            </nav>
        </div>
    )
}