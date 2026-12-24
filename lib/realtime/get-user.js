import { supabase } from '@/lib/supabase/client';

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  const user = data?.user;
  if (error || !user) return null;
  return {
    id: user.id,
    name: user.user_metadata?.full_name || user.user_metadata?.name || 'Member',
    avatar: user.user_metadata?.avatar_url || null,
  };
}
