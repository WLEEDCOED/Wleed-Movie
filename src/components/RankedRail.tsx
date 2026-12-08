'use client';

import { useRef } from 'react';
import type { TMDBTrending } from '@/lib/tmdb';
import MediaCard from './MediaCard';

export default function RankedRail({ items }: { items: TMDBTrending[] }) {
  const rail = useRef<HTMLOListElement>(null);
  if (!items.length) return null;

  const move = (direction: number) => {
    const track = rail.current;
    if (!track) return;
    track.scrollBy({
      left: direction * track.clientWidth * 0.8,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  return (
    <section className="content-rail ranked-rail" aria-labelledby="daily-trending-heading">
      <div className="rail-heading">
        <div className="ranked-heading-copy">
          <h2 id="daily-trending-heading">Top 10 Today</h2>
          <span>Trending on TMDB</span>
        </div>
        <div className="rail-controls">
          <button type="button" onClick={() => move(-1)} aria-label="Scroll Top 10 Today left">‹</button>
          <button type="button" onClick={() => move(1)} aria-label="Scroll Top 10 Today right">›</button>
        </div>
      </div>
      <ol className="rail-track ranked-track" ref={rail}>
        {items.slice(0, 10).map((item, index) => (
          <li className={`ranked-item${index === 9 ? ' rank-double' : ''}`} key={`${item.media_type}-${item.id}`}>
            <span className="ranked-number" aria-hidden="true">{index + 1}</span>
            <MediaCard item={item} inRail index={index} />
          </li>
        ))}
      </ol>
    </section>
  );
}
