"use client"

import React, { useState } from "react"
import Link from "next/link"
import { Loader2, Mail, ArrowLeft } from "lucide-react"

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("")
    const [emailError, setEmailError] = useState("")
    const [emailTouched, setEmailTouched] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [sent, setSent] = useState(false)

    const validateEmail = (val) => {
        if (!val.trim()) return "Email is required"
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return "Please enter a valid email"
        return ""
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        setEmailTouched(true)
        const err = validateEmail(email)
        setEmailError(err)
        if (err) return
        setIsLoading(true)
        setTimeout(() => {
            setIsLoading(false)
            setSent(true)
        }, 800)
    }

    if (sent) {
        return (
            <div className="w-full flex flex-col items-center text-center animate-in fade-in-50 duration-200">
                {/* Icon */}
                <div className="w-14 h-14 rounded-full bg-[#FF8E72]/10 border border-[#FF8E72]/20 flex items-center justify-center mb-5">
                    <Mail className="w-6 h-6 text-[#FF8E72]" />
                </div>

                <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-5 mx-auto" />

                <h1 className="text-[22px] font-bold text-white mb-2 tracking-tight">Check your inbox</h1>
                <p className="text-sm text-text-body/65 leading-relaxed mb-6 max-w-xs">
                    We've sent a password reset link to{" "}
                    <span className="text-white font-medium">{email}</span>. It expires in 15 minutes.
                </p>

                <button
                    onClick={() => { setSent(false); setEmail(""); setEmailTouched(false) }}
                    className="text-xs text-text-body/45 hover:text-white transition-colors font-medium underline underline-offset-4 mb-6"
                >
                    Didn't get it? Send again
                </button>

                <Link href="/login" className="flex items-center gap-1.5 text-xs text-text-body/45 hover:text-white transition-colors">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to log in
                </Link>
            </div>
        )
    }

    return (
        <div className="w-full flex flex-col">
            {/* Gradient bar */}
            <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-6" />

            <h1 className="text-[22px] font-bold text-white mb-1 tracking-tight">Forgot your password?</h1>
            <p className="text-sm text-text-body/70 mb-7">
                Enter the email you signed up with and we'll send you a reset link.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="forgot-email" className="text-xs font-medium text-white/80">
                        Email
                    </label>
                    <input
                        id="forgot-email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                            setEmail(e.target.value)
                            if (emailTouched) setEmailError(validateEmail(e.target.value))
                        }}
                        onBlur={() => { setEmailTouched(true); setEmailError(validateEmail(email)) }}
                        placeholder="you@college.edu"
                        className={`h-11 px-4 rounded-xl border ${emailError && emailTouched ? "border-red-500/50" : "border-white/8"} bg-[#0D0D0D] text-white text-sm placeholder:text-text-body/30 focus:outline-none focus:border-[#FF8E72]/40 transition-colors`}
                    />
                    {emailError && emailTouched && (
                        <span className="text-[11px] text-red-400">{emailError}</span>
                    )}
                </div>

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 mt-1 rounded-xl bg-[#FF8E72] hover:bg-[#FF7A5C] disabled:opacity-60 disabled:cursor-not-allowed text-black font-semibold text-sm flex items-center justify-center transition-all duration-200 active:scale-[0.98]"
                >
                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin text-black" /> : "Send reset link"}
                </button>
            </form>

            <Link
                href="/login"
                className="mt-6 flex items-center justify-center gap-1.5 text-sm text-text-body/50 hover:text-white transition-colors"
            >
                <ArrowLeft className="w-4 h-4" />
                Back to log in
            </Link>
        </div>
    )
}