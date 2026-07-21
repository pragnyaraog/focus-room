"use client"

import React, { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react"
import PasswordStrengthMeter from "@/components/auth/password-strength-meter"
import Link from "next/link"

export default function ResetPasswordPage() {
    const router = useRouter()
    const [password, setPassword] = useState("")
    const [confirm, setConfirm] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirm, setShowConfirm] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [done, setDone] = useState(false)

    const [passwordError, setPasswordError] = useState("")
    const [confirmError, setConfirmError] = useState("")
    const [passwordTouched, setPasswordTouched] = useState(false)
    const [confirmTouched, setConfirmTouched] = useState(false)

    const validatePassword = (val) => {
        if (!val) return "Password is required"
        if (val.length < 8) return "Must be at least 8 characters"
        return ""
    }

    const validateConfirm = (val, pw) => {
        if (!val) return "Please confirm your password"
        if (val !== pw) return "Passwords don't match"
        return ""
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        setPasswordTouched(true)
        setConfirmTouched(true)
        const pErr = validatePassword(password)
        const cErr = validateConfirm(confirm, password)
        setPasswordError(pErr)
        setConfirmError(cErr)
        if (pErr || cErr) return
        setIsLoading(true)
        setTimeout(() => {
            setIsLoading(false)
            setDone(true)
        }, 800)
    }

    if (done) {
        return (
            <div className="w-full flex flex-col items-center text-center animate-in fade-in-50 duration-200">
                <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-5">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-5 mx-auto" />
                <h1 className="text-[22px] font-bold text-white mb-2 tracking-tight">Password updated!</h1>
                <p className="text-sm text-text-body/65 leading-relaxed mb-7 max-w-xs">
                    Your password has been reset successfully. Log in with your new password.
                </p>
                <button
                    onClick={() => router.push("/login")}
                    className="w-full h-11 rounded-xl bg-[#FF8E72] hover:bg-[#FF7A5C] text-black font-semibold text-sm flex items-center justify-center transition-all duration-200 active:scale-[0.98]"
                >
                    Go to log in
                </button>
            </div>
        )
    }

    return (
        <div className="w-full flex flex-col">
            {/* Gradient bar */}
            <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-6" />

            <h1 className="text-[22px] font-bold text-white mb-1 tracking-tight">Set a new password</h1>
            <p className="text-sm text-text-body/70 mb-7">
                Choose something secure. You'll use this to log in going forward.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                {/* New password */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="reset-password" className="text-xs font-medium text-white/80">New password</label>
                    <div className="relative">
                        <input
                            id="reset-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value)
                                if (passwordTouched) setPasswordError(validatePassword(e.target.value))
                            }}
                            onBlur={() => { setPasswordTouched(true); setPasswordError(validatePassword(password)) }}
                            placeholder="Min. 8 characters"
                            className={`w-full h-11 px-4 pr-10 rounded-xl border ${passwordError && passwordTouched ? "border-red-500/50" : "border-white/8"} bg-[#0D0D0D] text-white text-sm placeholder:text-text-body/30 focus:outline-none focus:border-[#FF8E72]/40 transition-colors`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-body/40 hover:text-white transition-colors"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                    <PasswordStrengthMeter password={password} />
                    {passwordError && passwordTouched && (
                        <span className="text-[11px] text-red-400 mt-0.5">{passwordError}</span>
                    )}
                </div>

                {/* Confirm password */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="reset-confirm" className="text-xs font-medium text-white/80">Confirm password</label>
                    <div className="relative">
                        <input
                            id="reset-confirm"
                            type={showConfirm ? "text" : "password"}
                            value={confirm}
                            onChange={(e) => {
                                setConfirm(e.target.value)
                                if (confirmTouched) setConfirmError(validateConfirm(e.target.value, password))
                            }}
                            onBlur={() => { setConfirmTouched(true); setConfirmError(validateConfirm(confirm, password)) }}
                            placeholder="Repeat password"
                            className={`w-full h-11 px-4 pr-10 rounded-xl border ${confirmError && confirmTouched ? "border-red-500/50" : "border-white/8"} bg-[#0D0D0D] text-white text-sm placeholder:text-text-body/30 focus:outline-none focus:border-[#FF8E72]/40 transition-colors`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirm(!showConfirm)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-body/40 hover:text-white transition-colors"
                        >
                            {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                    {confirmError && confirmTouched && (
                        <span className="text-[11px] text-red-400">{confirmError}</span>
                    )}
                </div>

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 mt-1 rounded-xl bg-[#FF8E72] hover:bg-[#FF7A5C] disabled:opacity-60 disabled:cursor-not-allowed text-black font-semibold text-sm flex items-center justify-center transition-all duration-200 active:scale-[0.98]"
                >
                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin text-black" /> : "Update password"}
                </button>
            </form>

            <p className="mt-6 text-center text-sm text-text-body/60">
                Remembered it?{" "}
                <Link href="/login" className="text-[#FF8E72] hover:text-[#FF7A5C] font-semibold transition-colors">
                    Log in
                </Link>
            </p>
        </div>
    )
}