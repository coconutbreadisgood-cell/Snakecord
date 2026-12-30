import { supabase, toKey } from './supabase';

/**
 * Server / channel management backed by Supabase. These replace the REST
 * endpoints the upstream app called on its own Node server. Functions that the
 * UI used to display a message from return a plain string, and the ones that
 * feed a dispatch return the same "name-id" shape as before.
 */

const fail = (message: string): never => {
  throw new Error(message);
};

const randomInvite = () => Math.random().toString(36).slice(2, 10);

export const createServer = async (serverName: string, userId: string) => {
  const name = serverName.replace(/-/g, ' ').trim();
  if (!name) fail('Server name is required');

  const { data: guild, error } = await supabase
    .from('guilds')
    .insert({ name, owner_id: userId, invite_code: randomInvite() })
    .select('id, name')
    .single();
  if (error || !guild) fail((error && error.message) || 'Could not create server');

  const guildId = (guild as any).id as string;

  const { data: channel } = await supabase
    .from('channels')
    .insert({ guild_id: guildId, name: 'general' })
    .select('id, name')
    .single();

  const channelId = channel ? ((channel as any).id as string) : '';
  if (channelId) {
    await supabase.from('guilds').update({ default_channel_id: channelId }).eq('id', guildId);
  }
  await supabase.from('guild_members').insert({ guild_id: guildId, member_id: userId });

  return { server: toKey(name, guildId), channel: toKey('general', channelId) };
};

export const joinServer = async (serverId: string, userId: string) => {
  const { data: guild, error } = await supabase
    .from('guilds')
    .select('id')
    .eq('id', serverId)
    .maybeSingle();
  if (error || !guild) fail('No server with that ID');

  const { error: joinError } = await supabase
    .from('guild_members')
    .insert({ guild_id: serverId, member_id: userId });
  if (joinError && joinError.code !== '23505') fail(joinError.message);

  return 'Joined server';
};

export const renameServer = async (serverName: string, serverId: string) => {
  const name = serverName.replace(/-/g, ' ').trim();
  if (!name) fail('Server name is required');
  const { error } = await supabase.from('guilds').update({ name }).eq('id', serverId);
  if (error) fail(error.message);
  return 'Server renamed';
};

export const deleteServer = async (serverId: string) => {
  const { error } = await supabase.from('guilds').delete().eq('id', serverId);
  if (error) fail(error.message);
  return 'Server deleted';
};

export const createChannel = async (channelName: string, server: string, userId: string) => {
  const name = channelName.replace(/-/g, ' ').trim();
  if (!name) fail('Channel name is required');
  const guildId = server.split('-')[1];
  if (!guildId) fail('Invalid server');

  const { data: channel, error } = await supabase
    .from('channels')
    .insert({ guild_id: guildId, name })
    .select('id, name')
    .single();
  if (error || !channel) fail((error && error.message) || 'Could not create channel');

  return { server, channel: toKey(name, (channel as any).id) };
};

export const renameChannel = async (channelName: string, channelId: string) => {
  const name = channelName.replace(/-/g, ' ').trim();
  if (!name) fail('Channel name is required');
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
  const { data } = await supabase
    .from('guilds')
    .select('owner_id')
    .eq('id', serverId)
    .maybeSingle();
  return !!data && (data as any).owner_id === userId;
};
