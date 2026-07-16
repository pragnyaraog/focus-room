"use client"

import React, { useState } from 'react'

export function Tabs({ defaultValue, value, onValueChange, className = '', children }) {
  const [activeTab, setActiveTab] = useState(defaultValue || '')
  const isControlled = value !== undefined
  const currentTab = isControlled ? value : activeTab

  const handleChange = (val) => {
    if (!isControlled) setActiveTab(val)
    onValueChange?.(val)
  }

  return (
    <div className={`${className}`} data-active-tab={currentTab}>
      {React.Children.map(children, child =>
        React.isValidElement(child)
          ? React.cloneElement(child, { activeTab: currentTab, onTabChange: handleChange })
          : child
      )}
    </div>
  )
}

export function TabsList({ className = '', children, activeTab, onTabChange }) {
  return (
    <div className={`inline-flex items-center rounded-lg bg-white/5 p-1 gap-1 ${className}`}>
      {React.Children.map(children, child =>
        React.isValidElement(child)
          ? React.cloneElement(child, { activeTab, onTabChange })
          : child
      )}
    </div>
  )
}

export function TabsTrigger({ value, className = '', children, activeTab, onTabChange }) {
  const isActive = activeTab === value
  return (
    <button
      onClick={() => onTabChange?.(value)}
      className={`
        px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150
        ${isActive
          ? 'bg-[#FF8E72] text-black shadow-sm'
          : 'text-white/60 hover:text-white hover:bg-white/5'
        }
        ${className}
      `}
    >
      {children}
    </button>
  )
}

export function TabsContent({ value, className = '', children, activeTab }) {
  if (activeTab !== value) return null
  return <div className={`mt-4 ${className}`}>{children}</div>
}

export default Tabs
