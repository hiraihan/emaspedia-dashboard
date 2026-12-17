import { useState } from 'react';
import { Gem } from 'lucide-react';
import { publicAssetUrl } from '../utils/assets';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F4EBD7] via-[#F9F6F0] to-[#EAE5DC] dark:from-[#262016] dark:via-[#1B1712] dark:to-[#14120F] text-zinc-600 dark:text-[#D4AF6A] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gem className="w-7 h-7 text-[#966A1E] dark:text-[#E5C478] mb-2 stroke-[1.5]" />
        <span className="text-xs font-medium text-zinc-700 dark:text-[#E7E0D3] line-clamp-2 max-w-[180px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={publicAssetUrl(src)}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
