import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, TextField, Button, Typography } from '@material-ui/core';
import { findGifs, giphyKey, isMediaUrl } from '../../lib/gif';

export default function GifPicker(props: { open: boolean; onClose: () => void; onPick: (url: string) => void }) {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState([] as { url: string; title: string }[]);
  const [message, setMessage] = useState('');

  const search = async (q: string) => {
    if (isMediaUrl(q.trim())) return pick(q.trim());
    if (!giphyKey) return;
    try {
      setMessage('');
      setGifs(await findGifs(q));
    } catch (err) {
      setMessage((err as any).message);
    }
  };

  const pick = (url: string) => {
    props.onPick(url);
    props.onClose();
    setQuery('');
  };

  useEffect(() => {
    if (props.open) void search(''); // eslint-disable-next-line
  }, [props.open]);

  return (
    <Dialog open={props.open} onClose={props.onClose} fullWidth maxWidth="sm">
      <DialogContent>
        <div className="music-row">
          <TextField
            id="gif-search"
            placeholder="Search GIPHY (or paste a GIPHY link)"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyPress={e => e.key === 'Enter' && void search(query)}
            autoFocus
            fullWidth
          />
          <Button onClick={() => void search(query)}>Search</Button>
        </div>
        {!giphyKey && <Typography>GIF search needs a GIPHY key. Pasting a GIPHY image link works already.</Typography>}
        {message && <Typography>{message}</Typography>}
        <div className="gif-grid">
          {gifs.map(g => (
            <img key={g.url} src={g.url} alt={g.title} onClick={() => pick(g.url)} />
          ))}
        </div>
        <Typography variant="caption">Powered by GIPHY</Typography>
      </DialogContent>
    </Dialog>
  );
}
