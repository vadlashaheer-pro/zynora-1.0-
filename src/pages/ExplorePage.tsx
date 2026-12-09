import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Heart, Search, UserCheck, UserPlus } from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { Button } from '../components/ui/Button';
import { MediaFrame } from '../components/ui/MediaFrame';
import { Modal } from '../components/ui/Modal';
import type { CreatorProfile, FeedPost } from '../types/zynora';

const EXPLORE_CATEGORIES = [
  'All',
  '3D Worlds',
  'Visual Art',
  'Interactive Games',
  'Story Craft',
] as const;

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { posts, creators, toggleCreatorFollow, togglePostLike, togglePostBookmark } = useZynora();

  const initialQuery = searchParams.get('q') || '';
  const initialCat = searchParams.get('category') || 'All';
  const validCat = EXPLORE_CATEGORIES.includes(
    initialCat as (typeof EXPLORE_CATEGORIES)[number]
  )
    ? (initialCat as (typeof EXPLORE_CATEGORIES)[number])
    : 'All';

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<(typeof EXPLORE_CATEGORIES)[number]>(validCat);
  const [selectedPost, setSelectedPost] = useState<FeedPost | null>(null);
  const [selectedCreator, setSelectedCreator] = useState<CreatorProfile | null>(null);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const cParam = searchParams.get('category');
    if (qParam !== null) setQuery(qParam);
    if (
      cParam &&
      EXPLORE_CATEGORIES.includes(cParam as (typeof EXPLORE_CATEGORIES)[number])
    ) {
      setCategory(cParam as (typeof EXPLORE_CATEGORIES)[number]);
    }
  }, [searchParams]);

  const normalized = query.trim().toLowerCase();

  const filteredPosts = posts.filter((post) => {
    const matchesCategory = category === 'All' || post.category === category;
    const matchesQuery =
      !normalized ||
      post.title.toLowerCase().includes(normalized) ||
      post.caption.toLowerCase().includes(normalized) ||
      post.authorName.toLowerCase().includes(normalized) ||
      post.petName.toLowerCase().includes(normalized);
    return matchesCategory && matchesQuery;
  });

  const filteredCreators = creators.filter((creator) => {
    if (!normalized) return true;
    return (
      creator.name.toLowerCase().includes(normalized) ||
      creator.handle.toLowerCase().includes(normalized) ||
      creator.specialty.toLowerCase().includes(normalized) ||
      creator.petName.toLowerCase().includes(normalized)
    );
  });

  return (
    <div className="space-y-8">
      {/* Search & Category Header */}
      <section className="rounded-2xl zynora-surface p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Discover worlds, creators, and companions
            </h2>
            <p className="mt-1 text-sm text-[#95A0BF]">
              Search across curated 3D environments, playable concepts, and featured creators.
            </p>
          </div>
          <div className="relative w-full lg:w-96">
            <Search
              className="w-4 h-4 text-[#7D88A8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                const next = new URLSearchParams(searchParams);
                if (e.target.value.trim()) next.set('q', e.target.value);
                else next.delete('q');
                setSearchParams(next, { replace: true });
              }}
              placeholder="Search worlds, studios, or @creators..."
              aria-label="Search Zynora creations and creators"
              className="w-full min-h-[44px] rounded-xl bg-[#090C18] border border-white/[0.11] pl-10 pr-4 text-sm text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {EXPLORE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#7C5CFF] text-white'
                  : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Creator Discovery Section */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-white">Creator Discovery</h3>
            <p className="text-xs text-[#8D98B7]">
              Featured builders and their AI companions shaping Zynora
            </p>
          </div>
          <span className="text-xs text-[#7E89A9] tabular-nums">
            {filteredCreators.length} creators
          </span>
        </div>

        {filteredCreators.length === 0 ? (
          <p className="rounded-2xl zynora-surface p-6 text-sm text-[#95A0BF]">
            No creators matched "{query}".
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {filteredCreators.map((creator) => (
              <article
                key={creator.id}
                className="rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCreator(creator)}
                  className="text-left block w-full cursor-pointer"
                >
                  <MediaFrame
                    src={creator.featuredMedia}
                    alt={`${creator.name} featured creation`}
                    className="aspect-[16/9]"
                  />
                  <div className="p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${creator.accent} flex items-center justify-center text-xs font-semibold text-white shrink-0`}
                      >
                        {creator.initials}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-white truncate">
                          {creator.name}
                        </h4>
                        <p className="text-xs text-[#8D98B7] truncate">
                          @{creator.handle} · {creator.petName}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#A9B4D0]">{creator.specialty}</p>
                    <p className="text-xs text-[#7E89A9] tabular-nums">
                      {creator.followers} followers · {creator.creationsCount} creations
                    </p>
                  </div>
                </button>

                <div className="px-4 pb-4">
                  <Button
                    variant={creator.following ? 'secondary' : 'primary'}
                    size="sm"
                    fullWidth
                    onClick={() => toggleCreatorFollow(creator.id)}
                  >
                    {creator.following ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Follow</span>
                      </>
                    )}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Curated Universe Gallery */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-white">Curated Creations</h3>
            <p className="text-xs text-[#8D98B7]">
              Select any creation to inspect details or bookmark it to your profile
            </p>
          </div>
          <span className="text-xs text-[#7E89A9] tabular-nums">
            {filteredPosts.length} items
          </span>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl zynora-surface p-10 text-center space-y-3">
            <p className="font-display text-base font-semibold text-white">No matching creations</p>
            <p className="text-xs text-[#95A0BF]">
              Try clearing your search or choosing another category.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setCategory('All');
                setSearchParams({}, { replace: true });
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredPosts.map((post) => (
              <article
                key={post.id}
                className="group rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPost(post)}
                  className="text-left block w-full cursor-pointer"
                >
                  <MediaFrame
                    src={post.mediaUrl}
                    alt={post.title}
                    title={post.title}
                    variant={post.visualVariant}
                    className="aspect-[4/3]"
                    imgClassName="group-hover:scale-[1.03]"
                  />
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-[#22D3EE]">
                      {post.category} · with {post.petName}
                    </p>
                    <h4 className="font-display text-base font-semibold text-white">
                      {post.title}
                    </h4>
                    <p className="text-xs text-[#95A0BF] line-clamp-2">{post.caption}</p>
                  </div>
                </button>
                <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#8D98B7]">
                  <span>@{post.authorHandle}</span>
                  <button
                    type="button"
                    onClick={() => togglePostLike(post.id)}
                    className={`inline-flex items-center gap-1 font-medium cursor-pointer ${
                      post.likedByMe ? 'text-[#C4B5FD]' : 'hover:text-white'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">{post.likes}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Post Detail Modal */}
      <Modal
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        title={selectedPost?.title ?? ''}
        description={
          selectedPost
            ? `Created by ${selectedPost.authorName} (@${selectedPost.authorHandle}) with ${selectedPost.petName}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedPost && (
          <div className="space-y-4">
            <MediaFrame
              src={selectedPost.mediaUrl}
              alt={selectedPost.title}
              title={selectedPost.title}
              variant={selectedPost.visualVariant}
              className="aspect-[16/10] rounded-xl border border-white/[0.08]"
            />
            <p className="text-sm leading-relaxed text-[#C5CEE8]">{selectedPost.caption}</p>
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
              <span className="text-xs text-[#8D98B7]">
                {selectedPost.category} · {selectedPost.createdAt}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => togglePostBookmark(selectedPost.id)}
                >
                  {selectedPost.bookmarked ? 'Saved' : 'Save Creation'}
                </Button>
                <Button size="sm" onClick={() => setSelectedPost(null)}>
                  Done
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Creator Detail Modal */}
      <Modal
        open={Boolean(selectedCreator)}
        onClose={() => setSelectedCreator(null)}
        title={selectedCreator?.name ?? ''}
        description={
          selectedCreator
            ? `@${selectedCreator.handle} · Companion: ${selectedCreator.petName}`
            : undefined
        }
      >
        {selectedCreator && (
          <div className="space-y-4">
            <MediaFrame
              src={selectedCreator.featuredMedia}
              alt={selectedCreator.name}
              className="aspect-[16/9] rounded-xl border border-white/[0.08]"
            />
            <div className="space-y-1">
              <p className="text-xs text-[#22D3EE]">{selectedCreator.specialty}</p>
              <p className="text-xs text-[#9AA5C4]">
                {selectedCreator.followers} followers · {selectedCreator.creationsCount} creations
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant={selectedCreator.following ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => {
                  toggleCreatorFollow(selectedCreator.id);
                  setSelectedCreator((prev) =>
                    prev ? { ...prev, following: !prev.following } : null
                  );
                }}
              >
                {selectedCreator.following ? 'Following' : 'Follow Creator'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setSelectedCreator(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
