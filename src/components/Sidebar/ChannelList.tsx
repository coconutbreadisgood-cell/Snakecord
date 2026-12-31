import React, { useState, useEffect } from 'react';
import { MoreVert, Settings } from '@material-ui/icons';
import {
  List,
  ListItem,
  ListItemAvatar,
  Tooltip,
  IconButton,
  Typography,
  ListItemText,
  Menu,
  MenuItem,
  Slide,
  Button
} from '@material-ui/core';
import { changeChannel, signOut } from '../../actions';
import { useSelector, useDispatch } from 'react-redux';
import { getInviteCode, isServerAdmin } from '../../lib/api';
import { canShareScreen, startScreenShare, stopScreenShare, getVoiceState, getVolume, joinVoice, leaveVoice, onVoiceChange, setVolume } from '../../lib/voice';
import { StoreState } from '../../reducers';
import { ui } from '../../lib/store';
import { getMusicState, onMusicChange } from '../../lib/music';
import UserAvatar, { UserName } from '../Profile/UserAvatar';

interface ChannelListProps {
  setDrawerVisible?: (drawerVisible: boolean) => void;
  setModalVisible: (modalVisible: boolean) => void;
  setModalType: (modalType: string) => void;
  handleSnackMessage: (response: string, pass: boolean) => void;
}

export default function ChannelList(props: ChannelListProps) {
  // Get State from Redux Store
  const chatStore = useSelector((state: StoreState) => state.chat);
  const { activeServer, activeChannel } = chatStore;
  const server = chatStore.servers[activeServer];
  const channels = server ? Object.keys(server.channels) : [];
  const dispatch = useDispatch();
  const user = useSelector((state: StoreState) => state.user);

  // Get props from parent
  const { setDrawerVisible, setModalVisible, setModalType, handleSnackMessage } = props;

  // Local state
  const [serverAnchorEl, setServerAnchorEl] = useState(null);
  const [channelAnchorEl, setChannelAnchorEl] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [voice, setVoice] = useState(getVoiceState());

  useEffect(() => onVoiceChange(setVoice), []);
  const [music, setMusic] = useState(getMusicState());
  useEffect(() => onMusicChange(setMusic), []);
  const playing = music.queue[0];

  useEffect(() => {
    if (voice.error) handleSnackMessage(voice.error, false); // eslint-disable-next-line
  }, [voice.error]);

  // When user or active server changes, check if we are admin
  useEffect(() => {
    // Gets the status if we are admin of current server (allows us to change server settings)
    async function getAdmin() {
      let serverId = activeServer.split('-')[1];
      const response = await isServerAdmin(serverId, user.userId);
      setIsAdmin(response);
    }

    getAdmin();
  }, [activeServer, user]);

  // Channels named "voice..." start a call when clicked
  const isVoiceChannel = (channel: string) => channel.split('-')[0].toLowerCase().startsWith('voice');

  // Handle channel change, and closes drawer if on mobile view
  const handleChannelChange = (channel: string) => {
    dispatch(changeChannel(channel));
    if (isVoiceChannel(channel)) {
      void joinVoice(channel.split('-')[1], { userId: user.userId, userName: user.userName });
    }
    if (typeof setDrawerVisible !== 'undefined') setDrawerVisible(false);
  };

  // Checks if only 1 channel, if so does not call callback to delete channel
  const handleChannelDelete = (callBack: Function) => {
    if (channels.length === 1) {
      handleSnackMessage('Please delete the server if only 1 channel', false);
    } else {
      callBack();
    }
  };

  // Handles to show modal, and its type
  const handleModalShow = (modalType: string) => {
    setModalType(modalType);
    setModalVisible(true);
  };

  // Handles showing of Settings Menu
  const handleSettingsClick = (e: any, type: string) => {
    if (type === 'server') setServerAnchorEl(e.currentTarget);
    else if (type === 'channel') setChannelAnchorEl(e.currentTarget);
  };

  // Handles closing settings menu
  const handleClose = () => {
    setServerAnchorEl(null);
    setChannelAnchorEl(null);
  };

  // Signs the user out
  const handleSignOut = () => {
    dispatch(signOut());
  };

  // Copies the invite code for the current server
  const handleCopyInvite = async () => {
    try {
      const code = await getInviteCode(activeServer.split('-')[1]);
      try {
        await navigator.clipboard.writeText(code);
        handleSnackMessage(`Invite code ${code} copied`, false);
      } catch (err) {
        handleSnackMessage(`Invite code: ${code}`, false);
      }
    } catch (err) {
      handleSnackMessage((err as any).message, false);
    }
  };

  return (
    <div className="channels-container">
      <List className="channel-list">
        <ListItem className="title-container">
          {activeServer.split('-')[0] || 'No server yet'}
          {isAdmin ? (
            <React.Fragment>
              <Tooltip title="Server Settings" key="server-settings" placement="right" className="tooltip">
                <IconButton onClick={e => handleSettingsClick(e, 'server')}>
                  {' '}
                  <MoreVert />{' '}
                </IconButton>
              </Tooltip>
            </React.Fragment>
          ) : null}
        </ListItem>
        {channels.map((channel, i) => (
          <React.Fragment key={channel + activeServer}>
          <Slide direction="right" in={true} timeout={200 * (i + 1)}>
            <ListItem
              onClick={e => handleChannelChange(channel)}
              button
              selected={channel === activeChannel}
              className="channel-item"
            >
              <Typography variant="body1">
                <i className="channel-hashtag">#</i>
                {channel.split('-')[0].toLowerCase()}
              </Typography>
              {isAdmin ? (
                <Tooltip title="Server Settings" key="server-settings" placement="right" className="tooltip">
                  <IconButton onClick={e => handleSettingsClick(e, 'channel')}>
                    {' '}
                    <Settings className="channel-settings" />{' '}
                  </IconButton>
                </Tooltip>
              ) : null}
            </ListItem>
          </Slide>
            {voice.channelId === channel.split('-')[1] && (
              <div>
                {voice.users.map(member => (
                  <div className="user-voice-item" key={member.userId}>
                    <UserAvatar userName={member.userName} size={32} />
                    <div className="user-voice-name">
                      <UserName userName={member.userName} />
                    </div>
                    {member.userId !== user.userId && (
                      <input
                        type="range"
                        className="voice-volume"
                        title={`Volume of ${member.userName} (left = muted)`}
                        min="0"
                        max="1"
                        step="0.05"
                        value={getVolume(member.userId)}
                        onChange={e => setVolume(member.userId, Number(e.target.value))}
                      />
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className="music-button"
                  onClick={() => {
                    ui.set({ musicOpen: !ui.get().musicOpen });
                    if (setDrawerVisible) setDrawerVisible(false);
                  }}
                >
                  <span role="img" aria-label="music">
                    🎵
                  </span>{' '}
                  {playing ? `Listening to: ${playing.title || 'a song from a link'}` : 'What we listening to?'}
                </button>
              </div>
            )}
          </React.Fragment>
        ))}
      </List>

      <div className="user-options">
        {voice.channelId && canShareScreen() && (
          <Button color="primary" variant="contained" fullWidth onClick={() => (voice.sharing ? stopScreenShare() : void startScreenShare())}>
            {voice.sharing ? 'Stop sharing' : 'Share screen'}
          </Button>
        )}
        {voice.channelId && (
          <Button color="secondary" variant="contained" fullWidth onClick={leaveVoice}>
            Leave voice
          </Button>
        )}
        <ListItem className="user-info">
          <ListItemAvatar>
            <UserAvatar userName={user.userName} />
          </ListItemAvatar>
          <ListItemText primary={user.userName} />
          <IconButton aria-label="Settings" onClick={() => ui.set({ settingsOpen: true })}>
            <Settings />
          </IconButton>
          <Button onClick={handleSignOut}>Sign out</Button>
        </ListItem>
      </div>


      <Menu
        id="server-settings-menu"
        anchorEl={serverAnchorEl}
        open={Boolean(serverAnchorEl)}
        onClick={handleClose}
        onClose={handleClose}
      >
        <MenuItem onClick={handleCopyInvite}> Copy Invite Code </MenuItem>
        <MenuItem onClick={() => handleModalShow('server-rename')}> Change Server Name </MenuItem>
        <MenuItem onClick={() => handleModalShow('server-delete')}> Delete Server </MenuItem>
        <MenuItem onClick={() => handleModalShow('channel-create')}> Add Channel </MenuItem>
      </Menu>

      <Menu
        id="channel-settings-menu"
        anchorEl={channelAnchorEl}
        open={Boolean(channelAnchorEl)}
        onClick={handleClose}
        onClose={handleClose}
      >
        <MenuItem onClick={() => handleModalShow('channel-rename')}> Change Channel Name </MenuItem>
        <MenuItem onClick={() => handleChannelDelete(() => handleModalShow('channel-delete'))}>
          {' '}
          Delete Channel{' '}
        </MenuItem>
      </Menu>
    </div>
  );
}
