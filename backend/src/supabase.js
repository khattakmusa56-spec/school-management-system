import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables.');
  process.exit(1);
}

// Admin client: bypasses Row Level Security. Only used on the server, after we verify who the caller is.
export const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// Verify a login token (JWT) sent by the browser and load that user's profile.
export async function userFromToken(token) {
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
  if (!profile || !profile.approved) return null;
  return profile;
}
