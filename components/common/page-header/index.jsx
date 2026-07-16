import React from 'react';
import { ChevronRight } from 'lucide-react';

export default function PageHeader({ 
  title, 
  subtitle, 
  breadcrumbs = [], 
  action 
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-white/[0.04] mb-6 shrink-0">
      <div className="space-y-1">
        {/* Breadcrumbs */}
        {breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 text-[9px] text-[#94A3B8] font-semibold tracking-wider uppercase">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <ChevronRight className="w-2.5 h-2.5 text-[#64748B]" />}
                <span className={idx === breadcrumbs.length - 1 ? "text-[#D98372]" : "hover:text-[#F8FAFC] transition-colors cursor-pointer"}>
                  {crumb}
                </span>
              </React.Fragment>
            ))}
          </nav>
        )}
        
        {/* Title */}
        <h1 className="text-lg font-bold tracking-tight text-[#F8FAFC]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
          {title}
        </h1>
        
        {/* Subtitle */}
        {subtitle && (
          <p className="text-xs text-[#94A3B8] font-light max-w-xl">
            {subtitle}
          </p>
        )}
      </div>

      {/* Action Slot */}
      {action && (
        <div className="flex items-center gap-2 shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}
