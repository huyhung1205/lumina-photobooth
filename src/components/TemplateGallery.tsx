import React, { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import generatedFramesData from '../data/generatedFrames.json';
import { GeneratedFrameEntry } from '../types/photobooth';
import { resolveAssetUrl } from '../utils/exportPhotobooth';

const ALL_FRAMES = generatedFramesData as GeneratedFrameEntry[];

interface TemplateGalleryProps {
  selectedId: string | null;
  onSelect: (frame: GeneratedFrameEntry) => void;
}

const LAYOUT_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: '1x4', label: '1×4' },
  { id: '2x2', label: '2×2' },
  { id: '2x3', label: '2×3' },
  { id: 'other', label: 'Khác' },
] as const;

const CATEGORY_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'source_original', label: 'Có sẵn (223)' },
  { id: 'source_generated', label: 'Mới tạo (32)' },
  { id: 'film', label: 'Film' },
  { id: 'cute', label: 'Cute' },
  { id: 'y2k', label: 'Y2K' },
  { id: 'minimal', label: 'Tối giản' },
  { id: 'festive', label: 'Lễ hội' },
] as const;

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  selectedId,
  onSelect,
}) => {
  const [layoutFilter, setLayoutFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(36);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_FRAMES.filter((f) => {
      if (layoutFilter === 'other') {
        if (f.layout === '1x4' || f.layout === '2x2' || f.layout === '2x3') {
          return false;
        }
      } else if (layoutFilter !== 'all' && f.layout !== layoutFilter) {
        return false;
      }

      if (categoryFilter === 'source_original' && f.source !== 'original') {
        return false;
      } else if (
        categoryFilter === 'source_generated' &&
        f.source !== 'generated'
      ) {
        return false;
      } else if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'source_original' &&
        categoryFilter !== 'source_generated' &&
        f.category !== categoryFilter
      ) {
        return false;
      }

      if (q && !f.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [layoutFilter, categoryFilter, query]);

  const displayed = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  return (
    <div className="space-y-2.5">
      {/* Search input */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleCount(36);
          }}
          placeholder={`Tìm trong ${ALL_FRAMES.length} mẫu khung...`}
          className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-rose-500"
        />
      </div>

      {/* Layout Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {LAYOUT_FILTERS.map((lf) => (
          <button
            key={lf.id}
            type="button"
            onClick={() => {
              setLayoutFilter(lf.id);
              setVisibleCount(36);
            }}
            className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
              layoutFilter === lf.id
                ? 'bg-rose-500 text-white'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            {lf.label}
          </button>
        ))}
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
        {CATEGORY_FILTERS.map((cf) => (
          <button
            key={cf.id}
            type="button"
            onClick={() => {
              setCategoryFilter(cf.id);
              setVisibleCount(36);
            }}
            className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
              categoryFilter === cf.id
                ? 'bg-white text-zinc-950'
                : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {cf.label}
          </button>
        ))}
      </div>

      <div className="text-[11px] text-zinc-400 flex items-center justify-between">
        <span>Tìm thấy {filtered.length} mẫu</span>
        <span>Hiển thị {displayed.length}</span>
      </div>

      {/* Lazy-Loaded Frame Grid */}
      <div className="grid grid-cols-3 gap-2">
        {displayed.map((frame) => {
          const selected = frame.id === selectedId;
          return (
            <button
              key={frame.id}
              type="button"
              onClick={() => onSelect(frame)}
              className={`group relative flex flex-col items-center p-1.5 rounded-xl border transition text-left ${
                selected
                  ? 'border-rose-500 bg-rose-500/15 ring-1 ring-rose-500'
                  : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
              }`}
            >
              <div
                style={{
                  aspectRatio: `${frame.width} / ${frame.height}`,
                }}
                className="w-full max-h-28 flex items-center justify-center bg-zinc-900 rounded-lg overflow-hidden mb-1"
              >
                <img
                  src={resolveAssetUrl(frame.imageUrl)}
                  alt={frame.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                />
              </div>

              {frame.source === 'generated' && (
                <span className="absolute top-2 right-2 px-1 py-0.5 rounded bg-rose-500/90 text-[9px] font-bold text-white flex items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" />
                  Mới
                </span>
              )}

              <span className="text-[10px] font-medium text-zinc-200 truncate w-full text-center">
                {frame.name}
              </span>
              <span className="text-[9px] text-zinc-500">
                {frame.layout} • {frame.slots.length} ô
              </span>
            </button>
          );
        })}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setVisibleCount((c) => c + 48)}
          className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 transition"
        >
          Xem thêm ({filtered.length - displayed.length} mẫu nữa)
        </button>
      )}
    </div>
  );
};
