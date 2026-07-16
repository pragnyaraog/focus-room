import React from "react"

export default function PasswordStrengthMeter({ password = "" }) {
    const getStrength = () => {
        if (!password) return 0
        let score = 0
        if (password.length >= 6) score += 1
        if (password.length >= 10) score += 1
        const hasLetters = /[a-zA-Z]/.test(password)
        const hasNumbers = /[0-9]/.test(password)
        const hasSymbols = /[^a-zA-Z0-9]/.test(password)
        if (hasLetters && hasNumbers) score += 1
        if (hasSymbols) score += 1
        if (score <= 1) return 1  // Weak
        if (score === 2) return 2 // Medium
        return 3                  // Strong
    }

    const strength = getStrength()

    const meta = () => {
        if (strength === 1) return { text: "Weak", textColor: "text-red-400", bar: "bg-red-500" }
        if (strength === 2) return { text: "Medium", textColor: "text-amber-400", bar: "bg-amber-400" }
        if (strength === 3) return { text: "Strong", textColor: "text-emerald-400", bar: "bg-emerald-500" }
        return { text: "", textColor: "text-transparent", bar: "bg-white/5" }
    }

    const { text, textColor, bar } = meta()

    return (
        <div className="w-full mt-2">
            {/* 3-segment bar */}
            <div className="flex gap-1 w-full">
                {[1, 2, 3].map((seg) => (
                    <div
                        key={seg}
                        className={`h-[3px] flex-1 rounded-full transition-all duration-300 ${strength >= seg ? bar : "bg-white/[0.06]"
                            }`}
                    />
                ))}
            </div>

            {/* Label */}
            {password && (
                <div className="flex justify-between items-center mt-1.5 text-[11px] font-medium">
                    <span className="text-text-body/40">Security rating</span>
                    <span className={textColor}>{text}</span>
                </div>
            )}
        </div>
    )
}