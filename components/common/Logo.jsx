import React from "react";

export default function Logo({ expanded = true, className = "" }) {
    return (
        <div className={`flex items-center select-none ${className}`}>
            {/* Wordmark */}
            {expanded && (
                <span className="font-bold text-[20px] tracking-tight text-white font-sans">
                    AI Focus<span className="text-[#FF8E72]">Room</span>
                </span>
            )}
        </div>
    );
}
