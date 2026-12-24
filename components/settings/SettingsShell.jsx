"use client";

import React, { useState, useEffect } from 'react';
import SettingsNav from './SettingsNav';
import ProfileSettingsSection from './ProfileSettingsSection';
import SecuritySettingsSection from './SecuritySettingsSection';
import NotificationSettingsSection from './NotificationSettingsSection';
import Toast from '@/components/common/Toast';
import { User, Shield, Bell } from 'lucide-react';

const navItems = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export default function SettingsShell({ isLoading = false, initialProfile = null, userId = null, userEmail = null, sessionReference = null, initialSection = 'profile' }) {
  const [activeSection, setActiveSection] = useState(initialSection);
  const [isFading, setIsFading] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '' });

  const handleSectionChange = (sectionId) => {
    if (sectionId === activeSection) return;
    setIsFading(true);
    setTimeout(() => {
      setActiveSection(sectionId);
      setIsFading(false);
    }, 100);
  };

  const showToast = (message) => {
    setToast({ open: true, message });
  };

  const closeToast = () => {
    setToast(prev => ({ ...prev, open: false }));
  };

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#FDFDFD]">Settings</h1>
        <p className="text-sm text-[#9E9B9A] mt-1">Manage your account settings and preferences.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
        {/* Desktop Nav */}
        <div className="hidden md:block w-full md:max-w-[220px] shrink-0">
          <SettingsNav activeSection={activeSection} onSectionChange={handleSectionChange} />
        </div>

        {/* Mobile Tabs */}
        <div className="md:hidden w-full overflow-x-auto pb-2 scrollbar-none border-b border-[#2A2D33]">
          <div className="flex w-max min-w-full space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSectionChange(item.id)}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors border-b-2 ${
                    isActive
                      ? 'border-[#B36357] text-[#FDFDFD] bg-[#2A2D33]/40'
                      : 'border-transparent text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/20'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#B36357]' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 w-full max-w-[720px]">
          <div
            className={`transition-opacity duration-100 ease-in-out ${isFading ? 'opacity-0' : 'opacity-100'}`}
          >
            <div className={activeSection === 'profile' ? 'block' : 'hidden'}>
              <ProfileSettingsSection
                showToast={showToast}
                isLoading={isLoading}
                initialProfile={initialProfile}
                userId={userId}
                userEmail={userEmail}
              />
            </div>
            <div className={activeSection === 'security' ? 'block' : 'hidden'}>
              <SecuritySettingsSection sessionReference={sessionReference} showToast={showToast} isLoading={isLoading} />
            </div>
            <div className={activeSection === 'notifications' ? 'block' : 'hidden'}>
              <NotificationSettingsSection showToast={showToast} isLoading={isLoading} />
            </div>
          </div>
        </div>
      </div>

      <Toast 
        open={toast.open} 
        message={toast.message} 
        onClose={closeToast} 
      />
    </div>
  );
}
