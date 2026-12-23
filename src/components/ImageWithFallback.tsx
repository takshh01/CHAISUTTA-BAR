import { useState } from 'react';
import { Coffee } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  containerClassName = '',
  fallbackLabel,
  loading = 'lazy',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-[#ECE0CE] text-[#174B36] overflow-hidden ${containerClassName}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="absolute inset-0 opacity-35"
          style={{
            background:
              'radial-gradient(circle at 30% 25%, #D8B987 0%, transparent 55%), radial-gradient(circle at 80% 80%, #A5AD7B 0%, transparent 60%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center">
          <Coffee className="w-8 h-8 stroke-[1.25] text-[#174B36]/80" aria-hidden="true" />
          <span className="font-serif text-lg tracking-wide text-[#174B36]">
            {fallbackLabel || alt}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#ECE0CE] ${containerClassName}`}>
      <img
        src={src}
        alt={alt}
        loading={loading}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-700 ease-out ${className}`}
      />
    </div>
  );
}
