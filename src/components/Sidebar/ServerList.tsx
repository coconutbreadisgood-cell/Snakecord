import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { GroupWork, AddCircleOutline, Forum } from '@material-ui/icons';
import { List, Tooltip, IconButton, Badge } from '@material-ui/core';
import { changeServer, changeView } from '../../actions';
import { StoreState } from '../../reducers';
import { friends } from '../../lib/friends';
import { getDmState, onDmChange, showDms } from '../../lib/dm';

interface ServerListProps {
  setModalVisible: (modalVisible: boolean) => void;
  setModalType: (modalType: string) => void;
}

export default function ServerList(props: ServerListProps) {
  // Get State from Redux Store
  const chatStore = useSelector((state: StoreState) => state.chat);
  const servers = Object.keys(chatStore.servers);
  const dispatch = useDispatch();
  const [dm, setDm] = useState(getDmState());
  useEffect(() => onDmChange(setDm), []);
  const unread = Object.keys(dm.conversations).reduce((n, id) => n + dm.conversations[id].unread, 0);

  // Get props from parent
  const { setModalVisible, setModalType } = props;

  // Handles server change, and closes drawer if on mobile view
  const handleServerChange = (server: string) => {
    dispatch(changeServer(server));
  };

  // Handles to show modal, and its type
  const handleModalShow = () => {
    setModalType('server-create-join');
    setModalVisible(true);
  };

  // Handles changing the view and calls callback function
  const handleChangeView = (view: string, callBack?: Function) => {
    dispatch(changeView(view));
    if (callBack !== undefined) callBack();
  };

  const requests = friends.useValue().list.filter(f => f.incoming && !f.accepted).length;

  return (
    <div className="servers-container">
      <List>
        <Tooltip title="Private messages" key="dms" placement="right" className="tooltip">
          <IconButton className="home-icon" aria-label="Private messages" onClick={showDms}>
            <Badge badgeContent={unread + requests} color="secondary">
              <Forum />
            </Badge>
          </IconButton>
        </Tooltip>
        <div className="menu-seperator" />

        {servers.map(server => (
          <Tooltip title={server.split('-')[0]} key={server} placement="right" className="tooltip">
            <IconButton
              className="server-icon"
              onClick={() => handleChangeView('servers', () => handleServerChange(server))}
            >
              <GroupWork />
            </IconButton>
          </Tooltip>
        ))}

        <Tooltip title="Create Server" key="create-server" placement="right" className="tooltip">
          <IconButton className="server-icon" onClick={() => handleChangeView('servers', () => handleModalShow())}>
            <AddCircleOutline />
          </IconButton>
        </Tooltip>
      </List>
    </div>
  );
}
