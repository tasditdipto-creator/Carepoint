import React, { useState } from 'react';
import { HeartHandshake } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle = 'ShebaCare BD',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EBF2FF] via-slate-50 to-[#DCE9FC] text-[#1E50C8] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <HeartHandshake className="w-8 h-8 mb-2 text-[#1E50C8]" strokeWidth={1.75} />
        <span className="text-sm font-medium text-[#0B1F52] text-center">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
