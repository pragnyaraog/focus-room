import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, Pencil } from 'lucide-react';

export default function MatchingFilters({
  query,
  onQueryChange,
  subject,
  onSubjectChange,
  status,
  onStatusChange,
  subjectOptions = [],
  statusOptions = [],
  clearCustomRef,
}) {
  const [customMode, setCustomMode] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const inputRef = useRef(null);

  // When switching to custom mode, focus the input
  useEffect(() => {
    if (customMode && inputRef.current) {
      inputRef.current.focus();
    }
  }, [customMode]);

  // Register clearCustomMode so parent can call it via clearCustomRef
  useEffect(() => {
    if (clearCustomRef) clearCustomRef.current = clearCustomMode;
  });

  const handleSubjectChange = (e) => {
    const val = e.target.value;
    if (val === '__others__') {
      setCustomMode(true);
      setCustomValue('');
      onSubjectChange('All Subjects'); // reset until user types
    } else {
      onSubjectChange(val);
    }
  };

  const handleCustomInput = (e) => {
    const val = e.target.value;
    setCustomValue(val);
    onSubjectChange(val.trim() || 'All Subjects');
  };

  const clearCustomMode = () => {
    setCustomMode(false);
    setCustomValue('');
    onSubjectChange('All Subjects');
  };

  // The dropdown value — if in custom mode show the sentinel
  const dropdownValue = customMode ? '__others__' : subject;

  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-8">
      {/* Search Bar */}
      <div className="relative flex-1">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737171]" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search students by name or subject..."
          className="w-full bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-10 pr-4 py-2.5 text-xs text-[#FDFDFD] placeholder:text-[#737171] outline-none focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150"
        />
      </div>

      {/* Subject Filter — switches between dropdown and text input */}
      {subjectOptions.length > 1 && <div className="relative min-w-[180px]">
        {customMode ? (
          /* Custom subject text input */
          <div className="flex items-center gap-0 w-full bg-[#1D1D22] border border-[#B36357] ring-1 ring-[#B36357]/25 rounded-lg overflow-hidden">
            <span className="pl-3 pr-1 flex-shrink-0">
              <Pencil className="h-3.5 w-3.5 text-[#B36357]" />
            </span>
            <input
              ref={inputRef}
              type="text"
              value={customValue}
              onChange={handleCustomInput}
              placeholder="Type a subject..."
              className="flex-1 min-w-0 bg-transparent py-2.5 px-2 text-xs text-[#FDFDFD] placeholder:text-[#737171] outline-none font-semibold"
            />
            <button
              onClick={clearCustomMode}
              title="Clear"
              className="flex-shrink-0 px-2.5 py-2.5 text-[#737171] hover:text-[#FDFDFD] transition"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          /* Normal dropdown */
          <>
            <select
              value={dropdownValue}
              onChange={handleSubjectChange}
              className="w-full appearance-none bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-4 pr-10 py-2.5 text-xs text-[#FDFDFD] cursor-pointer outline-none hover:border-[#3A3D43] focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 font-semibold"
            >
              {subjectOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[#1D1D22] text-[#FDFDFD]">
                  {opt}
                </option>
              ))}
              <option value="__others__" className="bg-[#1D1D22] text-[#B36357]">
                Others (type a subject)
              </option>
            </select>
            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737171] pointer-events-none" />
          </>
        )}
      </div>}

      {/* Status Select Filter */}
      <div className="relative min-w-[130px]">
        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="w-full appearance-none bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-4 pr-10 py-2.5 text-xs text-[#FDFDFD] cursor-pointer outline-none hover:border-[#3A3D43] focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 font-semibold"
        >
          {statusOptions.map((opt) => (
            <option key={opt} value={opt} className="bg-[#1D1D22] text-[#FDFDFD]">
              {opt}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737171] pointer-events-none" />
      </div>
    </div>
  );
}
