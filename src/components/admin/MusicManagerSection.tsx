import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Music,
  Pause,
  Play,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { CafeSettings, MusicTrack } from '../../types/menu';

interface MusicManagerSectionProps {
  tracks: MusicTrack[];
  settings: CafeSettings;
  onChangeTracks: (tracks: MusicTrack[]) => void;
  onChangeSettings: (settings: CafeSettings) => void;
  onUploadAudio: (file: File, title: string, artist: string) => Promise<void>;
  onReplaceAudio: (trackId: string, file: File) => Promise<void>;
  onDeleteMedia: (id: string) => Promise<void>;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MusicManagerSection({
  tracks,
  settings,
  onChangeTracks,
  onChangeSettings,
  onUploadAudio,
  onReplaceAudio,
  onDeleteMedia,
}: MusicManagerSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('Chai Sutta Bar');
  const [uploading, setUploading] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [pendingReplaceTrackId, setPendingReplaceTrackId] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  const activeTrackId =
    settings.defaultTrackId || tracks.find((t) => t.isDefault)?.id || tracks[0]?.id || '';
  const activeTrack = tracks.find((t) => t.id === activeTrackId) || null;

  const handleFileSelected = async (file: File) => {
    setUploading(true);
    const title = uploadTitle.trim() || file.name.replace(/\.[^/.]+$/, '');
    await onUploadAudio(file, title, uploadArtist.trim() || 'Chai Sutta Bar');
    setUploadTitle('');
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleReplaceSelected = async (file: File) => {
    if (!pendingReplaceTrackId) return;
    const targetId = pendingReplaceTrackId;
    if (playingTrackId === targetId) {
      audioPreviewRef.current?.pause();
      setPlayingTrackId(null);
    }
    setReplacingId(targetId);
    await onReplaceAudio(targetId, file);
    setReplacingId(null);
    setPendingReplaceTrackId(null);
    if (replaceInputRef.current) replaceInputRef.current.value = '';
  };

  const handleTogglePreview = async (track: MusicTrack) => {
    const audio = audioPreviewRef.current;
    if (!audio) return;
    if (playingTrackId === track.id) {
      audio.pause();
      setPlayingTrackId(null);
      return;
    }
    audio.src = track.url;
    try {
      await audio.play();
      setPlayingTrackId(track.id);
    } catch {
      setPlayingTrackId(null);
    }
  };

  const moveTrack = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= tracks.length) return;
    const copy = [...tracks];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    onChangeTracks(copy.map((t, i) => ({ ...t, sortOrder: i })));
  };

  const setDefaultTrack = (id: string) => {
    onChangeTracks(tracks.map((t) => ({ ...t, isDefault: t.id === id })));
    onChangeSettings({ ...settings, defaultTrackId: id });
  };

  const toggleTrackEnabled = (id: string) => {
    onChangeTracks(
      tracks.map((t) => (t.id === id ? { ...t, enabled: t.enabled === false ? true : false } : t))
    );
  };

  const updateTrackField = (id: string, field: 'title' | 'artist', value: string) => {
    onChangeTracks(tracks.map((t) => (t.id === id ? { ...t, [field]: value } : t)));
  };

  return (
    <div className="space-y-6">
      <audio
        ref={audioPreviewRef}
        onEnded={() => setPlayingTrackId(null)}
        onPause={() => setPlayingTrackId(null)}
      />

      {/* Shared hidden file picker for replacing an existing song */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.ogg,.m4a"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleReplaceSelected(file);
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-[30px] text-[#174B36] font-medium leading-tight">
            Music Manager
          </h2>
          <p className="text-[14px] text-[#58554A] mt-1">
            Change the active background song, replace audio files, or upload new MP3 tracks for the QR Menu.
          </p>
        </div>

        <label className="inline-flex items-center gap-3 px-4 py-2.5 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] cursor-pointer text-[13px] font-medium text-[#174B36] shrink-0">
          <input
            type="checkbox"
            checked={settings.musicEnabled}
            onChange={(e) =>
              onChangeSettings({ ...settings, musicEnabled: e.target.checked })
            }
          />
          <span>Background Music {settings.musicEnabled ? 'Enabled' : 'Disabled'}</span>
        </label>
      </div>

      {/* Active Background Song Quick Switcher */}
      {tracks.length > 0 && (
        <div className="bg-[#ECE0CE]/70 border border-[#D8B987]/80 rounded-[2px] p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="active-song-select"
                className="block text-[11px] uppercase tracking-[0.16em] text-[#79543C] font-medium mb-1.5"
              >
                Active Background Song (Change Anytime)
              </label>
              <select
                id="active-song-select"
                value={activeTrackId}
                onChange={(e) => setDefaultTrack(e.target.value)}
                className="w-full h-[44px] px-3.5 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px] font-medium text-[#174B36] cursor-pointer"
              >
                {tracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.title} — {track.artist}
                    {track.enabled === false ? ' (Hidden)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {activeTrack && (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTogglePreview(activeTrack)}
                  className="inline-flex items-center gap-2 h-[44px] px-4 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] hover:bg-[#113A29] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {playingTrackId === activeTrack.id ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Preview</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={replacingId === activeTrack.id}
                  onClick={() => {
                    setPendingReplaceTrackId(activeTrack.id);
                    replaceInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-2 h-[44px] px-4 border border-[#174B36] text-[#174B36] bg-[#F9F4EB] text-[13px] font-medium rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>
                    {replacingId === activeTrack.id ? 'Replacing...' : 'Change MP3 File'}
                  </span>
                </button>
              </div>
            )}
          </div>
          <p className="mt-2.5 text-[12px] text-[#58554A]">
            Remember to click <strong>Publish Changes</strong> in the top bar so customers hear the newly selected song immediately.
          </p>
        </div>
      )}

      {/* Upload New Song Box */}
      <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] p-5 sm:p-6">
        <h3 className="font-serif text-[22px] text-[#174B36] mb-4">Add New Song</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Song Title
            </label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Morning Acoustic Brew"
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Artist / Mood
            </label>
            <input
              type="text"
              value={uploadArtist}
              onChange={(e) => setUploadArtist(e.target.value)}
              placeholder="Chai Sutta Bar"
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.ogg,.m4a"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileSelected(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full h-[42px] inline-flex items-center justify-center gap-2 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] hover:bg-[#113A29] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading Audio...' : 'Upload MP3 File'}</span>
            </button>
          </div>
        </div>
        <p className="mt-2.5 text-[12px] text-[#58554A]">
          Supports MP3, WAV, OGG, and M4A up to 25 MB. Files persist on server storage (or Supabase Storage when configured).
        </p>
      </div>

      {/* Playlist */}
      <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD0BC] text-[11px] tracking-[0.16em] uppercase text-[#79543C] font-medium">
          Playlist ({tracks.length})
        </div>

        {tracks.length === 0 ? (
          <div className="p-12 text-center">
            <Music className="w-7 h-7 mx-auto text-[#79543C]/60 stroke-[1.5]" />
            <p className="mt-3 font-serif text-[22px] text-[#174B36]">No tracks uploaded yet</p>
            <p className="mt-1 text-[13px] text-[#58554A]">
              Upload an MP3 file above to enable ambient café music for your guests.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#DDD0BC]">
            {tracks.map((track, idx) => {
              const isPlaying = playingTrackId === track.id;
              const isDefault =
                track.isDefault || settings.defaultTrackId === track.id;
              const isReplacing = replacingId === track.id;
              return (
                <li
                  key={track.id}
                  className="p-4 flex flex-col xl:flex-row xl:items-center gap-4"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => void handleTogglePreview(track)}
                      aria-label={isPlaying ? `Pause ${track.title}` : `Preview ${track.title}`}
                      className="w-10 h-10 rounded-[2px] bg-[#174B36] text-[#F4EBDD] flex items-center justify-center shrink-0 hover:bg-[#113A29] cursor-pointer"
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" />
                      )}
                    </button>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-0">
                      <input
                        type="text"
                        value={track.title}
                        onChange={(e) => updateTrackField(track.id, 'title', e.target.value)}
                        aria-label="Track title"
                        className="h-[36px] px-2.5 text-[14px] font-medium bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px]"
                      />
                      <input
                        type="text"
                        value={track.artist}
                        onChange={(e) => updateTrackField(track.id, 'artist', e.target.value)}
                        aria-label="Track artist"
                        className="h-[36px] px-2.5 text-[13px] text-[#58554A] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                    {track.sizeBytes ? (
                      <span className="text-[11px] text-[#58554A] tabular-nums mr-1">
                        {formatBytes(track.sizeBytes)}
                      </span>
                    ) : null}

                    <button
                      type="button"
                      disabled={isReplacing}
                      onClick={() => {
                        setPendingReplaceTrackId(track.id);
                        replaceInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 h-[34px] text-[11px] font-medium border border-[#DDD0BC] text-[#174B36] bg-[#F4EBDD] hover:border-[#174B36] rounded-[2px] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{isReplacing ? 'Changing...' : 'Change Song'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDefaultTrack(track.id)}
                      className={`inline-flex items-center gap-1 px-2.5 h-[34px] text-[11px] font-medium border rounded-[2px] cursor-pointer whitespace-nowrap ${
                        isDefault
                          ? 'border-[#174B36] bg-[#174B36] text-[#F4EBDD]'
                          : 'border-[#DDD0BC] text-[#58554A] hover:border-[#174B36]'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${isDefault ? 'fill-[#D8B987] text-[#D8B987]' : ''}`} />
                      <span>{isDefault ? 'Active' : 'Play This'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => moveTrack(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move track up"
                      className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTrack(idx, 1)}
                      disabled={idx === tracks.length - 1}
                      aria-label="Move track down"
                      className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTrackEnabled(track.id)}
                      aria-label={track.enabled === false ? 'Enable track' : 'Disable track'}
                      className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                    >
                      {track.enabled === false ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (playingTrackId === track.id) {
                          audioPreviewRef.current?.pause();
                          setPlayingTrackId(null);
                        }
                        void onDeleteMedia(track.id);
                      }}
                      aria-label={`Delete ${track.title}`}
                      className="w-8 h-8 flex items-center justify-center text-[#79543C] hover:text-[#6E2A20] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
