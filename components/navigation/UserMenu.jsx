"use client"

import React from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator
} from "@/components/ui/dropdown-menu"
import { User, Settings, LogOut } from "lucide-react"
import { useAuth } from "@/context/AuthContext"

export default function UserMenu() {
    const router = useRouter()
    const { profile } = useAuth()

    const handleLogout = async () => {
        const supabase = createClient()
        await supabase.auth.signOut()
        router.push("/login")
        router.refresh()
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger className="focus:outline-none group">
                <div className="w-9 h-9 rounded-full bg-brand-violet/10 border border-brand-violet/20 group-hover:border-brand-violet/45 transition-colors flex items-center justify-center cursor-pointer select-none text-[13px] font-semibold text-brand-violet-light overflow-hidden">
                    {profile?.avatar_url ? (
                        <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                        profile?.full_name ? profile.full_name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'
                    )}
                </div>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" sideOffset={6}>
                <DropdownMenuItem onClick={() => router.push("/profile")} className="gap-2">
                    <User className="w-4 h-4 text-text-body/60" />
                    <span>Profile</span>
                </DropdownMenuItem>

                <DropdownMenuItem onClick={() => router.push("/settings")} className="gap-2">
                    <Settings className="w-4 h-4 text-text-body/60" />
                    <span>Settings</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                    onClick={handleLogout}
                    className="text-red-400 hover:text-red-300 focus:text-red-300 focus:bg-red-500/10 gap-2"
                >
                    <LogOut className="w-4 h-4" />
                    <span>Log out</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
