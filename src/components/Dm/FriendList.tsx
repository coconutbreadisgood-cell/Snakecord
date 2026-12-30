import React, { useEffect, useState } from 'react';
import { TextField, Button, Typography } from '@material-ui/core';
import { acceptFriend, addFriend, friends, loadFriends, removeFriend } from '../../lib/friends';
import { hideDms, openDm } from '../../lib/dm';
import { startCall } from '../../lib/call';

export default function FriendList() {
  const { list } = friends.useValue();
  const [name, setName] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => void loadFriends() as any, []);

  const add = async () => {
    setNote(await addFriend(name));
    setName('');
  };

  const call = (userId: string, who: string, video: boolean) => {
    hideDms();
    void startCall(userId, who, video);
  };

  return (
    <div className="friends">
      <div className="music-row">
        <TextField
          id="friend-name"
          placeholder="Add a friend by username"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyPress={e => e.key === 'Enter' && void add()}
          autoComplete="off"
          fullWidth
        />
        <Button onClick={() => void add()}>Add</Button>
      </div>
      <Typography variant="caption">{note}</Typography>
      {list.map(f => (
        <div className="friend-row" key={f.userId}>
          <span>{f.name}</span>
          {f.accepted ? (
            <React.Fragment>
              <Button onClick={() => openDm(f.userId, f.name)}>Message</Button>
              <Button onClick={() => call(f.userId, f.name, false)}>Call</Button>
              <Button onClick={() => call(f.userId, f.name, true)}>Video</Button>
              <Button onClick={() => window.confirm(`Remove ${f.name} from friends?`) && void removeFriend(f.userId)}>Remove</Button>
            </React.Fragment>
          ) : f.incoming ? (
            <React.Fragment>
              <em>wants to be friends</em>
              <Button onClick={() => void acceptFriend(f.userId)}>Accept</Button>
              <Button onClick={() => void removeFriend(f.userId)}>Decline</Button>
            </React.Fragment>
          ) : (
            <React.Fragment>
              <em>request sent</em>
              <Button onClick={() => void removeFriend(f.userId)}>Cancel</Button>
            </React.Fragment>
          )}
        </div>
      ))}
    </div>
  );
}
