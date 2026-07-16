import * as React from "react"
import { cn } from "@/lib/utils"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-white/8 bg-[#0D0D0D] px-3 py-2 text-sm text-white placeholder:text-text-body/40 focus:border-brand-amber focus:ring-2 focus:ring-brand-amber/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-150",
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Input.displayName = "Input"

export { Input }
