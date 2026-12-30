import { supabase } from './supabase';
import { startFriends, stopFriends } from './friends';
import { hangUp, onCallSignal, setCallUser } from './call';

/**
 * Peer-to-peer direct messages. Text goes over a WebRTC data channel between
 * the two browsers and is kept only in each browser's localStorage. The
 * dm_signals table carries just the connection setup, protected by row level
 * security, so nobody can pose as someone else.
 */

export interface DmMessage {
  id: string;
  mine: boolean;
  text: string;
  at: number;
  status: 'sending' | 'sent' | 'waiting';
}

export interface Conversation {
  name: string;
  unread: number;
  messages: DmMessage[];
}

export interface DmState {
  open: boolean;
  active: string; // other user's id, or '' for the list
  conversations: { [userId: string]: Conversation };
}

interface Peer {
  pc: any;
  dc: any;
  cid: string;
  initiator: boolean;
  timer: any;
}

const config = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }]
};
const closed: DmState = { open: false, active: '', conversations: {} };

let state = closed;
let me = '';
let inbox: any = null;
let retry: any = null;
let peers: { [userId: string]: Peer } = {};
let listeners: ((s: DmState) => void)[] = [];

const storageKey = () => `snakecord-dm:${me}`;

const set = (next: Partial<DmState>) => {
  state = { ...state, ...next };
  if (me && next.conversations) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(state.conversations));
    } catch (e) {
      console.log(e);
    }
  }
  listeners.forEach(listener => listener(state));
};

export const getDmState = () => state;

export const onDmChange = (listener: (s: DmState) => void) => {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter(l => l !== listener);
  };
};

const updateConversation = (userId: string, change: (c: Conversation) => Conversation) => {
  const current = state.conversations[userId] || { name: '...', unread: 0, messages: [] };
  set({ conversations: { ...state.conversations, [userId]: change(current) } });
};

const setStatus = (userId: string, ids: string[], status: DmMessage['status']) =>
  updateConversation(userId, c => ({
    ...c,
    messages: c.messages.map(m => (ids.indexOf(m.id) >= 0 && m.status !== 'sent' ? { ...m, status } : m))
  }));

const unsent = (userId: string) => {
  const c = state.conversations[userId];
  return c ? c.messages.filter(m => m.mine && m.status !== 'sent') : [];
};

const closePeer = (userId: string) => {
  const peer = peers[userId];
  if (!peer) return;
  delete peers[userId];
  clearTimeout(peer.timer);
  peer.pc.close();
};

const flush = (userId: string) => {
  const peer = peers[userId];
  if (!peer || !peer.dc || peer.dc.readyState !== 'open') return;
  unsent(userId).forEach(m => peer.dc.send(JSON.stringify({ id: m.id, text: m.text, at: m.at })));
};

const receive = async (userId: string, raw: string) => {
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return;
  }
  if (typeof data.ack === 'string') return setStatus(userId, [data.ack], 'sent');
  if (typeof data.id !== 'string' || typeof data.text !== 'string') return;
  const peer = peers[userId];
  if (peer) peer.dc.send(JSON.stringify({ ack: data.id }));

  const known = state.conversations[userId];
  if (known && known.messages.some(m => m.id === data.id)) return;
  const reading = state.open && state.active === userId;
  updateConversation(userId, c => ({
    ...c,
    unread: reading ? 0 : c.unread + 1,
    messages: [
      ...c.messages,
      { id: data.id, mine: false, text: data.text.slice(0, 4000), at: Number(data.at) || Date.now(), status: 'sent' }
    ]
  }));
  if (!known || known.name === '...') {
    const { data: user } = await supabase
      .from('users')
      .select('username')
      .eq('id', userId)
      .maybeSingle();
    if (user) updateConversation(userId, c => ({ ...c, name: (user as any).username }));
  }
};

const wireChannel = (userId: string, peer: Peer, dc: any) => {
  peer.dc = dc;
  dc.onopen = () => {
    clearTimeout(peer.timer);
    flush(userId);
  };
  dc.onmessage = (event: any) => void receive(userId, event.data);
  dc.onclose = () => {
    if (peers[userId] === peer) closePeer(userId);
  };
};

const newPeer = (userId: string, cid: string, initiator: boolean): Peer => {
  const pc: any = new RTCPeerConnection(config);
  const peer: Peer = { pc, dc: null, cid, initiator, timer: null };
  peers[userId] = peer;
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' && peers[userId] === peer) closePeer(userId);
  };
  // Give up if it never opens: the other person is probably offline
  peer.timer = setTimeout(() => {
    if (peers[userId] !== peer) return;
    closePeer(userId);
    setStatus(userId, unsent(userId).map(m => m.id), 'waiting');
    void supabase
      .from('dm_signals')
      .delete()
      .eq('from_id', me)
      .eq('to_id', userId)
      .then(() => undefined);
  }, 12000);
  return peer;
};

// Wait for the network addresses so one signal carries everything
const gathered = (pc: any) =>
  new Promise<void>(resolve => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const done = () => resolve();
    pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && done());
    setTimeout(done, 2500);
  });

const signal = async (to: string, cid: string, peer: Peer) => {
  await gathered(peer.pc);
  if (peers[to] !== peer) return;
  const description = peer.pc.localDescription;
  const { error } = await supabase
    .from('dm_signals')
    .insert({ to_id: to, payload: { cid, type: description.type, sdp: description.sdp } });
  if (error) console.log(error.message);
};

const connect = async (userId: string) => {
  if (peers[userId]) return flush(userId);
  const cid = `${Date.now()}-${Math.random()}`;
  const peer = newPeer(userId, cid, true);
  wireChannel(userId, peer, peer.pc.createDataChannel('dm'));
  await peer.pc.setLocalDescription(await peer.pc.createOffer());
  await signal(userId, cid, peer);
};

const onSignal = async (row: any) => {
  if (row.to_id !== me) return;
  const from = row.from_id;
  if (row.payload.kind === 'call') {
    void supabase
      .from('dm_signals')
      .delete()
      .eq('id', row.id)
      .then(() => undefined);
    return void onCallSignal(from, row.payload).catch(e => console.log(e));
  }
  const { cid, type, sdp } = row.payload;
  void supabase
    .from('dm_signals')
    .delete()
    .eq('id', row.id)
    .then(() => undefined);
  try {
    if (type === 'offer') {
      const current = peers[from];
      // Both called at once: the lower id's offer wins
      if (current && current.initiator && (!current.dc || current.dc.readyState !== 'open') && me < from) return;
      closePeer(from);
      const peer = newPeer(from, cid, false);
      peer.pc.ondatachannel = (event: any) => wireChannel(from, peer, event.channel);
      await peer.pc.setRemoteDescription({ type, sdp });
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      await signal(from, cid, peer);
    } else if (peers[from] && peers[from].cid === cid) {
      await peers[from].pc.setRemoteDescription({ type, sdp });
    }
  } catch (e) {
    console.log(e);
  }
};

const retryUnsent = () =>
  Object.keys(state.conversations)
    .filter(userId => unsent(userId).length)
    .forEach(userId => void connect(userId).catch(e => console.log(e)));

export const stopDm = () => {
  hangUp();
  stopFriends();
  me = '';
  setCallUser('');
  clearInterval(retry);
  Object.keys(peers).forEach(closePeer);
  if (inbox) void supabase.removeChannel(inbox);
  inbox = null;
  set(closed);
};

export const startDm = async (userId: string) => {
  stopDm();
  me = userId;
  setCallUser(userId);
  startFriends(userId);
  let conversations = {};
  try {
    conversations = JSON.parse(localStorage.getItem(storageKey()) || '{}');
  } catch (e) {
    console.log(e);
  }
  set({ conversations });
  // Offers left over from before are stale
  await supabase
    .from('dm_signals')
    .delete()
    .eq('to_id', userId);
  if (me !== userId) return;
  const channel: any = supabase.channel('snakecord-dm');
  inbox = channel
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'dm_signals', filter: `to_id=eq.${userId}` },
      (payload: any) => void onSignal(payload.new)
    )
    .subscribe((status: string) => {
      if (status === 'SUBSCRIBED') retryUnsent();
    });
  retry = setInterval(retryUnsent, 30000);
};

export const showDms = () => set({ open: true, active: '' });
export const hideDms = () => set({ open: false });

export const openDm = (userId: string, name?: string) => {
  set({ open: true, active: userId });
  updateConversation(userId, c => ({ ...c, name: name || c.name, unread: 0 }));
  if (unsent(userId).length) void connect(userId);
};

export const openDmByName = async (name: string) => {
  const { data } = await supabase
    .from('users')
    .select('id')
    .eq('username', name)
    .maybeSingle();
  if (data && (data as any).id !== me) openDm((data as any).id, name);
};

export const sendDm = (userId: string, text: string) => {
  const clean = text.trim().slice(0, 4000);
  if (!clean) return;
  const message: DmMessage = {
    id: `${Date.now()}-${Math.random()}`,
    mine: true,
    text: clean,
    at: Date.now(),
    status: 'sending'
  };
  updateConversation(userId, c => ({ ...c, messages: [...c.messages, message].slice(-500) }));
  const peer = peers[userId];
  if (peer && peer.dc && peer.dc.readyState === 'open') flush(userId);
  else void connect(userId).catch(e => console.log(e));
};
