import { User } from 'lucide-react';

interface PlayerProfileProps {
  name?: string;
  subtitle?: string;
}

export function PlayerProfile({
  name = 'Guest Player',
  subtitle = 'Level 1 • Unranked',
}: PlayerProfileProps) {
  return (
    <div className="profile-card" aria-label="Player profile">
      <div className="profile-avatar" aria-hidden="true">
        <User size={16} />
      </div>
      <div className="profile-meta">
        <span className="profile-name">{name}</span>
        <span className="profile-sub">{subtitle}</span>
      </div>
    </div>
  );
}
