import React from "react";

export default function Logo({ expanded = true, className = "" }) {
    return (
        <div className={`flex items-center select-none ${className}`}>
            {/* Wordmark */}
            {expanded && (
                <span className="font-bold text-[20px] tracking-tight text-white font-sans">
                    study<span className="text-[#FF8E72]">room</span>
                </span>
            )}
        </div>
    );
}