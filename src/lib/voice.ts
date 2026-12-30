import { supabase } from './supabase';
import { openMic } from './mic';
import { load, save } from './store';
import { attachMusic, resetMusic } from './music';

/**
 * Peer-to-peer voice. Supabase Realtime only carries the signalling (who is in
 * the room, offers, answers, ICE); audio goes directly between browsers.
 * This lives outside React so a call survives the sidebar being closed.
 */

export interface VoiceUser {
  userId: string;
  userName: string;
}

export interface VoiceState {
  channelId: string;
  users: VoiceUser[];
  error: string;
}

interface Peer {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  pendingIce: any[];
}

const config = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }]
};

let state: VoiceState = { channelId: '', users: [], error: '' };
let listeners: ((s: VoiceState) => void)[] = [];
let room: any = null;
let stream: MediaStream | null = null;
let peers: { [userId: string]: Peer } = {};
let attempt = 0;

const setState = (next: Partial<VoiceState>) => {
  state = { ...state, ...next };
  listeners.forEach(listener => listener(state));
};

export const getVoiceState = () => state;

// How loud each person is for you only
export const getVolume = (userId: string): number => {
  const value = load('snakecord-volumes', {})[userId];
  return typeof value === 'number' ? value : 1;
};

export const setVolume = (userId: string, volume: number) => {
  save('snakecord-volumes', { ...load('snakecord-volumes', {}), [userId]: volume });
  if (peers[userId]) peers[userId].audio.volume = volume;
  setState({});
};

export const onVoiceChange = (listener: (s: VoiceState) => void) => {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter(l => l !== listener);
  };
};

const closePeer = (userId: string) => {
  const peer = peers[userId];
  if (!peer) return;
  peer.pc.close();
  peer.audio.srcObject = null;
  delete peers[userId];
};

export const leaveVoice = () => {
  attempt += 1;
  Object.keys(peers).forEach(closePeer);
  if (room) void supabase.removeChannel(room);
  if (stream) stream.getTracks().forEach(track => track.stop());
  room = null;
  stream = null;
  resetMusic();
  setState({ channelId: '', users: [], error: '' });
};

export const joinVoice = async (channelId: string, me: VoiceUser) => {
  if (state.channelId === channelId) return;
  leaveVoice();
  const thisAttempt = attempt;
  setState({ channelId });

  let media: MediaStream;
  try {
    media = await openMic();
  } catch (err) {
    if (thisAttempt === attempt) setState({ channelId: '', error: /Voice changers/.test((err as any).message) ? (err as any).message : 'Allow microphone access to join voice' });
    return;
  }
  // The user left or switched channels while the browser was asking
  if (thisAttempt !== attempt) {
    media.getTracks().forEach(track => track.stop());
    return;
  }
  stream = media;

  const channel: any = supabase.channel(`voice:${channelId}`, {
    config: { presence: { key: me.userId }, broadcast: { self: false } }
  });
  room = channel;

  const send = (to: string, data: any) =>
    void channel.send({ type: 'broadcast', event: 'signal', payload: { to, from: me.userId, ...data } });

  const getPeer = (userId: string): Peer => {
    if (peers[userId]) return peers[userId];
    const pc: any = new RTCPeerConnection(config);
    const audio = new Audio();
    audio.autoplay = true;
    audio.volume = getVolume(userId);
    media.getTracks().forEach(track => pc.addTrack(track, media));
    pc.onicecandidate = (event: any) => {
      if (event.candidate) send(userId, { ice: event.candidate.toJSON() });
    };
    pc.ontrack = (event: any) => {
      audio.srcObject = event.streams[0];
      void audio.play();
    };
    peers[userId] = { pc, audio, pendingIce: [] };
    return peers[userId];
  };

  const offer = async (userId: string) => {
    const { pc } = getPeer(userId);
    await pc.setLocalDescription(await pc.createOffer());
    send(userId, { sdp: pc.localDescription });
  };

  attachMusic(channel, me.userId);

  channel
    .on('presence', { event: 'sync' }, () => {
      const presence = channel.presenceState();
      const users: VoiceUser[] = Object.keys(presence).map(userId => ({
        userId,
        userName: presence[userId][0].userName
      }));
      setState({ users });
      Object.keys(peers)
        .filter(userId => !presence[userId])
        .forEach(closePeer);
      // Exactly one side of each pair makes the offer
      users
        .filter(u => u.userId > me.userId && !peers[u.userId])
        .forEach(u => void offer(u.userId).catch(e => console.log(e)));
    })
    .on('broadcast', { event: 'signal' }, async ({ payload }: any) => {
      if (payload.to !== me.userId) return;
      try {
        // A fresh offer replaces any stale connection (for example after a reload)
        if (payload.sdp && payload.sdp.type === 'offer') {
          const old = peers[payload.from];
          if (old && old.pc.remoteDescription) closePeer(payload.from);
        }
        const peer = getPeer(payload.from);
        if (payload.sdp) {
          await peer.pc.setRemoteDescription(payload.sdp);
          if (payload.sdp.type === 'offer') {
            await peer.pc.setLocalDescription(await peer.pc.createAnswer());
            send(payload.from, { sdp: peer.pc.localDescription });
          }
          for (const ice of peer.pendingIce.splice(0)) await peer.pc.addIceCandidate(ice);
        } else if (payload.ice) {
          if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(payload.ice);
          else peer.pendingIce.push(payload.ice);
        }
      } catch (e) {
        console.log(e);
      }
    })
    .subscribe((status: string) => {
      if (status === 'SUBSCRIBED') void channel.track({ userName: me.userName });
    });
};
