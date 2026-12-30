import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.error('Snakecord: set REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY in .env');
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

export interface UserRow {
  id: string;
  username: string;
  avatar_url: string;
}

export interface GuildRow {
  id: string;
  name: string;
  owner_id: string;
  icon: string | null;
  invite_code: string;
  default_channel_id: string | null;
}

export interface ChannelRow {
  id: string;
  guild_id: string;
  name: string;
}

export interface MessageRow {
  id: string;
  channel_id: string;
  author_id: string;
  content: string;
  created_at: string;
}

/**
 * The UI keys servers and channels as "name-id" and pulls the id back out with
 * key.split('-')[1]. So names must not contain hyphens, and neither may the id:
 * UUIDs are stored in keys without them (Postgres accepts both forms).
 */
export const compactId = (id: string) => id.replace(/-/g, '');
export const toKey = (name: string, id: string) => `${name.replace(/-/g, ' ')}-${compactId(id)}`;
export const keyToId = (key: string) => key.split('-')[1] || '';

export const getCurrentUserId = async (): Promise<string | null> => {
  const { data } = await supabase.auth.getSession();
  if (!data.session || !data.session.user) return null;
  return data.session.user.id;
};

/**
 * The UI only collects a username, but Supabase auth needs an email. We build
 * a stable, non-routable address from the username so the login form can stay
 * exactly as it is.
 */
export const usernameToEmail = (username: string) =>
  `${username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}@users.snakecord.app`;
