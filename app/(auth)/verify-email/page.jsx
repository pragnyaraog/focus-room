"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Mail, RefreshCw, CheckCircle2 } from "lucide-react"
import Link from "next/link"

export default function VerifyEmailPage() {
  const router = useRouter()
  const [canResend, setCanResend] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const [resendCount, setResendCount] = useState(0)
  const [verified, setVerified] = useState(false)

  // Countdown timer for resend
  useEffect(() => {
    if (canResend) return
    const interval = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(interval)
          setCanResend(true)
          return 0
        }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [canResend, resendCount])

  const handleResend = () => {
    if (!canResend) return
    setCanResend(false)
    setCountdown(60)
    setResendCount((c) => c + 1)
    console.log("Mock: resend verification email")
  }

  // Mock: simulate verification after 3 seconds (demo only)
  // In production this would be handled via URL token
  if (verified) {
    return (
      <div className="w-full flex flex-col items-center text-center animate-in fade-in-50 duration-200">
        <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-5">
          <CheckCircle2 className="w-6 h-6 text-emerald-400" />
        </div>
        <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-5 mx-auto" />
        <h1 className="text-[22px] font-bold text-white mb-2 tracking-tight">Email verified!</h1>
        <p className="text-sm text-text-body/65 mb-7">Your account is all set. Let's get you into your room.</p>
        <button
          onClick={() => router.push("/dashboard")}
          className="w-full h-11 rounded-xl bg-[#FF8E72] hover:bg-[#FF7A5C] text-black font-semibold text-sm flex items-center justify-center transition-all duration-200 active:scale-[0.98]"
        >
          Go to dashboard
        </button>
      </div>
    )
  }

  return (
    <div className="w-full flex flex-col items-center text-center">
      {/* Icon */}
      <div className="w-14 h-14 rounded-full bg-[#FF8E72]/10 border border-[#FF8E72]/20 flex items-center justify-center mb-5">
        <Mail className="w-6 h-6 text-[#FF8E72]" />
      </div>

      {/* Gradient bar */}
      <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-6 mx-auto" />

      <h1 className="text-[22px] font-bold text-white mb-2 tracking-tight">Verify your email</h1>
      <p className="text-sm text-text-body/65 leading-relaxed mb-2 max-w-xs">
        We sent a verification link to your email address. Click it to activate your account.
      </p>
      <p className="text-xs text-text-body/40 mb-8">Check your spam folder if you don't see it.</p>

      {/* Resend button */}
      <button
        onClick={handleResend}
        disabled={!canResend}
        className={`flex items-center gap-2 text-sm font-medium transition-all duration-200 mb-6 ${
          canResend
            ? "text-[#FF8E72] hover:text-[#FF7A5C] cursor-pointer"
            : "text-text-body/30 cursor-not-allowed"
        }`}
      >
        <RefreshCw className={`w-4 h-4 ${!canResend ? "opacity-40" : ""}`} />
        {canResend ? "Resend email" : `Resend in ${countdown}s`}
      </button>

      {/* Dev shortcut — only for demo */}
      <button
        onClick={() => setVerified(true)}
        className="text-[11px] text-text-body/25 hover:text-text-body/50 transition-colors underline underline-offset-2 mb-6"
      >
        (Demo: simulate verification)
      </button>

      {/* Divider */}
      <div className="w-full h-px bg-white/5 mb-6" />

      <p className="text-sm text-text-body/60">
        Wrong email?{" "}
        <Link href="/signup" className="text-[#FF8E72] hover:text-[#FF7A5C] font-semibold transition-colors">
          Sign up again
        </Link>
      </p>

      <Link
        href="/login"
        className="mt-4 text-xs text-text-body/40 hover:text-white transition-colors"
      >
        Already verified? Log in
      </Link>
    </div>
  )
}
