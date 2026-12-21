import React from 'react';
import { MapMode } from '@vis.gl/react-google-maps/3d';
import { Orbit, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { TRAIL_CHAPTERS } from '../data/tahoeTrail';
import type { ChapterId, TrailChapter } from '../types/trail';

interface ChapterTourPanelProps {
  activeChapterId: ChapterId | null;
  isAutoPlaying: boolean;
  mapMode: MapMode;
  onSelectChapter: (chapter: TrailChapter) => void;
  onToggleAutoPlay: () => void;
  onOrbitActiveView: () => void;
  onResetOverview: () => void;
  onChangeMapMode: (mode: MapMode) => void;
}

export const ChapterTourPanel: React.FC<ChapterTourPanelProps> = ({
  activeChapterId,
  isAutoPlaying,
  mapMode,
  onSelectChapter,
  onToggleAutoPlay,
  onOrbitActiveView,
  onResetOverview,
  onChangeMapMode
}) => {
  return (
    <section
      className="sidebar-section"
      data-testid="chapter-tour-panel"
      aria-label="Guided 3D Camera Tour"
    >
      <div className="section-header-row">
        <div>
          <h2 className="section-title">Guided Camera Tour</h2>
          <p className="section-subtitle">
            Smooth 3D fly-to presets across Emerald Bay
          </p>
        </div>
        <button
          type="button"
          data-testid="tour-autoplay-toggle"
          className={`autoplay-btn ${isAutoPlaying ? 'is-playing' : ''}`}
          onClick={onToggleAutoPlay}
          aria-pressed={isAutoPlaying}
        >
          {isAutoPlaying ? <Pause size={13} /> : <Play size={13} />}
          <span>{isAutoPlaying ? 'Pause Tour' : 'Auto-Play'}</span>
        </button>
      </div>

      <div className="chapter-list">
        {TRAIL_CHAPTERS.map((chapter) => {
          const isActive = activeChapterId === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              data-testid={chapter.buttonTestId}
              className={`chapter-btn ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelectChapter(chapter)}
              aria-current={isActive ? 'step' : undefined}
            >
              <span
                className="chapter-step-dot"
                style={{ backgroundColor: chapter.pinColor }}
              >
                {chapter.stepNumber}
              </span>
              <span className="chapter-btn-content">
                <span className="chapter-btn-title">{chapter.label}</span>
                <span className="chapter-btn-meta">
                  Tilt {chapter.camera.tilt}° · Hdg {chapter.camera.heading}° ·{' '}
                  {(chapter.camera.range / 1000).toFixed(1)}km
                </span>
              </span>
              <span className="chapter-btn-badge">{chapter.badge}</span>
            </button>
          );
        })}
      </div>

      <div className="tour-utility-row">
        <button
          type="button"
          className="utility-pill-btn"
          onClick={onOrbitActiveView}
          title="Orbit 3D camera around current viewpoint"
        >
          <Orbit size={13} />
          <span>Orbit View</span>
        </button>
        <button
          type="button"
          className="utility-pill-btn"
          onClick={onResetOverview}
          title="Reset camera to Emerald Bay Overview"
        >
          <RotateCcw size={13} />
          <span>Reset</span>
        </button>
        <button
          type="button"
          className={`utility-pill-btn ${mapMode === MapMode.SATELLITE ? 'is-active' : ''}`}
          onClick={() =>
            onChangeMapMode(
              mapMode === MapMode.HYBRID ? MapMode.SATELLITE : MapMode.HYBRID
            )
          }
          title="Toggle labels on Photorealistic 3D imagery"
        >
          <Sparkles size={13} />
          <span>{mapMode === MapMode.HYBRID ? 'Hybrid 3D' : 'Satellite 3D'}</span>
        </button>
      </div>
    </section>
  );
};
