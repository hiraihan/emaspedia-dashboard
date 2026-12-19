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
        className={`flex flex-col items-center justify-center text-accent p-4 text-center ${className}`}
        style={{
          backgroundImage:
            'linear-gradient(to bottom right, var(--theme-fallback-from), var(--theme-fallback-via), var(--theme-fallback-to))',
        }}
        role="img"
        aria-label={alt}
      >
        <Gem className="w-7 h-7 text-accent mb-2 stroke-[1.5]" />
        <span className="text-xs font-medium text-fg-secondary line-clamp-2 max-w-[180px]">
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
