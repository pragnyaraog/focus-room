"use client";

import React, { createContext, useContext, useState } from 'react';

const TabsContext = createContext();

export function Tabs({ defaultValue, onValueChange, children, className = '' }) {
  const [value, setValue] = useState(defaultValue);

  const handleValueChange = (newValue) => {
    setValue(newValue);
    onValueChange?.(newValue);
  };

  return (
    <TabsContext.Provider value={{ value, onValueChange: handleValueChange }}>
      <div className={`w-full ${className}`}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export function TabsList({ children, className = '' }) {
  return (
    <div className={`flex items-center space-x-6 border-b border-[#2A2D33] overflow-x-auto scrollbar-none ${className}`}>
      {children}
    </div>
  );
}

export function TabsTrigger({ value, children, className = '' }) {
  const context = useContext(TabsContext);
  if (!context) throw new Error("TabsTrigger must be used within Tabs");

  const isActive = context.value === value;

  return (
    <button
      type="button"
      onClick={() => context.onValueChange(value)}
      className={`
        relative pb-3 text-sm font-semibold transition-colors outline-none whitespace-nowrap
        ${isActive ? 'text-[#FDFDFD]' : 'text-[#9E9B9A] hover:text-[#FDFDFD]'}
        ${className}
      `}
      aria-selected={isActive}
    >
      {children}
      {isActive && (
        <div className="absolute bottom-0 left-0 w-full h-[2px] bg-[#B36357]" />
      )}
    </button>
  );
}

export function TabsContent({ value, children, className = '' }) {
  const context = useContext(TabsContext);
  if (!context) throw new Error("TabsContent must be used within Tabs");

  if (context.value !== value) return null;

  return (
    <div className={`mt-6 animate-in fade-in duration-300 ${className}`}>
      {children}
    </div>
  );
}
