import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, List, ListItem, ListItemText, TextField, Button, Typography } from '@material-ui/core';

import { getDmState, hideDms, onDmChange, openDm, sendDm, showDms } from '../../lib/dm';

export default function DmDialog() {
  const [dm, setDm] = useState(getDmState());
  const [text, setText] = useState('');

  useEffect(() => onDmChange(setDm), []);

  const conversation = dm.active ? dm.conversations[dm.active] : undefined;
  const count = conversation ? conversation.messages.length : 0;

  useEffect(() => {
    const bottom = document.getElementById('dm-bottom');
    if (bottom) bottom.scrollIntoView();
  }, [count, dm.open, dm.active]);

  const handleSend = () => {
    sendDm(dm.active, text);
    setText('');
  };

  return (
    <Dialog open={dm.open} onClose={hideDms} fullWidth maxWidth="xs">
      <DialogTitle>
        {conversation ? (
          <React.Fragment>
            <Button onClick={showDms}>Back</Button> {conversation.name}
          </React.Fragment>
        ) : (
          'Private messages'
        )}
      </DialogTitle>
      <DialogContent>
        {!conversation && (
          <List>
            {Object.keys(dm.conversations).map(userId => (
              <ListItem button key={userId} onClick={() => openDm(userId)}>
                <ListItemText
                  primary={dm.conversations[userId].name}
                  secondary={dm.conversations[userId].unread ? `${dm.conversations[userId].unread} new` : ''}
                />
              </ListItem>
            ))}
            {!Object.keys(dm.conversations).length && (
              <Typography>Click someone in the member list, then press Message.</Typography>
            )}
          </List>
        )}
        {conversation && (
          <React.Fragment>
            <div className="dm-messages">
              {conversation.messages.map(m => (
                <div key={m.id} className={m.mine ? 'dm-message mine' : 'dm-message'}>
                  <div className="dm-bubble">{m.text}</div>
                  {m.mine && m.status !== 'sent' && (
                    <Typography variant="caption">
                      {m.status === 'sending' ? 'Sending...' : 'Waiting until you are both online'}
                    </Typography>
                  )}
                </div>
              ))}
              <div id="dm-bottom" />
            </div>
            <TextField
              id="dm-input"
              placeholder={`Message ${conversation.name}`}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && handleSend()}
              autoComplete="off"
              autoFocus
              fullWidth
            />
            <Typography variant="caption">Sent directly between your browsers. History stays on this device.</Typography>
          </React.Fragment>
        )}
      </DialogContent>
    </Dialog>
  );
}
