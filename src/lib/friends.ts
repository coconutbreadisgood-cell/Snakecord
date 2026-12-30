/**
 * Friends let two people message and call each other without sharing a server.
 * A request has to be accepted before anything can be sent.
 */
import { supabase } from './supabase';
import { createValue } from './store';

export interface Friend {
  userId: string;
  name: string;
  accepted: boolean;
  incoming: boolean; // they asked me
}

export const friends = createValue<{ list: Friend[] }>({ list: [] });

let me = '';
let channel: any = null;

export const loadFriends = async () => {
  const mine = me;
  if (!mine) return;
  const { data, error } = await supabase.from('friends').select('from_id, to_id, accepted');
  if (error || !data) return;
  const rows = data as any[];
  const ids = rows.map(r => (r.from_id === mine ? r.to_id : r.from_id));
  const names: { [id: string]: string } = {};
  if (ids.length) {
    const users = await supabase.from('users').select('id, username').in('id', ids);
    ((users.data as any[]) || []).forEach(u => (names[u.id] = u.username));
  }
  if (me !== mine) return;
  friends.set({
    list: rows.map((r, i) => ({ userId: ids[i], name: names[ids[i]] || '...', accepted: r.accepted, incoming: r.to_id === mine }))
  });
};

export const stopFriends = () => {
  me = '';
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  friends.set({ list: [] });
};

export const startFriends = (userId: string) => {
  stopFriends();
  me = userId;
  const next: any = supabase.channel('snakecord-friends');
  channel = next
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friends' }, () => void loadFriends())
    .subscribe((status: string) => {
      if (status === 'SUBSCRIBED') void loadFriends();
    });
  void loadFriends();
};

/** Returns a sentence to show the user. */
export const addFriend = async (username: string) => {
  const name = username.trim().toLowerCase();
  if (!name) return '';
  const { data } = await supabase.from('users').select('id').eq('username', name).maybeSingle();
  if (!data) return `Nobody is called ${name}`;
  const userId = (data as any).id;
  if (userId === me) return "That's you";
  const known = friends.get().list.find(f => f.userId === userId);
  if (known) {
    if (!known.accepted && known.incoming) {
      await acceptFriend(userId);
      return `You and ${name} are now friends`;
    }
    return known.accepted ? `You are already friends with ${name}` : 'Request already sent';
  }
  const { error } = await supabase.from('friends').insert({ to_id: userId });
  if (error) return error.message;
  await loadFriends();
  return `Friend request sent to ${name}`;
};

export const acceptFriend = async (userId: string) => {
  await supabase.from('friends').update({ accepted: true }).eq('from_id', userId).eq('to_id', me);
  await loadFriends();
};

/** Declines a request, cancels one, or ends a friendship. */
export const removeFriend = async (userId: string) => {
  const f = friends.get().list.find(x => x.userId === userId);
  if (!f) return;
  await supabase
    .from('friends')
    .delete()
    .eq('from_id', f.incoming ? userId : me)
    .eq('to_id', f.incoming ? me : userId);
  await loadFriends();
};
