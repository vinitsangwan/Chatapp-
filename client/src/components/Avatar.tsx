import { Users } from 'lucide-react';
import { getInitials } from '../utils/chatHelpers';

interface AvatarProps {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  isGroup?: boolean;
  online?: boolean;
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-lg',
};

export function Avatar({
  name,
  color = '#00a884',
  size = 'md',
  isGroup = false,
  online = false,
}: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${SIZE_MAP[size]} rounded-full flex items-center justify-center font-semibold text-white select-none shadow-sm`}
        style={{ backgroundColor: color }}
      >
        {isGroup ? <Users className="w-5 h-5" /> : getInitials(name)}
      </div>
      {online && !isGroup && (
        <span
          title="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#00a884] ring-2 ring-white dark:ring-[#111b21]"
        />
      )}
    </div>
  );
}
