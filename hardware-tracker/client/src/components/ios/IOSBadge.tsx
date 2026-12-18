import React from 'react';

interface IOSBadgeProps {
  label: string;
  color?: string;
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const IOSBadge: React.FC<IOSBadgeProps> = ({
  label,
  color = '#007AFF',
  size = 'sm',
  dot = false,
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ${
        size === 'sm' ? 'px-2.5 py-0.5 text-[12px]' : 'px-3 py-1 text-[13px]'
      }`}
      style={{
        backgroundColor: `${color}1A`,
        color,
      }}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      {label}
    </span>
  );
};
