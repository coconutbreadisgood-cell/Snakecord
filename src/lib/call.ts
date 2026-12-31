import { supabase } from './supabase';
import { createValue } from './store';
import { openMic, pickScreen } from './mic';
import { leaveVoice } from './voice';

/**
 * One-to-one calls straight between two browsers. There is no media server:
 * the dm_signals table only carries the invitation and connection details.
 */

export interface CallState {
  status: 'idle' | 'calling' | 'ringing' | 'connected';
  name: string;
  video: boolean;
  muted: boolean;
  sharing: boolean;
  theirScreen: boolean;
  local: MediaStream | null;
  remote: MediaStream | null;
  remoteSound: MediaStream | null; // sound from their screen
  error: string;
}

const idle: CallState = { status: 'idle', name: '', video: false, muted: false, sharing: false, theirScreen: false, local: null, remote: null, remoteSound: null, error: '' };
export const call = createValue<CallState>(idle);

const config = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }]
};

let me = '';
let peerId = '';
let cid = '';
let pc: any = null;
let offer: any = null;
let timer: any = null;
let screen: MediaStream | null = null;
let lane: any = null; // the sender that carries video
let soundLane: any = null; // the sender that carries screen sound

export const setCallUser = (userId: string) => {
  me = userId;
};

const send = async (to: string, payload: any) => {
  const { error } = await supabase.from('dm_signals').insert({ to_id: to, payload: { kind: 'call', ...payload } });
  if (error)
    throw new Error(
      /row-level security/.test(error.message) ? 'Add them as a friend first (Private messages)' : error.message
    );
};

const stop = (stream: MediaStream | null) => stream && stream.getTracks().forEach(t => t.stop());

const reset = (error = '') => {
  clearTimeout(timer);
  if (pc) pc.close();
  stop(call.get().local);
  stop(screen);
  pc = null;
  screen = null;
  offer = null;
  lane = null;
  soundLane = null;
  peerId = '';
  cid = '';
  call.set({ ...idle, error });
};

export const hangUp = () => {
  if (peerId) void send(peerId, { type: 'end', cid }).catch(e => console.log(e));
  reset();
};

export const dismissError = () => call.set({ error: '' });

const media = async (video: boolean) => {
  leaveVoice();
  const stream = await openMic();
  if (video) {
    const camera = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.addTrack(camera.getVideoTracks()[0]);
  }
  return stream;
};

const connect = (stream: MediaStream) => {
  pc = new RTCPeerConnection(config);
  const current = pc;
  stream.getTracks().forEach(t => current.addTrack(t, stream));
  const incoming: MediaStreamTrack[] = [];
  current.ontrack = (e: any) => {
    // The second audio lane is screen sound; it needs its own player
    const mic = current.getTransceivers().find((t: any) => t.receiver.track.kind === 'audio');
    if (e.track.kind === 'audio' && e.transceiver !== mic) return call.set({ remoteSound: new MediaStream([e.track]) });
    incoming.push(e.track);
    call.set({ remote: new MediaStream(incoming) });
  };
  current.onconnectionstatechange = () => {
    if (pc !== current) return;
    if (current.connectionState === 'connected') {
      clearTimeout(timer);
      call.set({ status: 'connected' });
    }
    if (current.connectionState === 'failed') reset('The call could not connect on this network');
  };
  return current;
};

// Wait for network addresses so one signal carries everything
const gathered = (conn: any) =>
  new Promise<void>(resolve => {
    if (conn.iceGatheringState === 'complete') return resolve();
    conn.addEventListener('icegatheringstatechange', () => conn.iceGatheringState === 'complete' && resolve());
    setTimeout(() => resolve(), 2500);
  });

export const startCall = async (userId: string, name: string, video: boolean) => {
  if (call.get().status !== 'idle' || userId === me) return;
  peerId = userId;
  cid = `${Date.now()}-${Math.random()}`;
  const mine = cid;
  call.set({ ...idle, status: 'calling', name, video });
  try {
    const stream = await media(video);
    if (cid !== mine) return stop(stream);
    call.set({ local: stream });
    const conn = connect(stream);
    // Voice calls get an empty video lane too, so the screen can be shared later
    lane = video
      ? conn.getSenders().find((s: any) => s.track && s.track.kind === 'video')
      : conn.addTransceiver('video', { direction: 'sendrecv' }).sender;
    soundLane = conn.addTransceiver('audio', { direction: 'sendrecv' }).sender;
    await conn.setLocalDescription(await conn.createOffer());
    await gathered(conn);
    if (cid !== mine) return;
    await send(userId, { type: 'offer', cid, video, sdp: conn.localDescription.sdp });
    timer = setTimeout(() => {
      void send(userId, { type: 'end', cid: mine }).catch(e => console.log(e));
      reset(`${name} did not answer`);
    }, 40000);
  } catch (err) {
    if (cid === mine) reset((err as any).message);
  }
};

export const callByName = async (name: string, video: boolean) => {
  const { data } = await supabase
    .from('users')
    .select('id')
    .eq('username', name)
    .maybeSingle();
  if (data) await startCall((data as any).id, name, video);
};

export const answerCall = async () => {
  const mine = cid;
  try {
    const stream = await media(call.get().video);
    if (cid !== mine || !offer) return stop(stream);
    call.set({ local: stream });
    const conn = connect(stream);
    await conn.setRemoteDescription(offer);
    const video = conn.getTransceivers().find((t: any) => t.receiver.track.kind === 'video');
    if (video) {
      video.direction = 'sendrecv';
      lane = video.sender;
    }
    const sound = conn.getTransceivers().filter((t: any) => t.receiver.track.kind === 'audio')[1];
    if (sound) {
      sound.direction = 'sendrecv';
      soundLane = sound.sender;
    }
    await conn.setLocalDescription(await conn.createAnswer());
    await gathered(conn);
    if (cid !== mine) return;
    await send(peerId, { type: 'answer', cid, sdp: conn.localDescription.sdp });
    clearTimeout(timer);
  } catch (err) {
    if (cid !== mine) return;
    void send(peerId, { type: 'end', cid }).catch(e => console.log(e));
    reset((err as any).message);
  }
};

export const onCallSignal = async (from: string, data: any) => {
  if (data.type === 'offer') {
    if (call.get().status !== 'idle') return send(from, { type: 'end', cid: data.cid });
    peerId = from;
    cid = data.cid;
    offer = { type: 'offer', sdp: data.sdp };
    call.set({ ...idle, status: 'ringing', name: 'Someone', video: !!data.video });
    timer = setTimeout(() => reset(), 40000);
    const { data: user } = await supabase
      .from('users')
      .select('username')
      .eq('id', from)
      .maybeSingle();
    if (user && cid === data.cid) call.set({ name: (user as any).username });
  } else if (from === peerId && data.cid === cid) {
    if (data.type === 'answer' && pc) await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
    if (data.type === 'share') call.set({ theirScreen: !!data.on });
    if (data.type === 'end') reset();
  }
};

export const toggleMute = () => {
  const { local, muted } = call.get();
  if (local) local.getAudioTracks().forEach(t => (t.enabled = muted));
  call.set({ muted: !muted });
};

const tellShare = (on: boolean) => void send(peerId, { type: 'share', cid, on }).catch(e => console.log(e));

/** Shows the screen in place of the camera (or of nothing, on a voice call). */
export const toggleShare = async () => {
  const { local } = call.get();
  const sender = lane;
  if (!sender || !local) return;
  if (screen) {
    stop(screen);
    screen = null;
    await sender.replaceTrack(local.getVideoTracks()[0] || null);
    if (soundLane) await soundLane.replaceTrack(null);
    tellShare(false);
    return call.set({ sharing: false });
  }
  const mine = cid;
  let picked: MediaStream;
  try {
    picked = await pickScreen();
  } catch (e) {
    return;
  }
  if (cid !== mine) return stop(picked);
  screen = picked;
  const track = picked.getVideoTracks()[0];
  track.onended = () => screen === picked && void toggleShare();
  await sender.replaceTrack(track);
  if (soundLane) await soundLane.replaceTrack(picked.getAudioTracks()[0] || null);
  tellShare(true);
  call.set({ sharing: true });
};
