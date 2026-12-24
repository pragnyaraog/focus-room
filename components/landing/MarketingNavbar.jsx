"use client"

import React, { useState } from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"
import Logo from "@/components/common/Logo"

export default function MarketingNavbar() {
    const [mobileOpen, setMobileOpen] = useState(false)

    const navLinks = [
        { label: "Home", href: "/" },
        { label: "How it works", href: "/#how-it-works" },
        { label: "Features", href: "/#features" },
    ]

    return (
        <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-[#000000]/80 backdrop-blur-xl">
            <div className="max-w-7xl mx-auto px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Logo */}
                    <Link href="/">
                        <Logo expanded={true} />
                    </Link>

                    {/* Desktop Nav Links */}
                    <div className="hidden md:flex items-center gap-8">
                        {navLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                className="text-xs text-text-body/80 hover:text-white transition-colors duration-200"
                            >
                                {link.label}
                            </a>
                        ))}
                    </div>

                    {/* Desktop CTA */}
                    <div className="hidden md:flex items-center gap-5">
                        <Link href="/login" className="text-xs text-text-body/80 hover:text-white transition-colors duration-200">
                            Log in
                        </Link>
                        <Link href="/signup" className="inline-flex w-fit min-w-max items-center justify-center whitespace-nowrap text-center leading-none bg-[#FF8E72] hover:bg-[#FF7A5C] text-black text-xs font-semibold px-5 py-2.5 rounded-full transition-all duration-200">
                            Get started
                        </Link>
                    </div>

                    {/* Mobile hamburger */}
                    <button
                        className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg text-text-body hover:text-white transition-colors"
                        onClick={() => setMobileOpen(!mobileOpen)}
                    >
                        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile dropdown */}
            {mobileOpen && (
                <div className="md:hidden bg-[#000000]/95 backdrop-blur-xl border-t border-white/5 animate-in slide-in-from-top-2 duration-200">
                    <div className="px-6 py-4 flex flex-col gap-3">
                        {navLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                onClick={() => setMobileOpen(false)}
                                className="text-xs text-text-body/80 hover:text-white transition-colors py-2"
                            >
                                {link.label}
                            </a>
                        ))}
                        <div className="border-t border-white/8 pt-3 mt-1 flex flex-col gap-3">
                            <Link href="/login" onClick={() => setMobileOpen(false)} className="text-xs text-text-body/80 hover:text-white transition-colors py-1 block">
                                Log in
                            </Link>
                            <Link href="/signup" onClick={() => setMobileOpen(false)} className="inline-flex w-full items-center justify-center whitespace-nowrap text-center leading-none bg-[#FF8E72] hover:bg-[#FF7A5C] text-black text-xs font-semibold px-5 py-2.5 rounded-full transition-all duration-200">
                                Get started
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </nav>
    )
}
