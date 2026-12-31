import React, { useEffect, useRef, useState } from 'react';
import { getVoiceState, onVoiceChange } from '../../lib/voice';

function Screen({ stream, name }: { stream: MediaStream; name: string }) {
  const ref = useRef<any>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  const fullScreen = () => ref.current && ref.current.requestFullscreen && ref.current.requestFullscreen();
  return (
    <div>
      <div style={{ margin: '4px 0' }}>
        {name}'s screen
        <button type="button" onClick={fullScreen}>
          Full screen
        </button>
      </div>
      <video ref={ref} autoPlay playsInline muted />
    </div>
  );
}

/** Screens that people in your voice channel are sharing. */
export default function ScreenShares() {
  const [voice, setVoice] = useState(getVoiceState());
  const [hidden, setHidden] = useState(false);
  useEffect(() => onVoiceChange(setVoice), []);

  const sharers = voice.users.filter(u => voice.screens[u.userId]);
  if (!sharers.length) return null;

  return (
    <div className={`screen-shares ${hidden ? 'hidden' : ''}`}>
      <button type="button" onClick={() => setHidden(!hidden)}>
        {hidden ? `Watch screen (${sharers.length})` : 'Hide'}
      </button>
      {!hidden && sharers.map(u => <Screen key={u.userId} stream={voice.screens[u.userId]} name={u.userName} />)}
    </div>
  );
}
