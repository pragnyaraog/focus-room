const PROFILE_COLUMNS = 'id, username, full_name, avatar_url, bio, study_interests, education_level, created_at, updated_at';

/**
 * Profile database queries and storage helpers for Supabase.
 */

/**
 * Fetches a single profile by user ID.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} userId
 * @returns {Promise<{ data: object|null, error: object|null }>}
 */
export async function getProfile(supabase, userId) {
  if (!userId) {
    return { data: null, error: new Error('User ID is required') };
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (user?.id === userId) return supabase.rpc('get_my_focusroom_profile');

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .single();

  return { data, error };
}

/**
 * Updates a user's profile row in the profiles table.
 * Automatically sets updated_at to current ISO timestamp.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} userId
 * @param {object} updates
 * @returns {Promise<{ data: object|null, error: object|null }>}
 */
export async function updateProfile(supabase, userId, updates) {
  if (!userId) {
    return { data: null, error: new Error('User ID is required') };
  }

  const payload = {
    ...updates,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) return { data, error };
  return supabase.rpc('get_my_focusroom_profile');
}

/**
 * Uploads an avatar image to the 'avatars' storage bucket and updates profile avatar_url.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} userId
 * @param {File} file
 * @returns {Promise<{ data: { publicUrl: string }|null, error: object|null }>}
 */
export async function uploadAvatar(supabase, userId, file) {
  if (!userId || !file) {
    return { data: null, error: new Error('User ID and file are required') };
  }

  const filePath = `${userId}/${file.name}`;
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true });

  if (uploadError) {
    return { data: null, error: uploadError };
  }

  const { data: publicUrlData } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  const publicUrl = publicUrlData?.publicUrl;

  if (!publicUrl) {
    return { data: null, error: new Error('Failed to retrieve public URL for uploaded avatar') };
  }

  const { data: profileData, error: updateError } = await updateProfile(
    supabase,
    userId,
    { avatar_url: publicUrl }
  );

  if (updateError) {
    return { data: null, error: updateError };
  }

  return {
    data: {
      publicUrl,
      profile: profileData,
    },
    error: null,
  };
}
