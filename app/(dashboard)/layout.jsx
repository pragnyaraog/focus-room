import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import MainLayout from '../../components/layout/MainLayout';
import { AuthProvider } from '@/context/AuthContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { getProfile } from '@/lib/supabase/queries/profile';

export default async function DashboardLayout({ children }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await getProfile(supabase, user.id);

  return (
    <AuthProvider user={user} profile={profile}>
      <NotificationProvider>
        <MainLayout>
          {children}
        </MainLayout>
      </NotificationProvider>
    </AuthProvider>
  );
}

