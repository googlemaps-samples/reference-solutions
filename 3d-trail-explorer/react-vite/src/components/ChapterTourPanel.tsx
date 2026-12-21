import { Compass, Pause, Play } from 'lucide-react';
import type { TourChapter } from '../data/trailData';

interface ChapterTourPanelProps {
  chapters: ReadonlyArray<TourChapter>;
  activeChapterId: TourChapter['id'] | null;
  isAutoPlaying: boolean;
  onSelectChapter: (chapter: TourChapter) => void;
  onToggleAutoPlay: () => void;
}

export function ChapterTourPanel({
  chapters,
  activeChapterId,
  isAutoPlaying,
  onSelectChapter,
  onToggleAutoPlay,
}: ChapterTourPanelProps) {
  return (
    <section className="panel-card" data-testid="chapter-tour-panel" aria-label="Guided Camera Tour">
      <div className="panel-header">
        <h2 className="panel-title">
          <Compass size={14} color="#38bdf8" aria-hidden="true" />
          <span>Guided 3D Camera Tour</span>
        </h2>
        <button
          type="button"
          className={`autoplay-btn${isAutoPlaying ? ' active' : ''}`}
          data-testid="tour-autoplay-toggle"
          onClick={onToggleAutoPlay}
          aria-pressed={isAutoPlaying}
        >
          {isAutoPlaying ? (
            <>
              <Pause size={12} aria-hidden="true" />
              <span>Pause Tour</span>
            </>
          ) : (
            <>
              <Play size={12} aria-hidden="true" />
              <span>Auto-Play</span>
            </>
          )}
        </button>
      </div>

      <div className="chapter-list">
        {chapters.map((chapter) => {
          const isActive = activeChapterId === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              className={`chapter-btn${isActive ? ' active' : ''}`}
              data-testid={chapter.testId}
              onClick={() => onSelectChapter(chapter)}
            >
              <span className="chapter-btn-main">
                <span className="chapter-num">{chapter.chapterNumber}</span>
                <span className="chapter-name">{chapter.title}</span>
              </span>
              <span className="chapter-meta">
                {chapter.camera.heading}° / {chapter.camera.tilt}°
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
