"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, Mail } from "lucide-react"
import { Input } from "@/components/ui/input"
import PasswordStrengthMeter from "@/components/auth/password-strength-meter"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"

export default function SignupForm() {
    const router = useRouter()

    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [checked, setChecked] = useState(false)

    const [showPassword, setShowPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [isSuccess, setIsSuccess] = useState(false)

    const [nameError, setNameError] = useState("")
    const [emailError, setEmailError] = useState("")
    const [passwordError, setPasswordError] = useState("")
    const [submitError, setSubmitError] = useState("")

    const [nameTouched, setNameTouched] = useState(false)
    const [emailTouched, setEmailTouched] = useState(false)
    const [passwordTouched, setPasswordTouched] = useState(false)

    const validateName = (val) => {
        if (!val.trim()) return "Name is required"
        return ""
    }

    const validateEmail = (val) => {
        if (!val.trim()) return "Email is required"
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(val)) return "Please enter a valid email address"
        return ""
    }

    const validatePassword = (val) => {
        if (!val) return "Password is required"
        if (val.length < 6) return "Password must be at least 6 characters"
        return ""
    }

    const handleNameBlur = () => {
        setNameTouched(true)
        setNameError(validateName(name))
    }

    const handleEmailBlur = () => {
        setEmailTouched(true)
        setEmailError(validateEmail(email))
    }

    const handlePasswordBlur = () => {
        setPasswordTouched(true)
        setPasswordError(validatePassword(password))
    }

    const isFormValid =
        name.trim() !== "" &&
        email.trim() !== "" &&
        password.length >= 6 &&
        checked &&
        !nameError &&
        !emailError &&
        !passwordError

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!isFormValid) return

        setIsLoading(true)
        setSubmitError("")

        const supabase = createClient()
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { full_name: name },
                emailRedirectTo: `${window.location.origin}/auth/callback`,
            },
        })

        setIsLoading(false)

        if (error) {
            setSubmitError(error.message)
            return
        }

        if (data?.user?.identities?.length === 0 || data?.user) {
            setIsSuccess(true)
        }
    }

    const handleGoogleSignIn = async () => {
        const supabase = createClient()
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/auth/callback` },
        })
    }

    if (isSuccess) {
        return (
            <div className="w-full flex flex-col items-center justify-center text-center py-4 animate-in fade-in-50 duration-200">
                <div className="w-12 h-12 rounded-full bg-[#FF8E72]/10 border border-[#FF8E72]/20 flex items-center justify-center mb-4">
                    <Mail className="w-5 h-5 text-[#FF8E72]" />
                </div>
                <h2 className="text-xl font-semibold text-white mb-2">Check your inbox</h2>
                <p className="text-sm text-text-body/75 mb-6 max-w-sm leading-relaxed">
                    We've sent a verification link to <span className="text-white font-medium">{email}</span>. Click the link to complete your setup.
                </p>
                <button
                    onClick={() => router.push("/dashboard")}
                    className="text-xs text-text-body/50 hover:text-white transition-colors duration-150 font-medium underline underline-offset-4"
                >
                    Skip for now
                </button>
            </div>
        )
    }

    return (
        <div className="w-full flex flex-col">
            {/* Gradient indicator bar */}
            <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-[#FF8E72] to-[#8B5CF6] mb-6" />

            {/* Title */}
            <h1 className="text-[22px] font-bold text-white mb-1 tracking-tight">
                Create your room
            </h1>
            <p className="text-sm text-text-body/70 mb-7">
                Join thousands of students studying smarter.
            </p>

            {/* Google OAuth Button */}
            <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-3 h-11 px-4 rounded-xl border border-white/8 bg-[#0D0D0D] text-sm text-white hover:bg-white/5 hover:border-white/15 transition-all duration-200 select-none active:scale-[0.98] mb-5"
            >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M12 5.04c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.74 14.97.67 12 .67 7.7.67 3.99 3.14 2.18 6.73l3.66 2.85c.87-2.6 3.3-4.54 6.16-4.54z" />
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06L2.18 4.21C1.43 5.7 1 7.37 1 9.15s.43 3.45 1.18 4.94l3.66-2.85z" />
                    <path fill="#34A853" d="M12 21.33c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84c1.81 3.59 5.52 6.06 9.82 6.06z" />
                </svg>
                Continue with Google
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 h-px bg-white/8" />
                <span className="text-[11px] font-medium text-text-body/35 tracking-wide">or with email</span>
                <div className="flex-1 h-px bg-white/8" />
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                {/* Name field */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="signup-name" className="text-xs font-medium text-white/80">
                        Full Name
                    </label>
                    <Input
                        id="signup-name"
                        type="text"
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value)
                            if (nameTouched) setNameError(validateName(e.target.value))
                        }}
                        onBlur={handleNameBlur}
                        placeholder="Alex K."
                        className={`bg-[#0D0D0D] border-white/8 text-white placeholder:text-text-body/30 rounded-xl h-11 ${nameError && nameTouched ? "border-red-500/50" : ""}`}
                    />
                    {nameError && nameTouched && (
                        <span className="text-[11px] text-red-400">{nameError}</span>
                    )}
                </div>

                {/* Email field */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="signup-email" className="text-xs font-medium text-white/80">
                        Email
                    </label>
                    <Input
                        id="signup-email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                            setEmail(e.target.value)
                            if (emailTouched) setEmailError(validateEmail(e.target.value))
                        }}
                        onBlur={handleEmailBlur}
                        placeholder="you@college.edu"
                        className={`bg-[#0D0D0D] border-white/8 text-white placeholder:text-text-body/30 rounded-xl h-11 ${emailError && emailTouched ? "border-red-500/50" : ""}`}
                    />
                    {emailError && emailTouched && (
                        <span className="text-[11px] text-red-400">{emailError}</span>
                    )}
                </div>

                {/* Password field */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="signup-password" className="text-xs font-medium text-white/80">
                        Password
                    </label>
                    <div className="relative">
                        <Input
                            id="signup-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value)
                                if (passwordTouched) setPasswordError(validatePassword(e.target.value))
                            }}
                            onBlur={handlePasswordBlur}
                            placeholder="••••••••"
                            className={`pr-10 bg-[#0D0D0D] border-white/8 text-white placeholder:text-text-body/30 rounded-xl h-11 ${passwordError && passwordTouched ? "border-red-500/50" : ""}`}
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
                        <span className="text-[11px] text-red-400 mt-1">{passwordError}</span>
                    )}
                </div>

                {/* Terms checkbox */}
                <div className="flex items-start gap-2.5 mt-1 select-none">
                    <input
                        id="terms"
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setChecked(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded border-white/8 bg-[#0D0D0D] accent-[#FF8E72] cursor-pointer"
                    />
                    <label htmlFor="terms" className="text-xs text-text-body/70 cursor-pointer leading-normal">
                        I agree to the{" "}
                        <Link href="/terms" className="text-[#FF8E72] hover:text-[#FF7A5C] font-medium transition-colors">
                            Terms
                        </Link>
                        {" "}and{" "}
                        <Link href="/privacy" className="text-[#FF8E72] hover:text-[#FF7A5C] font-medium transition-colors">
                            Privacy Policy
                        </Link>
                    </label>
                </div>

                {submitError && (
                    <span className="text-[11px] text-red-400 mt-1">{submitError}</span>
                )}

                {/* Submit Button */}
                <button
                    type="submit"
                    disabled={!isFormValid || isLoading}
                    className="w-full h-11 mt-1 rounded-xl bg-[#FF8E72] hover:bg-[#FF7A5C] disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold text-sm flex items-center justify-center transition-all duration-200 active:scale-[0.98]"
                >
                    {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin text-black" />
                    ) : (
                        "Create account"
                    )}
                </button>
            </form>

            {/* Log in link */}
            <p className="mt-6 text-center text-sm text-text-body/60">
                Already have an account?{" "}
                <Link href="/login" className="text-[#FF8E72] hover:text-[#FF7A5C] font-semibold transition-colors">
                    Log in
                </Link>
            </p>

            {/* Legal disclaimer */}
            <p className="mt-5 text-center text-[11px] text-text-body/35 leading-relaxed">
                By continuing you agree to our{" "}
                <Link href="/terms" className="underline underline-offset-2 hover:text-text-body/60 transition-colors">
                    Terms
                </Link>
                {" "}& {" "}
                <Link href="/privacy" className="underline underline-offset-2 hover:text-text-body/60 transition-colors">
                    Privacy Policy
                </Link>
                .
            </p>
        </div>
    )
}