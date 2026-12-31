import { supabase } from './supabase';
import { openMic, pickScreen } from './mic';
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
  sharing?: boolean;
}

export interface VoiceState {
  channelId: string;
  users: VoiceUser[];
  error: string;
  screens: { [userId: string]: MediaStream }; // screens being shared with us
  sharing: boolean; // we are sharing ours
}

interface Peer {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  pendingIce: any[];
  screen?: MediaStream; // their video, blank until they share
  sender?: any; // carries our screen
  soundSender?: any; // carries our screen's sound
  screenAudio?: HTMLAudioElement; // plays theirs
}

const config = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }]
};

let state: VoiceState = { channelId: '', users: [], error: '', screens: {}, sharing: false };
let listeners: ((s: VoiceState) => void)[] = [];
let room: any = null;
let stream: MediaStream | null = null;
let peers: { [userId: string]: Peer } = {};
let attempt = 0;
let screen: MediaStream | null = null;
let myName = '';

// Only people who say they are sharing get a picture on screen
const visibleScreens = (users: VoiceUser[]) =>
  users.reduce((out: VoiceState['screens'], u) => {
    const peer = peers[u.userId];
    if (u.sharing && peer && peer.screen) out[u.userId] = peer.screen;
    return out;
  }, {});

const setState = (next: Partial<VoiceState>) => {
  state = { ...state, ...next };
  state.screens = visibleScreens(state.users);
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
  const peer = peers[userId];
  if (peer) peer.audio.volume = volume;
  if (peer && peer.screenAudio) peer.screenAudio.volume = volume;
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
  if (peer.screenAudio) peer.screenAudio.srcObject = null;
  delete peers[userId];
};

export const leaveVoice = () => {
  attempt += 1;
  Object.keys(peers).forEach(closePeer);
  if (room) void supabase.removeChannel(room);
  if (stream) stream.getTracks().forEach(track => track.stop());
  if (screen) screen.getTracks().forEach(track => track.stop());
  room = null;
  stream = null;
  screen = null;
  resetMusic();
  setState({ channelId: '', users: [], error: '', sharing: false });
};

export const canShareScreen = () => !!(navigator.mediaDevices && (navigator.mediaDevices as any).getDisplayMedia);

// Puts our screen and its sound (or nothing) on a connection
const fillLanes = async (peer: Peer) => {
  if (peer.sender) await peer.sender.replaceTrack((screen && screen.getVideoTracks()[0]) || null);
  if (peer.soundSender) await peer.soundSender.replaceTrack((screen && screen.getAudioTracks()[0]) || null);
};

const sendScreen = () => {
  Object.keys(peers).forEach(id => void fillLanes(peers[id]).catch(e => console.log(e)));
  if (room) void room.track({ userName: myName, sharing: !!screen });
  setState({ sharing: !!screen });
};

export const stopScreenShare = () => {
  if (!screen) return;
  screen.getTracks().forEach(track => track.stop());
  screen = null;
  sendScreen();
};

export const startScreenShare = async () => {
  const joined = attempt;
  if (!room || screen) return;
  let picked: MediaStream;
  try {
    picked = await pickScreen();
  } catch (e) {
    return; // closed the picker
  }
  if (joined !== attempt || screen) return picked.getTracks().forEach(track => track.stop());
  screen = picked;
  // The browser has its own "Stop sharing" bar
  picked.getVideoTracks()[0].onended = () => stopScreenShare();
  sendScreen();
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
  myName = me.userName;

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
      if (event.track.kind === 'video') {
        peers[userId].screen = new MediaStream([event.track]);
        return setState({});
      }
      // The first audio lane is the microphone; the second is screen sound
      const mic = pc.getTransceivers().find((t: any) => t.receiver.track.kind === 'audio');
      if (event.transceiver !== mic) {
        const sound = new Audio();
        sound.autoplay = true;
        sound.volume = getVolume(userId);
        sound.srcObject = new MediaStream([event.track]);
        peers[userId].screenAudio = sound;
        void sound.play();
        return;
      }
      audio.srcObject = event.streams[0];
      void audio.play();
    };
    peers[userId] = { pc, audio, pendingIce: [] };
    return peers[userId];
  };

  const offer = async (userId: string) => {
    const peer = getPeer(userId);
    const pc: any = peer.pc;
    // Reserve lanes for a screen and its sound now, so sharing later needs no reconnect
    peer.sender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;
    peer.soundSender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
    await fillLanes(peer);
    await pc.setLocalDescription(await pc.createOffer());
    send(userId, { sdp: pc.localDescription });
  };

  attachMusic(channel, me.userId);

  channel
    .on('presence', { event: 'sync' }, () => {
      const presence = channel.presenceState();
      const users: VoiceUser[] = Object.keys(presence).map(userId => ({
        userId,
        userName: presence[userId][presence[userId].length - 1].userName,
        sharing: !!presence[userId][presence[userId].length - 1].sharing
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
            const lanes = (peer.pc as any).getTransceivers();
            const video = lanes.find((t: any) => t.receiver.track.kind === 'video');
            const sound = lanes.filter((t: any) => t.receiver.track.kind === 'audio')[1];
            if (video) {
              video.direction = 'sendrecv';
              peer.sender = video.sender;
            }
            if (sound) {
              sound.direction = 'sendrecv';
              peer.soundSender = sound.sender;
            }
            await fillLanes(peer);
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
      if (status === 'SUBSCRIBED') void channel.track({ userName: me.userName, sharing: false });
    });
};
