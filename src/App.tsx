import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ArrowUp, MessageSquare, Search } from 'lucide-react';
import { auth, googleProvider, testConnection } from './firebase';
import {
  EXAMPLE_SUBMISSIONS,
  HERO_GIF_URL,
  HERO_IMAGE_URL,
  SHOP_CATALOG,
} from './data/shopCatalog';
import {
  createSubmission,
  deleteSubmission,
  ensureUserProfile,
  loadUserVotedSubmissionIds,
  publishStarterExamples,
  subscribePublicProducts,
  subscribePublicSubmissions,
  toggleSubmissionVote,
  updateSubmissionStatus,
} from './services/firestoreService';
import {
  BagItem,
  CATEGORY_LABELS,
  CATEGORY_PLURAL_LABELS,
  formatPeso,
  isAdminEmail,
  PLATING_LABELS,
  ProductCategory,
  ShopItem,
  STATUS_LABELS,
  Submission,
  SubmissionInput,
  SubmissionStatus,
  SubmissionType,
} from './types';
import { useElementParallax, useParallaxScroll } from './hooks/useParallax';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogoPreloader } from './components/LogoPreloader';
import { VontibeyLogo } from './components/VontibeyLogo';
import { ParallaxReveal } from './components/ParallaxReveal';
import { AppView, Header } from './components/Header';
import { DeveloperPage } from './components/DeveloperPage';
import { PinPreviewArt } from './components/PinPreviewArt';
import { SubmitDesignModal } from './components/SubmitDesignModal';
import { SubmissionDetailDrawer } from './components/SubmissionDetailDrawer';
import { BagDrawer } from './components/BagDrawer';

const BAG_STORAGE_KEY = 'vontibey_bag_v2_php';

function readStoredBag(): BagItem[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function VontibeyApp() {
  const [activeView, setActiveView] = useState<AppView>('store');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());

  const [liveProducts, setLiveProducts] = useState<ShopItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | SubmissionType>('all');
  const [sortBy, setSortBy] = useState<'votes' | 'newest'>('votes');
  const [searchQuery, setSearchQuery] = useState('');

  const [submitOpen, setSubmitOpen] = useState(false);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [bag, setBag] = useState<BagItem[]>(readStoredBag);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const parallaxBandRef = useRef<HTMLElement | null>(null);
  const scrollY = useParallaxScroll();
  const bandOffset = useElementParallax(parallaxBandRef, 0.24, 72);

  // Clamped hero parallax offsets & gentle fade as user scrolls past hero
  const clampedHeroScroll = Math.min(scrollY, 720);
  const heroGifShift = clampedHeroScroll * 0.22;
  const heroCopyShift = clampedHeroScroll * -0.07;
  const heroCopyOpacity = Math.max(0.15, 1 - clampedHeroScroll / 620);

  const isAdmin = Boolean(
    user && user.emailVerified && isAdminEmail(user.email)
  );

  // Immediately hide developer view if user signs out or is not an authorized email
  useEffect(() => {
    if (authReady && !isAdmin && activeView === 'developer') {
      setActiveView('store');
    }
  }, [authReady, isAdmin, activeView]);

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bag));
    } catch {
      // ignore storage quota errors
    }
  }, [bag]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        ensureUserProfile(nextUser).catch((err) =>
          console.warn('Profile sync skipped:', err)
        );
        const ids = await loadUserVotedSubmissionIds(nextUser.uid);
        setVotedIds(ids);
      } else {
        setVotedIds(new Set());
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    setLoadingBoard(true);
    setBoardError(null);
    const unsubscribe = subscribePublicSubmissions(
      (items) => {
        setSubmissions(items);
        setLoadingBoard(false);
      },
      () => {
        setBoardError('Could not load community submissions right now.');
        setLoadingBoard(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    setLoadingProducts(true);
    const unsubscribe = subscribePublicProducts(
      (items) => {
        setLiveProducts(items);
        setLoadingProducts(false);
      },
      () => {
        setLoadingProducts(false);
      }
    );
    return unsubscribe;
  }, []);

  const shopProducts = !loadingProducts && liveProducts.length > 0 ? liveProducts : SHOP_CATALOG;
  const showingExamples = !loadingBoard && submissions.length === 0 && !boardError;
  const boardItems = showingExamples ? EXAMPLE_SUBMISSIONS : submissions;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boardItems
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (typeFilter !== 'all' && item.submissionType !== typeFilter) return false;
        if (q) {
          const hay = `${item.title} ${item.description} ${item.authorName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'votes') {
          if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
        }
        const timeA = a.createdAt ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
      });
  }, [boardItems, categoryFilter, typeFilter, sortBy, searchQuery]);

  const selectedSubmission = useMemo(() => {
    if (!selectedSubmissionId) return null;
    return boardItems.find((item) => item.id === selectedSubmissionId) ?? null;
  }, [boardItems, selectedSubmissionId]);

  const bagCount = bag.reduce((sum, entry) => sum + entry.quantity, 0);

  const handleNavigate = (view: AppView, hash?: string) => {
    if (view === 'developer' && !isAdmin) {
      setActiveView('store');
      return;
    }
    setActiveView(view);
    if (view === 'developer') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (hash) {
      window.setTimeout(() => {
        if (hash === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    }
  };

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
    setToast('Signed in to VONTIBEY crafts.');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setToast('Signed out.');
  };

  const handleCreateSubmission = async (input: SubmissionInput) => {
    if (!user) throw new Error('Please sign in first.');
    const newId = await createSubmission(input, user);
    setToast('Design published to the board.');
    setActiveView('store');
    setSelectedSubmissionId(newId);
  };

  const handleToggleVote = async (submission: Submission) => {
    if (submission.isExample) {
      setToast('Studio examples are previews. Submit or publish live designs to vote.');
      return;
    }
    if (!user) {
      try {
        await handleSignIn();
      } catch {
        return;
      }
      return;
    }

    const currentlyVoted = votedIds.has(submission.id);
    setVotedIds((prev) => {
      const next = new Set(prev);
      if (currentlyVoted) next.delete(submission.id);
      else next.add(submission.id);
      return next;
    });

    try {
      await toggleSubmissionVote(submission.id, user, currentlyVoted);
    } catch {
      setVotedIds((prev) => {
        const next = new Set(prev);
        if (currentlyVoted) next.add(submission.id);
        else next.delete(submission.id);
        return next;
      });
      setToast('Could not update vote. Please try again.');
    }
  };

  const handleStatusChange = async (submissionId: string, status: SubmissionStatus) => {
    try {
      await updateSubmissionStatus(submissionId, status);
      setToast(`Status updated to ${STATUS_LABELS[status]}.`);
    } catch {
      setToast('Could not update status.');
    }
  };

  const handleDeleteSubmission = async (submissionId: string) => {
    await deleteSubmission(submissionId);
    setToast('Submission removed.');
  };

  const handleCommentCountChanged = (submissionId: string, delta: number) => {
    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId
          ? { ...item, commentCount: Math.max(0, item.commentCount + delta) }
          : item
      )
    );
  };

  const handlePublishExamples = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await publishStarterExamples(user);
      setToast('Starter designs published to the live board.');
    } catch {
      setToast('Could not publish starter designs.');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddToBag = (product: ShopItem) => {
    const variant = selectedVariants[product.id] || product.variants[0] || 'Standard';
    setBag((prev) => {
      const existingIndex = prev.findIndex(
        (entry) => entry.itemId === product.id && entry.variant === variant
      );
      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: next[existingIndex].quantity + 1,
        };
        return next;
      }
      return [
        ...prev,
        {
          itemId: product.id,
          name: product.name,
          variant,
          price: product.price,
          imageUrl: product.imageUrl,
          quantity: 1,
        },
      ];
    });
    setToast(`Added ${product.name} to bag.`);
    setBagOpen(true);
  };

  const handleUpdateBagQty = (itemId: string, variant: string, delta: number) => {
    setBag((prev) =>
      prev
        .map((entry) =>
          entry.itemId === itemId && entry.variant === variant
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#f6f4f1] text-[#38383a]">
      <LogoPreloader />

      <Header
        activeView={activeView}
        isAdmin={isAdmin}
        bagCount={bagCount}
        onNavigate={handleNavigate}
        onOpenBag={() => setBagOpen(true)}
        onOpenSubmit={() => setSubmitOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'developer' && isAdmin ? (
          <DeveloperPage
            user={user}
            isAdmin={isAdmin}
            submissions={submissions}
            onBackToStore={() => handleNavigate('store', 'top')}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSubmissionStatusChange={handleStatusChange}
            onDeleteSubmission={handleDeleteSubmission}
            onToast={setToast}
          />
        ) : (
          <>
            {/* Full-Bleed Dimmed Looping GIF Hero with Scroll Parallax */}
            <section className="relative min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-center overflow-hidden bg-[#29292b]">
              <img
                src={HERO_GIF_URL}
                alt="Drifting night sky clouds and petals loop behind VONTIBEY crafts hero"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-[122%] -top-[10%] object-cover brightness-[0.58] contrast-[1.04] will-change-transform pointer-events-none"
                style={{
                  transform: `translate3d(0, ${heroGifShift}px, 0) scale(1.06)`,
                }}
              />
              {/* Measured dark charcoal + subtle dark red scrim for crisp contrast */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-[#232325]/62 via-[#38383a]/48 to-[#29292b]/88 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#232325]/70 via-transparent to-[#8b1e24]/30 pointer-events-none"
              />

              <div
                className="relative z-10 w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-20 lg:py-28 will-change-transform"
                style={{
                  transform: `translate3d(0, ${heroCopyShift}px, 0)`,
                  opacity: heroCopyOpacity,
                }}
              >
                <div className="max-w-2xl">
                  <VontibeyLogo
                    color="#f6f4f1"
                    className="w-12 h-11 mb-6 opacity-95 drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
                  />
                  <p className="text-xs font-medium tracking-wide text-[#e5dfd7] mb-4">
                    Enamel pins · Vinyl stickers · Keychains · Trinkets
                  </p>
                  <h1 className="text-[clamp(2.5rem,5vw,4.1rem)] font-bold tracking-[-0.025em] leading-[1.05] text-[#f6f4f1]">
                    Small-batch pins, shaped by you.
                  </h1>
                  <p className="mt-5 text-base sm:text-lg text-[#e8e3dc] leading-relaxed max-w-[50ch]">
                    Upload your pin badge artwork, recommend ideas for our next VONTIBEY crafts drop, and comment on other makers’ submissions before production begins.
                  </p>
                  <div className="mt-9 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setSubmitOpen(true)}
                      className="px-6 py-3 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#a1252c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Upload or Suggest
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate('store', 'shop')}
                      className="px-5 py-3 text-sm font-medium text-[#f6f4f1] border border-[#f6f4f1]/45 rounded-lg hover:bg-[#f6f4f1]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Browse Shop Drop
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Community Design Board */}
            <section id="board" className="border-t border-[#dcd7d0] bg-white">
              <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
                <ParallaxReveal
                  distance={22}
                  parallaxSpeed={0.02}
                  className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8"
                >
                  <div>
                    <h2 className="text-3xl font-bold tracking-[-0.02em] text-[#38383a]">
                      Community Design Board
                    </h2>
                    <p className="text-sm text-[#5e5c5a] mt-2 max-w-[58ch]">
                      Open any submission to inspect the finish preview, leave feedback, and upvote the designs you want stocked next.
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-sm shrink-0">
                    {!authReady ? null : user ? (
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-[#5e5c5a] truncate max-w-[180px]">
                          {user.displayName || user.email}
                        </span>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="text-xs font-medium text-[#38383a] hover:text-[#8b1e24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Sign out
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSignIn().catch(() => {})}
                        className="px-4 py-2 text-xs font-medium text-[#f6f4f1] bg-[#38383a] hover:bg-[#29292b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Sign in with Google
                      </button>
                    )}
                  </div>
                </ParallaxReveal>

                {/* Filter Toolbar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-8 border-b border-[#dcd7d0]">
                  <div className="flex flex-wrap items-center gap-3">
                    <div
                      role="tablist"
                      aria-label="Filter by product category"
                      className="inline-flex items-center gap-1 p-1 bg-[#efece7] rounded-lg overflow-x-auto max-w-full"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={categoryFilter === 'all'}
                        onClick={() => setCategoryFilter('all')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          categoryFilter === 'all'
                            ? 'bg-[#38383a] text-[#f6f4f1]'
                            : 'text-[#5e5c5a] hover:text-[#38383a]'
                        }`}
                      >
                        All
                      </button>
                      {(['pin', 'sticker', 'keychain', 'trinket'] as ProductCategory[]).map(
                        (cat) => (
                          <button
                            key={cat}
                            type="button"
                            role="tab"
                            aria-selected={categoryFilter === cat}
                            onClick={() => setCategoryFilter(cat)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              categoryFilter === cat
                                ? 'bg-[#38383a] text-[#f6f4f1]'
                                : 'text-[#5e5c5a] hover:text-[#38383a]'
                            }`}
                          >
                            {CATEGORY_PLURAL_LABELS[cat]}
                          </button>
                        )
                      )}
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 bg-[#efece7] rounded-lg">
                      {[
                        { id: 'all', label: 'All posts' },
                        { id: 'design_upload', label: 'Uploads' },
                        { id: 'recommendation', label: 'Ideas' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTypeFilter(tab.id as 'all' | SubmissionType)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            typeFilter === tab.id
                              ? 'bg-white text-[#38383a] shadow-sm'
                              : 'text-[#5e5c5a] hover:text-[#38383a]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="relative flex-1 sm:w-52">
                      <Search className="w-4 h-4 text-[#7a7672] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search designs"
                        aria-label="Search designs"
                        className="w-full pl-9 pr-3 py-2 text-xs border border-[#dcd7d0] rounded-lg bg-[#f6f4f1] text-[#38383a] placeholder:text-[#7a7672]"
                      />
                    </div>
                    <select
                      aria-label="Sort submissions"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'votes' | 'newest')}
                      className="px-3 py-2 text-xs font-medium border border-[#dcd7d0] rounded-lg bg-[#f6f4f1] text-[#38383a] shrink-0"
                    >
                      <option value="votes">Most voted</option>
                      <option value="newest">Newest</option>
                    </select>
                  </div>
                </div>

                {showingExamples && (
                  <div className="mb-8 flex flex-wrap items-center justify-between gap-3 py-3 border-b border-[#dcd7d0] text-xs text-[#5e5c5a]">
                    <span>
                      Previewing studio example concepts until the first community submission is posted.
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handlePublishExamples}
                        className="font-medium text-[#8b1e24] hover:underline disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {seeding ? 'Publishing...' : 'Publish examples to live board'}
                      </button>
                    )}
                  </div>
                )}

                {boardError && (
                  <p role="alert" className="text-sm text-[#8b1e24] py-8 text-center">
                    {boardError}
                  </p>
                )}

                {loadingBoard ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="space-y-3 animate-pulse">
                        <div className="aspect-[4/3] bg-[#efece7] rounded-xl" />
                        <div className="h-3 w-1/2 bg-[#efece7] rounded" />
                        <div className="h-5 w-3/4 bg-[#efece7] rounded" />
                      </div>
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <p className="text-base font-medium text-[#38383a]">
                      No submissions match those filters.
                    </p>
                    <p className="text-sm text-[#5e5c5a]">
                      Try clearing your search or upload the first idea for this category.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('all');
                        setTypeFilter('all');
                        setSearchQuery('');
                      }}
                      className="px-4 py-2 text-xs font-medium text-[#38383a] bg-[#efece7] hover:bg-[#dcd7d0] rounded-lg transition-colors cursor-pointer"
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                    {filteredItems.map((item, index) => {
                      const hasVoted = votedIds.has(item.id);
                      const colSpeed = index % 3 === 1 ? 0.05 : 0.025;
                      return (
                        <ParallaxReveal
                          key={item.id}
                          delay={(index % 3) * 80}
                          distance={32}
                          parallaxSpeed={colSpeed}
                          className="flex flex-col"
                        >
                          <article className="group flex flex-col flex-1">
                            <button
                              type="button"
                              onClick={() => setSelectedSubmissionId(item.id)}
                              className="block text-left rounded-xl overflow-hidden transition-transform duration-200 group-hover:-translate-y-0.5 cursor-pointer"
                            >
                              <PinPreviewArt
                                imageUrl={item.imageUrl}
                                title={item.title}
                                category={item.category}
                                plating={item.plating}
                                badgeShape={item.badgeShape}
                                accentColor={item.accentColor}
                                motif={item.motif}
                                size="card"
                              />
                            </button>

                            <div className="pt-4 flex-1 flex flex-col">
                              <p className="text-xs text-[#5e5c5a]">
                                {CATEGORY_LABELS[item.category]}
                                <span aria-hidden="true"> · </span>
                                {PLATING_LABELS[item.plating]}
                                {item.status !== 'open' && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="text-[#8b1e24] font-medium">
                                      {STATUS_LABELS[item.status]}
                                    </span>
                                  </>
                                )}
                              </p>

                              <button
                                type="button"
                                onClick={() => setSelectedSubmissionId(item.id)}
                                className="text-left mt-1.5 cursor-pointer"
                              >
                                <h3 className="text-lg font-semibold text-[#38383a] group-hover:text-[#8b1e24] transition-colors leading-snug">
                                  {item.title}
                                </h3>
                              </button>

                              <p className="text-sm text-[#5e5c5a] leading-relaxed mt-1.5 line-clamp-2">
                                {item.description}
                              </p>

                              <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-[#e5e0d9]">
                                <span className="text-xs text-[#5e5c5a] truncate">
                                  {item.authorName}
                                  {item.isExample && ' · Example'}
                                </span>

                                <div className="flex items-center gap-3 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedSubmissionId(item.id)}
                                    className="inline-flex items-center gap-1 text-xs text-[#5e5c5a] hover:text-[#38383a] transition-colors cursor-pointer"
                                    aria-label={`View ${item.commentCount} comments on ${item.title}`}
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span className="font-mono tabular-nums">
                                      {item.commentCount}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleVote(item)}
                                    aria-label={
                                      hasVoted
                                        ? `Remove recommendation for ${item.title}`
                                        : `Recommend ${item.title}`
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                                      hasVoted
                                        ? 'bg-[#8b1e24] text-[#f6f4f1]'
                                        : 'bg-[#efece7] text-[#38383a] hover:bg-[#dcd7d0]'
                                    }`}
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                    <span className="font-mono tabular-nums">
                                      {item.voteCount}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </article>
                        </ParallaxReveal>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Full-Width Parallax Studio Interlude */}
            <section
              ref={parallaxBandRef}
              className="relative h-[340px] sm:h-[400px] overflow-hidden bg-[#38383a]"
            >
              <img
                src={HERO_IMAGE_URL}
                alt="Close-up studio collection of enamel pins, stickers, and charms"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-[140%] -top-[20%] object-cover will-change-transform"
                style={{ transform: `translate3d(0, ${bandOffset}px, 0)` }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#29292b]/90 via-[#38383a]/78 to-[#8b1e24]/65"
              />
              <ParallaxReveal
                distance={36}
                duration={800}
                parallaxSpeed={0.07}
                className="relative z-10 h-full max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col justify-center items-start"
              >
                <VontibeyLogo color="#f6f4f1" className="w-14 h-12 mb-5 opacity-95" />
                <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#f6f4f1] max-w-xl leading-tight">
                  Your sketch today, our next limited enamel drop.
                </h2>
                <p className="text-sm sm:text-base text-[#ebe7e1] mt-3 max-w-lg leading-relaxed">
                  Every month we review the highest-voted pins, die-cut stickers, keychains, and trinkets with the community.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitOpen(true)}
                  className="mt-6 px-5 py-2.5 text-sm font-medium text-[#38383a] bg-[#f6f4f1] rounded-lg hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Pitch the Next Drop
                </button>
              </ParallaxReveal>
            </section>

            {/* Shop Drop Preview */}
            <section
              id="shop"
              className="border-t border-[#dcd7d0] bg-[#f6f4f1] overflow-x-clip"
            >
              <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
                <ParallaxReveal
                  distance={22}
                  parallaxSpeed={0.02}
                  className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
                >
                  <div>
                    <h2 className="text-3xl font-bold tracking-[-0.02em] text-[#38383a]">
                      Upcoming Shop Drop
                    </h2>
                    <p className="text-sm text-[#5e5c5a] mt-2 max-w-[54ch]">
                      Preview the first batch of hard enamel pins, weatherproof stickers, acrylic keychains, and miniature trinkets. Prices in Philippine Pesos (₱).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBagOpen(true)}
                    className="text-sm font-medium text-[#8b1e24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open bag (<span className="font-mono tabular-nums">{bagCount}</span>)
                  </button>
                </ParallaxReveal>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                  {shopProducts.map((product, index) => {
                    const chosenVariant =
                      selectedVariants[product.id] || product.variants[0] || 'Standard';
                    const colSpeed = index % 3 === 1 ? 0.055 : 0.025;
                    return (
                      <ParallaxReveal
                        key={product.id}
                        delay={(index % 3) * 85}
                        distance={34}
                        parallaxSpeed={colSpeed}
                        className="flex flex-col"
                      >
                        <article className="group flex flex-col flex-1">
                          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#efece7] border border-[#dcd7d0]/70">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs text-[#5e5c5a]">
                                No photo yet
                              </div>
                            )}
                          </div>

                          <div className="pt-4 flex-1 flex flex-col">
                            <p className="text-xs text-[#5e5c5a]">
                              {product.categoryLabel}
                              <span aria-hidden="true"> · </span>
                              {product.availabilityLabel}
                              {product.dimensions && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="font-mono tabular-nums">
                                    {product.dimensions}
                                  </span>
                                </>
                              )}
                            </p>

                            <div className="mt-1.5 flex items-baseline justify-between gap-3">
                              <h3 className="text-base font-semibold text-[#38383a]">
                                {product.name}
                              </h3>
                              <span className="text-[15px] font-mono tabular-nums font-medium text-[#38383a] shrink-0">
                                {formatPeso(product.price)}
                              </span>
                            </div>

                            <p className="text-sm text-[#5e5c5a] leading-relaxed mt-1.5">
                              {product.description}
                            </p>

                            <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {product.variants.map((variant) => (
                                  <button
                                    key={variant}
                                    type="button"
                                    onClick={() =>
                                      setSelectedVariants((prev) => ({
                                        ...prev,
                                        [product.id]: variant,
                                      }))
                                    }
                                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                      chosenVariant === variant
                                        ? 'bg-[#38383a] text-[#f6f4f1] font-medium'
                                        : 'bg-[#efece7] text-[#5e5c5a] hover:text-[#38383a]'
                                    }`}
                                  >
                                    {variant}
                                  </button>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleAddToBag(product)}
                                className="px-4 py-2 text-xs font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Add to Bag
                              </button>
                            </div>
                          </div>
                        </article>
                      </ParallaxReveal>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* How It Works — Charcoal #38383A editorial section */}
            <section id="how-it-works" className="bg-[#38383a] text-[#f6f4f1] overflow-x-clip">
              <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
                <ParallaxReveal distance={22} parallaxSpeed={0.02}>
                  <h2 className="text-3xl font-bold tracking-[-0.02em] text-[#f6f4f1] mb-10">
                    How community drops work
                  </h2>
                </ParallaxReveal>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-[#525256] pt-8">
                  <ParallaxReveal delay={0} distance={26} parallaxSpeed={0.02}>
                    <h3 className="text-base font-semibold text-[#f6f4f1]">
                      01. Upload or recommend
                    </h3>
                    <p className="text-sm text-[#d9d4cd] leading-relaxed mt-2">
                      Post a finished illustration for a pin badge or sticker, or pitch a quick concept with your preferred plating and silhouette.
                    </p>
                  </ParallaxReveal>
                  <ParallaxReveal delay={90} distance={26} parallaxSpeed={0.04}>
                    <h3 className="text-base font-semibold text-[#f6f4f1]">
                      02. Vote and discuss
                    </h3>
                    <p className="text-sm text-[#d9d4cd] leading-relaxed mt-2">
                      Collectors upvote their favorites and leave notes on colorways, finishes, clasp styles, and sizing directly under each entry.
                    </p>
                  </ParallaxReveal>
                  <ParallaxReveal delay={180} distance={26} parallaxSpeed={0.02}>
                    <h3 className="text-base font-semibold text-[#f6f4f1]">
                      03. Small-batch production
                    </h3>
                    <p className="text-sm text-[#d9d4cd] leading-relaxed mt-2">
                      Top-voted designs move into review and appear in the upcoming shop drop alongside our studio pins, keychains, and trinkets.
                    </p>
                  </ParallaxReveal>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-[#4a4a4d] bg-[#29292b] text-[#d9d4cd]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <VontibeyLogo color="#f6f4f1" className="w-5 h-5 shrink-0" />
            <span className="font-display text-sm font-semibold text-[#f6f4f1]">
              VONTIBEY crafts
            </span>
            <span className="text-[#a8a49e]">Pins, stickers, keychains &amp; trinkets</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigate('store', 'board')}
              className="hover:text-[#f6f4f1] transition-colors cursor-pointer"
            >
              Design Board
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('store', 'shop')}
              className="hover:text-[#f6f4f1] transition-colors cursor-pointer"
            >
              Shop Drop
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('developer')}
                className="hover:text-[#f6f4f1] transition-colors cursor-pointer"
              >
                Developer
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="hover:text-[#f6f4f1] transition-colors cursor-pointer"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSignIn().catch(() => {})}
                className="hover:text-[#f6f4f1] transition-colors cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </footer>

      <SubmitDesignModal
        open={submitOpen}
        user={user}
        onClose={() => setSubmitOpen(false)}
        onSignIn={handleSignIn}
        onSubmit={handleCreateSubmission}
      />

      <SubmissionDetailDrawer
        submission={selectedSubmission}
        user={user}
        isAdmin={isAdmin}
        hasVoted={selectedSubmission ? votedIds.has(selectedSubmission.id) : false}
        onClose={() => setSelectedSubmissionId(null)}
        onSignIn={handleSignIn}
        onToggleVote={handleToggleVote}
        onStatusChange={handleStatusChange}
        onDeleteSubmission={handleDeleteSubmission}
        onCommentCountChanged={handleCommentCountChanged}
      />

      <BagDrawer
        open={bagOpen}
        items={bag}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateBagQty}
        onClearBag={() => setBag([])}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 text-xs font-medium text-[#f6f4f1] bg-[#38383a] border border-[#8b1e24] rounded-lg shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VontibeyApp />
    </ErrorBoundary>
  );
}
