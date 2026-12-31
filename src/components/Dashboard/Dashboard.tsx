import React, { useEffect } from 'react';
import { loadUserData, updateActiveUserList } from '../../actions';
import { useDispatch } from 'react-redux';
import { useSelector } from 'react-redux';

import createHashHistory from '../../history';
import Sidebar from '../Sidebar/Sidebar';
import SendMessage from '../SendMessage/SendMessage';
import Header from '../Header/Header';
import Messages from '../Messages/Messages';
import MusicPlayer from '../Music/MusicPlayer';
import DmDialog from '../Dm/DmDialog';
import SettingsDialog from '../Settings/SettingsDialog';
import ScreenShares from '../Call/ScreenShares';
import CallPanel from '../Call/CallPanel';
import ActiveUserList from '../ActiveUserList/ActiveUserList';
import { StoreState } from '../../reducers';

export default function Dashboard() {
  // Get State from Redux Store
  const user = useSelector((state: StoreState) => state.user);
  const { activeServer } = useSelector((state: StoreState) => state.chat);
  const dispatch = useDispatch();

  // Gets initial user data, then refreshes the member list every few minutes
  useEffect(() => {
    if (!user.isSignedIn) {
      createHashHistory.push('/');
      return;
    }
    dispatch(loadUserData(user.userId));
  }, [dispatch, user.isSignedIn, user.userId]);

  useEffect(() => {
    const timer = setInterval(() => dispatch(updateActiveUserList(activeServer.split('-')[1])), 60000);
    return () => clearInterval(timer);
  }, [dispatch, activeServer]);

  // Watches viewport height (fix for mobile address bar size)
  window.addEventListener('resize', () => {
    let vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
  });

  return (
    <div className="dashboard">
      <div className="grid-container">
        <div className="sidebar-grid">
          <Sidebar />
        </div>

        <div className="messages-grid">
          <Header />
          <Messages />
        </div>

        <div className="user-list-grid">
          <ActiveUserList />
        </div>

        <div className="send-messages-grid">
          <SendMessage />
        </div>

        <MusicPlayer />
        <DmDialog />
        <SettingsDialog />
        <CallPanel />
        <ScreenShares />
      </div>
    </div>
  );
}
