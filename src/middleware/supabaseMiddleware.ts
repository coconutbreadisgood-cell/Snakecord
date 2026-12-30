import { AnyAction, MiddlewareAPI } from 'redux';

import { ACTION } from '../actions/types';
import { loadUserData } from '../actions';
import { getCurrentUserId, keyToId, supabase } from '../lib/supabase';
import { leaveVoice } from '../lib/voice';
import { startDm, stopDm } from '../lib/dm';
import { forgetProfiles, putUser } from '../lib/profiles';

/**
 * Sends messages, and listens over Supabase Realtime for new messages and for
 * changes to servers and channels.
 */
export const supabaseMiddleware = () => {
  return (storeAPI: MiddlewareAPI) => {
    let live: any = null;
    let reloadTimer: any = null;
    const names: { [userId: string]: string } = {};

    const dispatch = (action: any) => storeAPI.dispatch(action);

    const authorName = async (userId: string) => {
      if (!names[userId]) {
        const { data } = await supabase
          .from('users')
          .select('username')
          .eq('id', userId)
          .maybeSingle();
        if (data) names[userId] = (data as any).username;
      }
      return names[userId] || 'unknown';
    };

    const stop = () => {
      clearTimeout(reloadTimer);
      if (live) void supabase.removeChannel(live);
      live = null;
    };

    const start = async (userId: string) => {
      stop();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      // Realtime needs the user's token, or row level security hides every row
      supabase.realtime.setAuth(data.session.access_token);

      const reload = () => {
        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => dispatch(loadUserData(userId)), 500);
      };

      const channel: any = supabase.channel('snakecord-live');
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload: any) => {
        const row = payload.new;
        dispatch({
          type: ACTION.RECEIVE_SOCKET_MESSAGE,
          payload: {
            channelId: row.channel_id.replace(/-/g, ''),
            from: await authorName(row.author_id),
            msg: row.content,
            date: new Date(row.created_at)
          }
        });
      });
      ['channels', 'guilds', 'guild_members'].forEach(table => {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, reload);
      });
      channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'users' }, (p: any) => putUser(p.new));
      live = channel.subscribe();
      await startDm(userId);
    };

    return (next: any) => (action: AnyAction) => {
      if (action.type === ACTION.SEND_SOCKET_MESSAGE) {
        void (async () => {
          const userId = await getCurrentUserId();
          const channelId = keyToId(action.payload.channel);
          if (!userId || !channelId) return;
          const { error } = await supabase.from('messages').insert({
            channel_id: channelId,
            author_id: userId,
            content: action.payload.msg
          });
          if (error) window.alert(`Message not sent: ${error.message}`);
        })();
        return;
      }

      if (action.type === ACTION.SIGN_IN) {
        void start(action.payload.userId);
      }

      if (action.type === ACTION.SIGN_OUT) {
        stop();
        leaveVoice();
        stopDm();
        forgetProfiles();
        void supabase.auth.signOut();
      }

      return next(action);
    };
  };
};
