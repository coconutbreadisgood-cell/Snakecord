import React, { useEffect } from 'react';
import { effects, fetchProfile, profiles, safeUrl } from '../../lib/profiles';

export const useProfile = (userName: string) => {
  const all = profiles.useValue();
  useEffect(() => {
    void fetchProfile(userName);
  }, [userName]);
  return all[userName];
};

export default function UserAvatar(props: { userName: string; size?: number; onClick?: (e: any) => void }) {
  const card = useProfile(props.userName);
  const size = props.size || 40;
  const profile = (card && card.profile) || {};
  return (
    <span
      className={`avatar frame-${profile.frame || 'none'}`}
      style={{ width: size, height: size, ['--frame' as any]: profile.color || 'var(--sc-accent)' }}
      onClick={props.onClick}
    >
      <img src={(card && safeUrl(card.avatar)) || process.env.PUBLIC_URL + '/user.png'} alt="user icon" />
    </span>
  );
}

export function UserName(props: { userName: string; text?: string }) {
  const card = useProfile(props.userName);
  const profile = (card && card.profile) || {};
  return (
    <span className={`name-${profile.nameStyle || 'none'}`} style={{ ['--frame' as any]: profile.color || 'var(--sc-accent)' }}>
      {props.text || props.userName}
    </span>
  );
}

export function ProfileEffect({ effect }: { effect?: string }) {
  const icon = effects[effect || 'none'];
  if (!icon) return null;
  return (
    <div className="profile-effect">
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          style={{
            position: 'absolute',
            left: `${4 + ((i * 37) % 84)}%`,
            top: `${12 + ((i * 53) % 72)}%`,
            animation: `sc-float ${2 + (i % 4)}s ${i / 7}s infinite, sc-pulse ${1.5 + (i % 3)}s infinite`
          }}
        >
          {icon}
        </span>
      ))}
    </div>
  );
}
