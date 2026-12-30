import React from 'react';
import { useSelector } from 'react-redux';
import { Typography, Button } from '@material-ui/core';

import { openDmByName } from '../../lib/dm';
import { callByName } from '../../lib/call';
import { safeUrl } from '../../lib/profiles';
import UserAvatar, { UserName, ProfileEffect, useProfile } from '../Profile/UserAvatar';

export default function UserInfo(props) {
  const { userName, setUserInfoVisible } = props;
  const me = useSelector(state => state.user.userName);
  const card = useProfile(userName);
  const profile = (card && card.profile) || {};
  const banner = safeUrl(profile.banner);

  const act = action => {
    setUserInfoVisible(false);
    void action(userName);
  };

  return (
    <div className="profile-card">
      <div
        className="profile-banner"
        style={{ backgroundColor: profile.color || 'var(--sc-accent)', backgroundImage: banner ? `url("${banner}")` : undefined }}
      />
      <div className="profile-body">
        <UserAvatar userName={userName} size={68} />
        <Typography variant="h6">
          <UserName userName={userName} />
        </Typography>
        <Typography variant="body2" gutterBottom>{profile.bio}</Typography>
        {userName !== me && (
          <React.Fragment>
            <Button onClick={() => act(openDmByName)}>Message</Button>
            <Button onClick={() => act(name => callByName(name, false))}>Call</Button>
            <Button onClick={() => act(name => callByName(name, true))}>Video</Button>
          </React.Fragment>
        )}
      </div>
      <ProfileEffect effect={profile.effect} />
    </div>
  );
}
