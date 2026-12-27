import { useEffect, useState } from 'react';
import { Maximize2, Play, X } from 'lucide-react';
import type { StudentDashboardData } from '../shared/types';

interface VideoSessionsProps {
  videos: StudentDashboardData['videos'];
  defaultYear?: string;
}

function toEmbedUrl(url: string) {
  try {
    const parsed = new URL(url);
    let videoId = '';

    if (parsed.hostname === 'youtu.be') {
      videoId = parsed.pathname.slice(1);
    } else if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        return url;
      }
      videoId = parsed.searchParams.get('v') ?? '';
    }

    return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
  } catch {
    return url;
  }
}

export function VideoSessions({ videos, defaultYear = 'UG First Year' }: VideoSessionsProps) {
  const [activeVideo, setActiveVideo] = useState<StudentDashboardData['videos'][number] | null>(null);
  const [selectedYear, setSelectedYear] = useState(defaultYear);
  const yearOptions = ['UG First Year', 'UG Second Year', 'UG Third Year', 'Common'];
  const filteredVideos = videos.filter((video) => video.targetAudience === selectedYear);

  useEffect(() => {
    if (!activeVideo) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveVideo(null);
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [activeVideo]);

  return (
    <main className="min-h-[calc(100vh-64px)] w-full px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-black text-white">Video Session</h1>
        <p className="mt-1 text-sm text-slate-400">Watch learning videos assigned to your student year.</p>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Select student year">
          {yearOptions.map((year) => (
            <button
              key={year}
              type="button"
              onClick={() => setSelectedYear(year)}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                selectedYear === year
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-[#101522] text-slate-300 hover:border-violet-400/50'
              }`}
            >
              {year}
            </button>
          ))}
        </div>
      </div>

      {filteredVideos.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#101522] p-8 text-center text-sm text-slate-400">
          No published video sessions are available for {selectedYear}.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredVideos.map((video) => (
            <article key={video.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101522]">
              <div className="relative">
                <iframe
                  className="aspect-video w-full"
                  src={toEmbedUrl(video.videoUrl)}
                  title={video.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
                <button
                  type="button"
                  onClick={() => setActiveVideo(video)}
                  className="absolute bottom-3 right-3 flex items-center gap-2 rounded-lg bg-black/75 px-3 py-2 text-xs font-bold text-white backdrop-blur"
                >
                  <Maximize2 className="h-4 w-4" />
                  Full Screen
                </button>
              </div>
              <div className="p-4">
                <div className="mb-2 flex items-center gap-2 text-violet-400">
                  <Play className="h-4 w-4" fill="currentColor" />
                  <span className="text-xs font-bold">{video.durationLabel}</span>
                </div>
                <h2 className="font-semibold text-white">{video.title}</h2>
                <p className="mt-1 text-xs text-slate-400">{video.description || video.topicTag}</p>
                <p className="mt-3 text-[11px] text-slate-500">
                  {video.academicYearName} · {video.unitName} · {video.targetAudience}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {activeVideo && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black">
          <button
            type="button"
            onClick={() => setActiveVideo(null)}
            className="fixed right-4 top-4 z-[110] grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-black/80 text-white shadow-lg backdrop-blur hover:bg-black"
            aria-label="Close video and return to Video Session"
            title="Close video"
          >
            <X className="h-6 w-6" />
          </button>
          <iframe
            className="h-screen w-screen"
            src={`${toEmbedUrl(activeVideo.videoUrl)}${toEmbedUrl(activeVideo.videoUrl).includes('?') ? '&' : '?'}autoplay=1`}
            title={activeVideo.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      )}
    </main>
  );
}
