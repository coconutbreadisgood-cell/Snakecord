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
