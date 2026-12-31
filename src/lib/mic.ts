// Virtual microphones used by voice changers and soundboards
export const blockedMic = /voicemod|voicemeeter|vb-audio|cable output|soundboard|morphvox/i;

/**
 * Opens a real microphone. If the default is a voice changer's virtual device,
 * another microphone is used instead. This runs in the speaker's own browser.
 */
export const openMic = async (): Promise<MediaStream> => {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  const media = await navigator.mediaDevices.getUserMedia({ audio });
  const track = media.getAudioTracks()[0];
  if (!track || !blockedMic.test(track.label)) return media;
  media.getTracks().forEach(t => t.stop());

  const devices = await navigator.mediaDevices.enumerateDevices();
  const real = devices.find(
    d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications' && d.label && !blockedMic.test(d.label)
  );
  if (!real) throw new Error('Voice changers are blocked here. Plug in or select a real microphone.');
  return navigator.mediaDevices.getUserMedia({ audio: { ...audio, deviceId: { exact: real.deviceId } } });
};

/**
 * Asks for the screen with its sound, which makes the browser offer its
 * "share audio" switch. Voice filters are off so music and games sound right,
 * and browsers that can will leave this call's own voices out.
 */
export const pickScreen = (): Promise<MediaStream> =>
  (navigator.mediaDevices as any).getDisplayMedia({
    video: true,
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true },
    systemAudio: 'include'
  });
