"use client"

import React from "react"
import { usePathname } from "next/navigation"
import {
    Home,
    Users,
    Target,
    MessageSquare,
    BarChart2,
    User,
    Settings,
    ChevronLeft,
    ChevronRight
} from "lucide-react"
import Logo from "@/components/common/Logo"
import SidebarItem from "./SidebarItem"
import { Separator } from "@/components/ui/separator"

export default function Sidebar({ collapsed, onToggle }) {
    const pathname = usePathname()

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

    return (
        <aside
            className={`fixed left-0 top-0 bottom-0 z-40 bg-surface border-r border-white/8 flex flex-col justify-between transition-all duration-300 hidden md:flex ${collapsed ? "w-16" : "w-[248px]"
                }`}
        >
            <div className="flex flex-col w-full">
                {/* Top Header/Logo */}
                <div className={`h-[60px] flex items-center border-b border-white/8 ${collapsed ? "justify-center" : "px-5"}`}>
                    <Logo expanded={!collapsed} />
                </div>

                {/* Primary Navigation */}
                <nav className="flex flex-col gap-1 py-4 w-full">
                    {navItems.map((item) => (
                        <SidebarItem
                            key={item.label}
                            label={item.label}
                            icon={item.icon}
                            href={item.href}
                            active={isActive(item.href)}
                            collapsed={collapsed}
                        />
                    ))}
                </nav>
            </div>

            <div className="flex flex-col w-full">
                {/* Divider */}
                <div className="px-4 mb-2">
                    <Separator />
                </div>

                {/* Bottom items & Collapse action */}
                <div className="flex flex-col gap-1 pb-4 w-full">
                    {bottomItems.map((item) => (
                        <SidebarItem
                            key={item.label}
                            label={item.label}
                            icon={item.icon}
                            href={item.href}
                            active={isActive(item.href)}
                            collapsed={collapsed}
                        />
                    ))}

                    {/* Collapse toggle button */}
                    <button
                        onClick={onToggle}
                        className="flex items-center justify-center h-12 w-full text-text-body hover:bg-white/5 hover:text-white transition-colors duration-150 border-l-[3px] border-transparent"
                        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    >
                        {collapsed ? (
                            <ChevronRight className="w-5 h-5 text-text-body" />
                        ) : (
                            <div className="flex items-center gap-3.5 px-5 w-full justify-start">
                                <ChevronLeft className="w-5 h-5 text-text-body flex-shrink-0" />
                                <span className="text-[13.5px] tracking-wide">Collapse</span>
                            </div>
                        )}
                    </button>
                </div>
            </div>
        </aside>
    )
}