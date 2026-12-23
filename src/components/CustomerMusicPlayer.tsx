import { useEffect, useRef, useState } from 'react';
import { MusicTrack } from '../types/menu';

interface CustomerMusicPlayerProps {
  tracks: MusicTrack[];
  enabled: boolean;
  defaultTrackId: string | null;
  hasBottomTrayBar?: boolean;
}

export function CustomerMusicPlayer({
  tracks,
  enabled,
  defaultTrackId,
}: CustomerMusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const unlockedRef = useRef(false);

  useEffect(() => {
    if (!tracks.length) return;
    const defaultIdx = defaultTrackId
      ? tracks.findIndex((t) => t.id === defaultTrackId)
      : tracks.findIndex((t) => t.isDefault);
    if (defaultIdx >= 0) {
      setCurrentIndex(defaultIdx);
    } else {
      setCurrentIndex((prev) => (prev < tracks.length ? prev : 0));
    }
  }, [tracks, defaultTrackId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!enabled || tracks.length === 0) {
      audio.pause();
      return;
    }

    audio.volume = 0.45;

    const tryPlay = () => {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            unlockedRef.current = true;
            cleanupListeners();
          })
          .catch(() => {
            // Browser blocked autoplay until first user interaction; keep listeners active
          });
      }
    };

    const handleFirstInteraction = () => {
      if (!unlockedRef.current) {
        tryPlay();
      }
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };

    // Attempt immediate autoplay first
    tryPlay();

    // Unlock smoothly on the guest's very first tap (e.g. clicking "Open Menu")
    window.addEventListener('pointerdown', handleFirstInteraction, { passive: true });
    window.addEventListener('touchstart', handleFirstInteraction, { passive: true });
    window.addEventListener('click', handleFirstInteraction, { passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { passive: true });

    return () => {
      cleanupListeners();
    };
  }, [enabled, tracks.length, currentIndex]);

  if (!enabled || tracks.length === 0) return null;

  const currentTrack = tracks[currentIndex] || tracks[0];

  return (
    <audio
      ref={audioRef}
      src={currentTrack.url}
      autoPlay
      preload="auto"
      loop={tracks.length === 1}
      className="hidden"
      aria-hidden="true"
      onEnded={() => {
        if (tracks.length > 1) {
          setCurrentIndex((prev) => (prev + 1) % tracks.length);
        }
      }}
    />
  );
}
