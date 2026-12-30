import { AnyAction, MiddlewareAPI } from 'redux';

import { ACTION } from '../actions/types';
import { getCurrentUserId, keyToId, supabase } from '../lib/supabase';

/**
 * Replaces the original socket.io middleware. Everything the old socket server
 * did for this UI now happens over Supabase Realtime:
 *
 *  - new channel messages  -> postgres_changes on public.messages
 *  - voice join / leave    -> broadcast events on the "snakecord-voice" channel
 *  - rtc signalling        -> broadcast events on the "snakecord-voice" channel
 */
export const supabaseMiddleware = () => {
  return (storeAPI: MiddlewareAPI) => {
    let messagesChannel: ReturnType<typeof supabase.channel> | null = null;
    let voiceChannel: ReturnType<typeof supabase.channel> | null = null;
    let subscribedChannelIds: string[] = [];

    const dispatch = (action: AnyAction) => storeAPI.dispatch(action);

    // ---- realtime message subscription -------------------------------------
    const subscribeToMessages = async (channelIds: string[]) => {
      if (messagesChannel || channelIds.length === 0) return;
      subscribedChannelIds = channelIds;

      const { data: authors } = await supabase.from('users').select('id, username');
      const nameById = new Map((authors || []).map((u: any) => [u.id, u.username]));

      const { data: channelRows } = await supabase
        .from('channels')
        .select('id, name, guild_id')
        .in('id', channelIds);
      const { data: guildRows } = await supabase
        .from('guilds')
        .select('id, name')
        .in('id', Array.from(new Set((channelRows || []).map((c: any) => c.guild_id))));

      const guildNameById = new Map((guildRows || []).map((g: any) => [g.id, g.name]));
      const channelById = new Map((channelRows || []).map((c: any) => [c.id, c]));

      messagesChannel = supabase
        .channel('snakecord-messages')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          (payload: any) => {
            const row: any = payload.new;
            if (!channelIds.includes(row.channel_id)) return;
            const channel: any = channelById.get(row.channel_id);
            if (!channel) return;
            const guildName = guildNameById.get(channel.guild_id) || 'server';

            dispatch({
              type: ACTION.RECEIVE_SOCKET_MESSAGE,
              payload: {
                server: `${guildName.replace(/-/g, ' ')}-${channel.guild_id}`,
                channel: `${String(channel.name).replace(/-/g, ' ')}-${channel.id}`,
                from: nameById.get(row.author_id) || 'unknown',
                msg: row.content,
                date: new Date(row.created_at)
              }
            });
          }
        )
        .subscribe();
    };

    // ---- voice / rtc signalling -------------------------------------------
    const ensureVoiceChannel = () => {
      if (voiceChannel) return;
      voiceChannel = supabase
        .channel('snakecord-voice', { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'join' }, ({ payload }: any) => {
          dispatch({ type: ACTION.RECEIVE_SOCKET_JOIN_VOICE, payload });
        })
        .on('broadcast', { event: 'leave' }, ({ payload }: any) => {
          dispatch({ type: ACTION.RECEIVE_SOCKET_LEAVE_VOICE, payload });
        })
        .on('broadcast', { event: 'signal' }, ({ payload }: any) => {
          dispatch({ type: ACTION.RECEIVE_SOCKET_RTC_SIGNAL, payload });
        })
        .subscribe();
    };

    const broadcastVoice = (event: string, payload: any) => {
      ensureVoiceChannel();
      if (voiceChannel) {
        void voiceChannel.send({ type: 'broadcast', event, payload });
      }
    };

    return (next: any) => (action: any) => {
      // Sending a message: insert it, then let Realtime echo it back to everyone
      if (action.type === ACTION.SEND_SOCKET_MESSAGE) {
        void (async () => {
          const userId = await getCurrentUserId();
          const channelId = keyToId(action.payload.channel);
          if (!userId || !channelId) return;
          await supabase.from('messages').insert({
            channel_id: channelId,
            author_id: userId,
            content: action.payload.msg
          });
        })();
        return;
      }

      if (action.type === ACTION.SIGN_IN) {
        void ensureVoiceChannel();
      }

      // Initial data load tells us which channels to listen to
      if (action.type === ACTION.GET_INITIAL_DATA) {
        const channelIds: string[] = [];
        const initial: any = action.payload;
        Object.values(initial.servers || {}).forEach((server: any) => {
          Object.keys(server.channels || {}).forEach(channelKey => {
            channelIds.push(keyToId(channelKey));
          });
        });
        void subscribeToMessages(channelIds);
      }

      if (action.type === ACTION.ADD_SERVER || action.type === ACTION.ADD_CHANNEL) {
        const channelId = keyToId(action.payload.channel);
        if (channelId && messagesChannel && !subscribedChannelIds.includes(channelId)) {
          void subscribeToMessages([...subscribedChannelIds, channelId]);
        }
      }

      if (action.type === ACTION.SEND_SOCKET_JOIN_VOICE) {
        broadcastVoice('join', action.payload);
        return;
      }

      if (action.type === ACTION.SEND_SOCKET_LEAVE_VOICE) {
        broadcastVoice('leave', action.payload);
        return;
      }

      if (action.type === ACTION.SEND_SOCKET_RTC_SIGNAL) {
        broadcastVoice('signal', action.payload);
        return;
      }

      return next(action);
    };
  };
};
