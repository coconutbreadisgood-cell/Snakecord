import { supabase, toKey } from './supabase';

/** Server and channel management. Permissions are enforced by the database. */

const fail = (message: string): never => {
  throw new Error(message);
};

const cleanName = (value: string, label: string, max: number) => {
  const name = value.replace(/-/g, ' ').trim();
  if (!name) fail(`${label} name is required`);
  if (name.length > max) fail(`${label} name can be at most ${max} characters`);
  return name;
};

// The database trigger adds the owner as a member and creates #general and #voice
export const createServer = async (serverName: string, userId: string) => {
  const name = cleanName(serverName, 'Server', 64);
  const { data: guild, error } = await supabase
    .from('guilds')
    .insert({ name, owner_id: userId })
    .select('id')
    .single();
  if (error || !guild) fail((error && error.message) || 'Could not create server');
  return { server: toKey(name, (guild as any).id), name };
};

export const joinServer = async (inviteCode: string) => {
  const code = inviteCode.trim();
  if (!/^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/i.test(code)) fail('That invite code is not valid');
  const { error } = await supabase.rpc('join_guild', { code });
  if (error) fail(error.message);
  return 'Joined server';
};

export const getInviteCode = async (serverId: string): Promise<string> => {
  const { data, error } = await supabase
    .from('guilds')
    .select('invite_code')
    .eq('id', serverId)
    .single();
  if (error || !data) fail('Could not get the invite code');
  return (data as any).invite_code;
};

export const renameServer = async (serverName: string, serverId: string) => {
  const name = cleanName(serverName, 'Server', 64);
  const { error } = await supabase.from('guilds').update({ name }).eq('id', serverId);
  if (error) fail(error.message);
  return 'Server renamed';
};

export const deleteServer = async (serverId: string) => {
  const { error } = await supabase.from('guilds').delete().eq('id', serverId);
  if (error) fail(error.message);
  return 'Server deleted';
};

export const createChannel = async (channelName: string, server: string) => {
  const name = cleanName(channelName, 'Channel', 32);
  const guildId = server.split('-')[1];
  if (!guildId) fail('Create or join a server first');
  const { error } = await supabase.from('channels').insert({ guild_id: guildId, name });
  if (error) fail(error.message);
  return `Channel ${name} created`;
};

export const renameChannel = async (channelName: string, channelId: string) => {
  const name = cleanName(channelName, 'Channel', 32);
  const { error } = await supabase.from('channels').update({ name }).eq('id', channelId);
  if (error) fail(error.message);
  return 'Channel renamed';
};

export const deleteChannel = async (channelId: string) => {
  const { error } = await supabase.from('channels').delete().eq('id', channelId);
  if (error) fail(error.message);
  return 'Channel deleted';
};

export const isServerAdmin = async (serverId: string, userId: string) => {
  if (!serverId) return false;
  const { data } = await supabase
    .from('guilds')
    .select('owner_id')
    .eq('id', serverId)
    .maybeSingle();
  return !!data && (data as any).owner_id === userId;
};
