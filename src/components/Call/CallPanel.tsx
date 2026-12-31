import React, { useEffect, useRef } from 'react';
import { Button } from '@material-ui/core';
import { canShareScreen } from '../../lib/voice';
import { answerCall, call, dismissError, hangUp, toggleMute, toggleShare } from '../../lib/call';

function Media({ stream, video, self }: { stream: MediaStream | null; video: boolean; self?: boolean }) {
  const ref = useRef<any>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream, video]);
  if (video) return <video ref={ref} autoPlay playsInline muted={self} className={self ? 'self' : 'other'} />;
  return self ? null : <audio ref={ref} autoPlay />;
}

export default function CallPanel() {
  const state = call.useValue();
  if (state.status === 'idle') {
    return state.error ? (
      <div className="call-panel">
        {state.error}
        <Button onClick={dismissError}>OK</Button>
      </div>
    ) : null;
  }
  const label = {
    calling: `Calling ${state.name}...`,
    ringing: `${state.name} is calling${state.video ? ' (video)' : ''}`,
    connected: `In a call with ${state.name}`,
    idle: ''
  }[state.status];
  return (
    <div className="call-panel">
      <div>{label}</div>
      <Media stream={state.remote} video={state.video || state.theirScreen} />
      <Media stream={state.remoteSound} video={false} />
      {state.video && <Media stream={state.local} video self />}
      {state.status === 'ringing' && !state.local && (
        <Button variant="contained" color="primary" onClick={() => void answerCall()}>
          Answer
        </Button>
      )}
      {state.status === 'connected' && <Button onClick={toggleMute}>{state.muted ? 'Unmute' : 'Mute'}</Button>}
      {state.status === 'connected' && canShareScreen() && (
        <Button onClick={() => void toggleShare()}>{state.sharing ? 'Stop sharing' : 'Share screen'}</Button>
      )}
      <Button onClick={hangUp}>{state.status === 'ringing' ? 'Decline' : 'Hang up'}</Button>
    </div>
  );
}
