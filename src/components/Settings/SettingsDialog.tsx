import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Dialog, DialogContent, Tabs, Tab, Button, TextField, Typography } from '@material-ui/core';

import { StoreState } from '../../reducers';
import { ui } from '../../lib/store';
import { fonts, presets, setTheme, theme } from '../../lib/theme';
import { effects, frames, nameStyles, Profile, saveProfile, uploadImage } from '../../lib/profiles';
import { useProfile } from '../Profile/UserAvatar';
import UserInfo from '../UserInfo/UserInfo';
import GifPicker from '../Gif/GifPicker';

const colorNames = [
  ['rail', 'Server bar'],
  ['side', 'Side panels'],
  ['main', 'Chat top'],
  ['background2', 'Chat bottom'],
  ['input', 'Message box'],
  ['accent', 'Accent'],
  ['text', 'Text']
];

export default function SettingsDialog() {
  const { settingsOpen } = ui.useValue();
  const current = theme.useValue();
  const user = useSelector((state: StoreState) => state.user);
  const card = useProfile(user.userName);
  const [tab, setTab] = useState(0);
  const [avatar, setAvatar] = useState('');
  const [profile, setProfile] = useState({} as Profile);
  const [picking, setPicking] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (card) {
      setAvatar(card.avatar);
      setProfile(card.profile);
    }
  }, [card, settingsOpen]);

  const store = async (nextAvatar: string, next: Profile) => {
    setAvatar(nextAvatar);
    setProfile(next);
    try {
      await saveProfile(user.userId, nextAvatar, next);
      setMessage('Saved');
    } catch (err) {
      setMessage((err as any).message);
    }
  };

  const setImage = (which: string, url: string) =>
    which === 'avatar' ? store(url, profile) : store(avatar, { ...profile, banner: url });

  const upload = async (which: string, e: any) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      setMessage('Uploading...');
      await setImage(which, await uploadImage(user.userId, file));
    } catch (err) {
      setMessage((err as any).message);
    }
  };

  const select = (label: string, key: keyof Profile, options: string[]) => (
    <label>
      {label}{' '}
      <select aria-label={label} value={profile[key] || 'none'} onChange={e => void store(avatar, { ...profile, [key]: e.target.value })}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );

  return (
    <Dialog open={settingsOpen} onClose={() => ui.set({ settingsOpen: false })} fullWidth maxWidth="sm">
      <Tabs value={tab} onChange={(e, value) => setTab(value)}>
        <Tab label="Appearance" />
        <Tab label="Profile" />
        <Tab label="About" />
      </Tabs>
      <DialogContent style={{ minHeight: 420 }}>
        {tab === 0 && (
          <React.Fragment>
            <div className="settings-row">
              {Object.keys(presets).map(name => (
                <button
                  key={name}
                  className={current.preset === name ? 'swatch on' : 'swatch'}
                  style={{ background: presets[name].main, color: presets[name].text, borderBottom: `6px solid ${presets[name].accent}` }}
                  onClick={() => setTheme(presets[name])}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="settings-row">
              {colorNames.map(([key, label]) => (
                <label key={key}>
                  <input
                    type="color"
                    aria-label={label}
                    value={(current as any)[key]}
                    onChange={e => setTheme({ [key]: e.target.value, preset: 'Custom' } as any)}
                  />{' '}
                  {label}
                </label>
              ))}
            </div>
            <div className="settings-row">
              <label>
                Font{' '}
                <select value={current.font} onChange={e => setTheme({ font: e.target.value })}>
                  {fonts.map(f => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label>
                Corners{' '}
                <input type="range" min="0" max="24" value={current.radius} onChange={e => setTheme({ radius: Number(e.target.value) })} />
              </label>
              <label>
                Animations{' '}
                <select value={current.animations} onChange={e => setTheme({ animations: e.target.value as any })}>
                  <option>off</option>
                  <option>normal</option>
                  <option>extra</option>
                </select>
              </label>
              <label>
                <input type="checkbox" checked={current.compact} onChange={e => setTheme({ compact: e.target.checked })} /> Compact chat
              </label>
            </div>
          </React.Fragment>
        )}
        {tab === 1 && (
          <React.Fragment>
            <UserInfo userName={user.userName} setUserInfoVisible={() => undefined} />
            {['avatar', 'banner'].map(which => (
              <div className="settings-row" key={which}>
                <label>
                  Upload {which} <input type="file" accept="image/gif,image/png,image/jpeg,image/webp" onChange={e => void upload(which, e)} />
                </label>
                <Button onClick={() => setPicking(which)}>GIF {which}</Button>
                <Button onClick={() => void setImage(which, '')}>Remove</Button>
              </div>
            ))}
            <div className="settings-row">
              <label>
                Colour{' '}
                <input type="color" value={profile.color || '#5865f2'} onChange={e => setProfile({ ...profile, color: e.target.value })} onBlur={() => void store(avatar, profile)} />
              </label>
              {select('Frame', 'frame', frames)}
              {select('Effect', 'effect', Object.keys(effects))}
              {select('Name style', 'nameStyle', nameStyles)}
            </div>
            <TextField
              id="profile-bio"
              label="About me"
              value={profile.bio || ''}
              onChange={e => setProfile({ ...profile, bio: e.target.value.slice(0, 190) })}
              onBlur={() => void store(avatar, profile)}
              fullWidth
              multiline
            />
            <Typography variant="caption">{message}</Typography>
            <GifPicker open={!!picking} onClose={() => setPicking('')} onPick={url => void setImage(picking, url)} />
          </React.Fragment>
        )}
        {tab === 2 && (
          <Typography>
            <a href="https://github.com/coconutbreadisgood-cell/Snakecord" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>
              Source code on GitHub
            </a>
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
