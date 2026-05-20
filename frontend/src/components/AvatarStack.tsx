import React from 'react';

interface Member {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

interface AvatarStackProps {
  members: Member[];
  max?: number;
  size?: 'sm' | 'md';
}

export const AvatarStack: React.FC<AvatarStackProps> = ({ members, max = 3, size = 'sm' }) => {
  const visible = members.slice(0, max);
  const extra = members.length - max;
  
  const sizeClasses = size === 'sm' ? 'w-5 h-5 text-[8px]' : 'w-8 h-8 text-xs';

  return (
    <div className="flex -space-x-1.5 overflow-hidden select-none">
      {visible.map((m) => (
        <img
          key={m.id}
          className={`${sizeClasses} border border-bg object-cover inline-block`}
          src={m.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(m.name)}&background=7C6FFF&color=fff`}
          alt={m.name}
          title={m.name}
        />
      ))}
      {extra > 0 && (
        <div className={`${sizeClasses} bg-card border border-bg flex items-center justify-center font-mono font-bold text-muted`}>
          +{extra}
        </div>
      )}
    </div>
  );
};
export default AvatarStack;
