import React, { useEffect, useRef, useState } from 'react';
import { Paper, TextField, Button, Typography } from '@material-ui/core';

import { getVoiceState, onVoiceChange } from '../../lib/voice';
import {
  addTrack,
  currentPosition,
  getMusicState,
  nextTrack,
  onMusicChange,
  parseVideoId,
  togglePlay
} from '../../lib/music';

declare var window: any;

let apiReady: Promise<any> | null = null;
const loadYouTube = () => {
  if (!apiReady) {
    apiReady = new Promise(resolve => {
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(script);
    });
  }
  return apiReady;
};

export default function MusicPlayer() {
  const [voice, setVoice] = useState(getVoiceState());
  const [music, setMusic] = useState(getMusicState());
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<any>(null);
  const loaded = useRef('');

  useEffect(() => onVoiceChange(setVoice), []);
  useEffect(() => onMusicChange(setMusic), []);

  const track = voice.channelId ? music.queue[0] : undefined;
  const hasTrack = !!track;

  // The player exists only while something is queued
  useEffect(() => {
    if (!hasTrack) return;
    let cancelled = false;
    const box = holder.current;
    void loadYouTube().then(YT => {
      if (cancelled || !box) return;
      const target = document.createElement('div');
      box.appendChild(target);
      player.current = new YT.Player(target, {
        width: '100%',
        height: 200,
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => setReady(true),
          onStateChange: (event: any) => {
            if (event.data === 0) nextTrack(loaded.current);
          },
          onError: () => setMessage('YouTube will not play that one here. Press Skip.')
        }
      });
    });
    return () => {
      cancelled = true;
      if (player.current) player.current.destroy();
      player.current = null;
      loaded.current = '';
      setReady(false);
      if (box) box.innerHTML = '';
    };
  }, [hasTrack]);

  // Follow the shared state
  const follow = () => {
    const yt = player.current;
    const state = getMusicState();
    const current = state.queue[0];
    if (!yt || !ready || !current) return;
    const position = currentPosition();
    if (loaded.current !== current.key) {
      loaded.current = current.key;
      setMessage('');
      const video = { videoId: current.videoId, startSeconds: position };
      if (state.playing) yt.loadVideoById(video);
      else yt.cueVideoById(video);
      return;
    }
    if (Math.abs(yt.getCurrentTime() - position) > 2) yt.seekTo(position, true);
    if (state.playing) yt.playVideo();
    else yt.pauseVideo();
  };

  useEffect(follow, [ready, music]);

  if (!voice.channelId) return null;

  const handleAdd = () => {
    const videoId = parseVideoId(link);
    if (!videoId) {
      setMessage('Paste a YouTube or YouTube Music song link');
      return;
    }
    setMessage('');
    setLink('');
    addTrack(videoId);
  };

  return (
    <Paper className="music-panel">
      <div ref={holder} />
      <div className="music-row">
        <TextField
          id="music-link"
          placeholder="Paste a YouTube link"
          value={link}
          onChange={e => setLink(e.target.value)}
          onKeyPress={e => e.key === 'Enter' && handleAdd()}
          autoComplete="off"
          fullWidth
        />
        <Button onClick={handleAdd}>Add</Button>
      </div>
      {track && (
        <div className="music-row">
          <Button onClick={togglePlay}>{music.playing ? 'Pause' : 'Play'}</Button>
          <Button onClick={() => nextTrack(track.key)}>Skip</Button>
          <Button onClick={follow}>Sync</Button>
          {music.queue.length > 1 && <Typography variant="caption">{music.queue.length - 1} up next</Typography>}
        </div>
      )}
      {message && <Typography variant="caption">{message}</Typography>}
    </Paper>
  );
}
