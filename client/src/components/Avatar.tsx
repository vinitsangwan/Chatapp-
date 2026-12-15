import { getInitials } from '../utils/chatHelpers';

interface AvatarProps {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-lg',
};

export function Avatar({
  name,
  color = '#bdbdbd',
  size = 'md',
  online = false,
}: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${SIZE_MAP[size]} rounded-full flex items-center justify-center font-medium text-white select-none`}
        style={{ backgroundColor: color || '#bdbdbd' }}
      >
        {getInitials(name)}
      </div>
      {online && (
        <span
          title="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22c55e] ring-2 ring-white dark:ring-[#202c33]"
        />
      )}
    </div>
  );
}
