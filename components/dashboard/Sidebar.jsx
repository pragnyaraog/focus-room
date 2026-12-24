import React from "react";
import {
  LayoutDashboard,
  Video,
  Users,
  Sparkles,
  FileText,
  BarChart3,
  Calendar,
  Bell,
  User,
  Settings,
  LogOut,
  BookOpen,
  PanelLeftClose,
  PanelLeft,
  ChevronRight,
} from "lucide-react";
import { navItems, user } from "./data/dashboard-data";

const ICONS = {
  LayoutDashboard,
  Video,
  Users,
  Sparkles,
  FileText,
  BarChart3,
  Calendar,
  Bell,
  User,
  Settings,
};

export default function Sidebar({ collapsed, onToggle, activePath = "/dashboard" }) {
  return (
    <aside
      className={`hidden lg:flex flex-col h-screen sticky top-0 z-30 bg-surface border-r border-line transition-[width] duration-200 ease-out-expo ${
        collapsed ? "w-[72px]" : "w-60"
      }`}
    >
      {/* Brand */}
      <div className="h-14 flex items-center gap-2.5 px-4 border-b border-line shrink-0">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shadow-[0_0_16px_rgba(245,158,11,0.25)] shrink-0">
          <BookOpen className="w-4 h-4 text-canvas" strokeWidth={2.5} />
        </div>
        {!collapsed && (
          <span className="font-heading font-semibold text-[15px] tracking-tight text-ink whitespace-nowrap overflow-hidden">
            AI FocusRoom
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto scrollbar-none px-3 py-4 space-y-0.5">
        {navItems.map((item) => {
          const Icon = ICONS[item.icon];
          const isActive = activePath === item.href;
          return (
            <a
              key={item.name}
              href={item.href}
              title={collapsed ? item.name : undefined}
              className={`group relative flex items-center gap-3 rounded-lg px-3 h-9 text-[13px] font-medium transition-colors duration-150 ${
                collapsed ? "justify-center" : ""
              } ${
                isActive
                  ? "bg-accent-muted text-accent"
                  : "text-ink-muted hover:text-ink hover:bg-white/[0.03]"
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-r bg-accent" />
              )}
              <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              {!collapsed && <span className="truncate">{item.name}</span>}
            </a>
          );
        })}
      </nav>

      {/* Footer: profile + collapse */}
      <div className="border-t border-line p-3 space-y-2 shrink-0">
        <a
          href="/profile"
          title={collapsed ? user.name : undefined}
          className={`flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/[0.03] transition-colors duration-150 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <img
            src={user.avatar}
            alt={user.name}
            className="w-8 h-8 rounded-full object-cover border border-line shrink-0"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink truncate">{user.name}</p>
              <p className="text-[11px] text-ink-dim font-mono truncate">{user.email}</p>
            </div>
          )}
        </a>

        <button
          onClick={onToggle}
          className="w-full flex items-center gap-3 rounded-lg px-3 h-9 text-[13px] text-ink-muted hover:text-ink hover:bg-white/[0.03] transition-colors duration-150"
        >
          {collapsed ? (
            <PanelLeft className="w-[18px] h-[18px] mx-auto" strokeWidth={2} />
          ) : (
            <>
              <PanelLeftClose className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
