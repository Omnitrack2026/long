import React, { useState } from 'react';

interface AvatarProps {
  src?: string;
  alt: string;
  initials: string;
  size?: 'sm' | 'md' | 'lg';
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt,
  initials,
  size = 'md',
}) => {
  const [hasError, setHasError] = useState(false);

  const sizeClasses = {
    sm: 'w-7 h-7 text-[11px]',
    md: 'w-8 h-8 text-xs',
    lg: 'w-10 h-10 text-sm',
  }[size];

  if (!src || hasError) {
    return (
      <div
        className={`${sizeClasses} shrink-0 rounded-md bg-slate-800 text-slate-100 font-semibold flex items-center justify-center border border-slate-300 select-none`}
        title={alt}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClasses} shrink-0 rounded-md object-cover border border-slate-200 bg-slate-100`}
    />
  );
};
