import React, { useState } from "react"
import Link from "next/link"

export default function SidebarItem({
    label,
    icon: Icon,
    href,
    active,
    collapsed,
}) {
    const [isHovered, setIsHovered] = useState(false)

    // Active state styling
    const activeClass = active
        ? "bg-[#171D33] text-white border-l-[3px] border-brand-amber font-medium"
        : "text-text-body hover:bg-white/5 hover:text-white border-l-[3px] border-transparent"

    return (
        <div
            className="relative w-full"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <Link
                href={href}
                className={`flex items-center h-12 w-full transition-all duration-150 ${activeClass} ${collapsed ? "justify-center px-0" : "px-5 gap-3.5"
                    }`}
            >
                {/* Render Icon with fill if active */}
                <Icon
                    className={`w-5 h-5 flex-shrink-0 transition-colors ${active ? "text-brand-amber-light" : "text-text-body group-hover:text-white"
                        }`}
                    fill={active ? "currentColor" : "none"}
                />

                {/* Render label if sidebar is expanded */}
                {!collapsed && <span className="text-[13.5px] tracking-wide">{label}</span>}
            </Link>

            {/* Tooltip in collapsed mode */}
            {collapsed && isHovered && (
                <div className="absolute left-[68px] top-1/2 -translate-y-1/2 z-50 bg-surface border border-white/8 text-white text-[12px] px-2.5 py-1.5 rounded-md whitespace-nowrap shadow-lg shadow-black/30 pointer-events-none animate-in fade-in-80 slide-in-from-left-1 duration-150">
                    {label}
                </div>
            )}
        </div>
    )
}