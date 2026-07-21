import React from 'react';

export default function UserMessage({ messageText = '' }) {
  return (
    <div className="flex gap-4 group justify-end">
      {/* Message Content Bubble */}
      <div className="flex-1 min-w-0 max-w-[640px] text-right">
        <div className="flex items-center justify-end gap-2 mb-1.5 select-none">
          <span className="text-[11px] font-bold text-[#9E9B9A]">You</span>
        </div>
        <div className="inline-block text-left text-xs text-[#FDFDFD] leading-relaxed break-words py-2 px-3.5 bg-[#B36357]/[0.06] border-r-2 border-[#B36357]/60 rounded-xl rounded-tr-none whitespace-pre-wrap font-medium">
          {messageText}
        </div>
      </div>

      {/* Avatar column */}
      <div className="shrink-0 w-8 select-none">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-[#0D0F12] bg-[#B36357]">
          YO
        </div>
      </div>
    </div>
  );
}
