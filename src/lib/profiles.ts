import { supabase } from './supabase';
import { createValue } from './store';

export interface Profile {
  banner?: string;
  color?: string;
  frame?: string;
  effect?: string;
  nameStyle?: string;
  bio?: string;
}

export interface UserCard {
  id: string;
  username: string;
  avatar: string;
  profile: Profile;
}

export const frames = ['none', 'ring', 'glow', 'dashed', 'dotted', 'double', 'rainbow', 'pulse'];
export const nameStyles = ['none', 'rainbow', 'neon', 'wave', 'shadow', 'glitch'];
export const effects: { [name: string]: string } = {
  none: '', snow: '❄', hearts: '💖', stars: '✨', snakes: '🐍', bubbles: '🫧', fire: '🔥', music: '🎵', confetti: '🎉', leaves: '🍃'
};

export const profiles = createValue<{ [username: string]: UserCard }>({});
const requested: { [name: string]: boolean } = {};

/** Only https images are ever loaded. */
export const safeUrl = (url?: string) => (url && /^https:\/\/[^\s"'()\\]+$/.test(url) ? url : '');

export const putUser = (row: any) =>
  profiles.set({
    [row.username]: { id: row.id, username: row.username, avatar: row.avatar_url || '', profile: row.profile || {} }
  });

export const fetchProfile = async (username: string) => {
  if (!username || requested[username]) return;
  requested[username] = true;
  const { data } = await supabase
    .from('users')
    .select('id, username, avatar_url, profile')
    .eq('username', username)
    .maybeSingle();
  if (data) putUser(data);
  else requested[username] = false;
};

export const forgetProfiles = () => Object.keys(requested).forEach(k => delete requested[k]);

export const saveProfile = async (userId: string, avatar: string, profile: Profile) => {
  const { data, error } = await supabase
    .from('users')
    .update({ avatar_url: avatar, profile })
    .eq('id', userId)
    .select('id, username, avatar_url, profile')
    .single();
  if (error) throw new Error(error.message);
  putUser(data);
};

export const uploadImage = async (userId: string, file: File) => {
  if (file.size > 3 * 1024 * 1024) throw new Error('Images can be at most 3 MB');
  const ext = (file.name.split('.').pop() || 'gif').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('avatars').upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
};
