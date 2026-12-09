import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  Info,
  MessageCircle,
  Pause,
  Play,
  Share2,
} from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { Button } from '../components/ui/Button';
import { MediaFrame } from '../components/ui/MediaFrame';

export function ShortsPage() {
  const { shorts, toggleShortLike, toggleShortBookmark, addShortComment, showToast } = useZynora();
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingMotion, setPlayingMotion] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');

  const currentShort = shorts[activeIndex] ?? shorts[0];

  const goNext = () => {
    setActiveIndex((idx) => (idx + 1) % shorts.length);
  };

  const goPrev = () => {
    setActiveIndex((idx) => (idx - 1 + shorts.length) % shorts.length);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shorts.length]);

  const handleAddComment = (event: React.FormEvent) => {
    event.preventDefault();
    if (!commentText.trim()) return;
    addShortComment(currentShort.id, commentText);
    setCommentText('');
  };

  return (
    <div className="space-y-5">
      {/* Honest Demonstration Content Notice */}
      <div className="rounded-2xl zynora-surface px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-[#C4CDE6]">
          <Info className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-white">Demonstration Content:</strong> These
            vertical reels showcase the Shorts player layout until real video streaming is connected.
          </span>
        </div>
        <span className="text-xs text-[#8D98B7] tabular-nums">
          Reel {activeIndex + 1} of {shorts.length}
        </span>
      </div>

      {/* Vertical Player & Side Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start justify-items-center">
        <div className="lg:col-span-7 xl:col-span-6 w-full flex items-center justify-center gap-4">
          {/* 9:16 Vertical Video Frame */}
          <div className="relative w-full max-w-[390px] aspect-[9/16] rounded-3xl overflow-hidden border border-white/[0.12] bg-[#0A0D1C] shadow-[0_28px_80px_rgba(0,0,0,0.65)]">
            <MediaFrame
              src={currentShort.mediaUrl}
              alt={currentShort.title}
              title={currentShort.title}
              className="w-full h-full"
              imgClassName={playingMotion ? 'scale-[1.06] transition-transform duration-[4000ms]' : 'scale-100'}
            />

            {/* Measured contrast scrim for crisp readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#05060D]/92 via-[#05060D]/25 to-[#05060D]/45 pointer-events-none" />

            {/* Top Frame Bar */}
            <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#E5EAFA] bg-[#06070D]/75 px-3 py-1 rounded-lg border border-white/[0.1]">
                {currentShort.isUserCreated ? 'Your Short' : 'Demo Reel'} · {currentShort.duration}
              </span>
              <button
                type="button"
                onClick={() => setPlayingMotion((p) => !p)}
                aria-label={playingMotion ? 'Pause demo motion' : 'Play demo motion'}
                className="min-w-[38px] min-h-[38px] rounded-full bg-[#06070D]/75 border border-white/[0.14] text-white inline-flex items-center justify-center hover:bg-[#06070D] transition-colors cursor-pointer"
              >
                {playingMotion ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            </div>

            {/* Bottom Creator Caption */}
            <div className="absolute bottom-5 inset-x-5 space-y-2">
              <p className="text-xs text-[#22D3EE]">
                {currentShort.category} · with {currentShort.petName}
              </p>
              <h2 className="font-display text-xl font-semibold text-white">
                {currentShort.title}
              </h2>
              <p className="text-xs leading-relaxed text-[#D2DAF0]">{currentShort.description}</p>
              <p className="text-xs text-[#9AA5C4]">
                {currentShort.creatorName} · @{currentShort.creatorHandle}
              </p>
            </div>
          </div>

          {/* Vertical Interaction Rail */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous short"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white hover:bg-white/[0.1] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronUp className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => toggleShortLike(currentShort.id)}
              aria-pressed={currentShort.likedByMe}
              className={`min-w-[52px] py-2.5 px-2 rounded-xl border flex flex-col items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                currentShort.likedByMe
                  ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                  : 'bg-white/[0.04] border-white/[0.1] text-[#C5CEE8] hover:text-white'
              }`}
            >
              <Heart
                className={`w-5 h-5 ${currentShort.likedByMe ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span className="tabular-nums">{currentShort.likes}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              aria-expanded={commentsOpen}
              className={`min-w-[52px] py-2.5 px-2 rounded-xl border flex flex-col items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                commentsOpen
                  ? 'bg-white/[0.12] border-[#22D3EE] text-[#22D3EE]'
                  : 'bg-white/[0.04] border-white/[0.1] text-[#C5CEE8] hover:text-white'
              }`}
            >
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <span className="tabular-nums">{currentShort.comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleShortBookmark(currentShort.id)}
              aria-pressed={currentShort.bookmarked}
              aria-label={currentShort.bookmarked ? 'Remove saved short' : 'Save short'}
              className={`min-w-[52px] py-2.5 px-2 rounded-xl border flex flex-col items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                currentShort.bookmarked
                  ? 'bg-[#22D3EE]/15 border-[#22D3EE] text-[#22D3EE]'
                  : 'bg-white/[0.04] border-white/[0.1] text-[#C5CEE8] hover:text-white'
              }`}
            >
              <Bookmark
                className={`w-5 h-5 ${currentShort.bookmarked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={() => showToast(`Copied demo link for "${currentShort.title}".`)}
              aria-label="Share short"
              className="min-w-[52px] py-2.5 px-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-[#C5CEE8] hover:text-white flex flex-col items-center gap-1 text-xs font-medium transition-colors cursor-pointer"
            >
              <Share2 className="w-5 h-5" aria-hidden="true" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next short"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white hover:bg-white/[0.1] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Right Column: Queue & Comments Panel */}
        <aside className="lg:col-span-5 xl:col-span-6 w-full space-y-5">
          <div className="rounded-2xl zynora-surface p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              Comments ({currentShort.comments.length})
            </h3>
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {currentShort.comments.length === 0 ? (
                <p className="text-xs text-[#8D98B7]">
                  No comments on this demonstration reel yet. Add one below.
                </p>
              ) : (
                currentShort.comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{comment.authorName}</span>
                      <span className="text-[#7E89A9]">{comment.timestamp}</span>
                    </div>
                    <p className="mt-1 text-[#C5CEE8]">{comment.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Comment on this reel..."
                aria-label="Add comment to short"
                className="flex-1 min-h-[42px] rounded-xl bg-[#090C18] border border-white/[0.1] px-3.5 text-xs text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
              />
              <Button type="submit" size="sm">
                Post
              </Button>
            </form>
          </div>

          <div className="rounded-2xl zynora-surface p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-white">Up Next in Demo Reel</h3>
            <div className="space-y-2">
              {shorts.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={`w-full text-left rounded-xl px-3.5 py-3 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    index === activeIndex
                      ? 'bg-[#7C5CFF]/18 border-[#7C5CFF]/55 text-white'
                      : 'bg-white/[0.025] border-white/[0.07] text-[#A4AEC9] hover:text-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <p className="text-xs text-[#8893B3] truncate">
                      @{item.creatorHandle} · {item.category}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#7E89A9] shrink-0">
                    {item.duration}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
