import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  Plus,
  Home,
  CheckCircle2,
  LogOut,
  X,
  RefreshCw,
  WifiOff,
  SlidersHorizontal,
  ArrowDownCircle,
  SearchX,
  Inbox,
  HelpCircle,
  HandHeart,
} from 'lucide-react';
import { CATEGORIES, LOCATIONS, Item, ItemType } from '../types';
import { api, isApiConfigured } from '../lib/api';
import { getGreeting, shareItem } from '../lib/helpers';
import { BrandMark } from './BrandMark';
import { ItemCard } from './ItemCard';
import { ItemMedia } from './ItemMedia';
import { ItemDetailsModal } from './ItemDetailsModal';
import { ReportFormModal } from './ReportFormModal';
import { PhotoZoomModal } from './PhotoZoomModal';
import { FeedCardSkeleton, LatestStripSkeleton } from './Skeletons';
import { SetupNotice } from './SetupNotice';

interface StudentViewProps {
  studentId: string;
  isOffline: boolean;
  pendingDeepLinkId: string | null;
  onClearDeepLink: () => void;
  onLogout: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

type StatusFilter = 'all' | 'open' | 'returned';
type TypeFilter = 'all' | 'lost' | 'found';

const PAGE_SIZE = 10;

export const StudentView: React.FC<StudentViewProps> = ({
  studentId,
  isOffline,
  pendingDeepLinkId,
  onClearDeepLink,
  onLogout,
  onToast,
}) => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [tab, setTab] = useState<'home' | 'returned'>('home');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [scrolled, setScrolled] = useState(false);
  const [likeBusyIds, setLikeBusyIds] = useState<Set<string>>(new Set());

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [focusComments, setFocusComments] = useState(false);
  const [reportModalType, setReportModalType] = useState<ItemType | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; alt: string } | null>(null);

  const feedSectionRef = useRef<HTMLDivElement>(null);
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const fetchItems = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!isApiConfigured) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (opts?.silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await api.list(studentId, controller.signal);
        if (seq !== requestSeqRef.current) return;
        if (!res.ok) {
          setError(res.error || 'Could not load items.');
          return;
        }
        setError('');
        setItems(res.items || []);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (seq !== requestSeqRef.current) return;
        setError('Could not load items. Please try again.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [studentId]
  );

  useEffect(() => {
    void fetchItems();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchItems]);

  // 30-second refresh only while tab is visible, ignoring stale responses and preserving scroll/inputs
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void fetchItems({ silent: true });
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [fetchItems]);

  // Scroll observer for shrinking Lost/Found cards & showing sticky filter bar
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setScrolled(window.scrollY > 170);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Open pending deep link #item-ID once items have loaded
  useEffect(() => {
    if (!pendingDeepLinkId || loading) return;
    const found = items.find((x) => x.id === pendingDeepLinkId);
    if (found) {
      setSelectedItemId(found.id);
      setFocusComments(false);
      onClearDeepLink();
    } else if (!error && items.length >= 0) {
      onToast('The linked item could not be found.', 'error');
      onClearDeepLink();
    }
  }, [pendingDeepLinkId, loading, items, error, onClearDeepLink, onToast]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [tab, search, typeFilter, categoryFilter, locationFilter, dateFilter, statusFilter]);

  const effectiveStatus: StatusFilter = tab === 'returned' ? 'returned' : statusFilter;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (effectiveStatus !== 'all' && item.status !== effectiveStatus) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && item.location !== locationFilter) return false;
      if (dateFilter && item.date !== dateFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.location} ${item.category} ${item.place} ${item.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, effectiveStatus, typeFilter, categoryFilter, locationFilter, dateFilter, search]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const latestItems = items.slice(0, 8);
  const selectedItem = items.find((x) => x.id === selectedItemId) || null;

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (locationFilter !== 'all' ? 1 : 0) +
    (dateFilter ? 1 : 0) +
    (tab === 'home' && statusFilter !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setDateFilter('');
    setStatusFilter('all');
  };

  const handleLike = async (item: Item) => {
    if (likeBusyIds.has(item.id)) return;
    setLikeBusyIds((prev) => new Set(prev).add(item.id));

    // Optimistic toggle
    setItems((prev) =>
      prev.map((x) =>
        x.id === item.id
          ? { ...x, liked: !x.liked, likes: Math.max(0, x.likes + (x.liked ? -1 : 1)) }
          : x
      )
    );

    try {
      const res = await api.like(studentId, item.id);
      if (!res.ok) {
        // Revert
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? { ...x, liked: item.liked, likes: item.likes }
              : x
          )
        );
        onToast(res.error || 'Could not update like.', 'error');
      }
    } catch {
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, liked: item.liked, likes: item.likes } : x
        )
      );
      onToast('Could not update like.', 'error');
    } finally {
      setLikeBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleShare = async (item: Item) => {
    const result = await shareItem(item);
    if (result === 'copied') onToast('Link copied to clipboard.', 'success');
    else if (result === 'shared') onToast('Link shared.', 'success');
    else onToast('Could not copy link.', 'error');
  };

  const handleOpenDetails = (item: Item, comments = false) => {
    setSelectedItemId(item.id);
    setFocusComments(comments);
    window.history.replaceState(null, '', `#item-${encodeURIComponent(item.id)}`);
  };

  const handleCloseDetails = () => {
    setSelectedItemId(null);
    setFocusComments(false);
    if (window.location.hash.startsWith('#item-')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  };

  const scrollToFeed = () => {
    setTab('home');
    resetFilters();
    window.setTimeout(() => {
      feedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F1] pb-24 md:pb-12">
      {/* Desktop Top Bar (3-zone contract) */}
      <header className="hidden md:flex items-center justify-between gap-8 px-6 lg:px-10 h-16 sticky top-0 z-40 glass-bar border-b border-black/5">
        <button
          type="button"
          onClick={() => {
            setTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="whitespace-nowrap shrink-0 cursor-pointer focus:outline-none"
          aria-label="Campus Lost & Found Home"
        >
          <BrandMark size="sm" tone="dark" />
        </button>

        <nav className="flex items-center gap-7 text-sm font-medium text-[#5A6776]" aria-label="Primary">
          <button
            type="button"
            onClick={() => {
              setTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 hover:text-[#1E2A38] transition-colors cursor-pointer py-1 ${
              tab === 'home' ? 'text-[#1E2A38] underline underline-offset-8 decoration-[#4A6F94] decoration-2' : ''
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('returned');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 hover:text-[#1E2A38] transition-colors cursor-pointer py-1 ${
              tab === 'returned' ? 'text-[#1E2A38] underline underline-offset-8 decoration-[#2C7A58] decoration-2' : ''
            }`}
          >
            Returned
          </button>
          <button
            type="button"
            onClick={() => setReportModalType('lost')}
            className="whitespace-nowrap shrink-0 hover:text-[#4A6F94] transition-colors cursor-pointer py-1"
          >
            I Lost
          </button>
          <button
            type="button"
            onClick={() => setReportModalType('found')}
            className="whitespace-nowrap shrink-0 hover:text-[#C35D43] transition-colors cursor-pointer py-1"
          >
            I Found
          </button>
        </nav>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[40px] px-4 rounded-xl bg-[#4A6F94] hover:bg-[#3B5B7B] text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Log out</span>
        </button>
      </header>

      {/* Rounded Blue Header with Greeting & Search */}
      <div className="bg-[#4A6F94] text-white rounded-b-[32px] md:rounded-b-[36px] px-4 sm:px-6 lg:px-10 pt-5 pb-7 md:pt-7 md:pb-8 shadow-[0_18px_40px_-14px_rgba(74,111,148,0.25)]">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="md:hidden mb-3">
                <BrandMark tone="light" size="md" />
              </div>
              <h1 className="text-[22px] sm:text-[26px] md:text-[30px] font-bold tracking-[-0.02em] leading-tight">
                {tab === 'returned' ? 'Returned items' : `${getGreeting()}, welcome back`}
              </h1>
              <p className="text-sm text-white/85 mt-1">
                {tab === 'returned'
                  ? 'Items that have been successfully reunited with their owners.'
                  : 'Search campus reports or post something you lost or found.'}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void fetchItems({ silent: true })}
                disabled={refreshing || isOffline}
                aria-label="Refresh items"
                className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                className="md:hidden min-w-[44px] min-h-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-5 relative max-w-2xl">
            <Search className="w-5 h-5 text-[#5A6776] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items, locations, or categories..."
              aria-label="Search lost and found items"
              className="w-full min-h-[48px] pl-12 pr-11 rounded-2xl bg-white text-[#1E2A38] placeholder:text-[#7D8896] text-[15px] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.2)] focus:outline-none focus:ring-4 focus:ring-white/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5A6776] hover:text-[#1E2A38] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 mt-5 space-y-6">
        {isOffline && (
          <div
            role="status"
            className="rounded-2xl bg-[#FCEEE9] text-[#5B2216] px-4 py-3 text-sm flex items-center gap-2.5 shadow-[0_8px_24px_-8px_rgba(30,42,56,0.06)]"
          >
            <WifiOff className="w-4 h-4 shrink-0 text-[#C35D43]" />
            <span>You are offline. Showing the last loaded items.</span>
          </div>
        )}

        {!isApiConfigured && <SetupNotice />}

        {/* Two side-by-side I Lost / I Found cards that shrink smoothly on scroll */}
        {tab === 'home' && (
          <section
            aria-label="Quick actions"
            className={`grid grid-cols-2 gap-3 sm:gap-4 transition-all duration-300 origin-top ${
              scrolled ? 'scale-[0.94] opacity-90' : 'scale-100 opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => setReportModalType('lost')}
              className="group text-left bg-white hover:bg-[#F3F7FB] rounded-[24px] p-4 sm:p-5 shadow-[0_12px_32px_-12px_rgba(30,42,56,0.1)] transition-all active:scale-[0.98] cursor-pointer min-h-[96px] flex flex-col justify-between"
            >
              <div className="w-10 h-10 rounded-2xl bg-[#EAF0F6] text-[#4A6F94] flex items-center justify-center group-hover:scale-105 transition-transform">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div className="mt-3">
                <p className="text-[16px] sm:text-lg font-semibold text-[#1E2A38] leading-tight">
                  I Lost
                </p>
                <p className="text-xs text-[#5A6776] mt-0.5 line-clamp-1">Report a missing item</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setReportModalType('found')}
              className="group text-left bg-white hover:bg-[#FFF6F3] rounded-[24px] p-4 sm:p-5 shadow-[0_12px_32px_-12px_rgba(30,42,56,0.1)] transition-all active:scale-[0.98] cursor-pointer min-h-[96px] flex flex-col justify-between"
            >
              <div className="w-10 h-10 rounded-2xl bg-[#FCEEE9] text-[#DF755A] flex items-center justify-center group-hover:scale-105 transition-transform">
                <HandHeart className="w-5 h-5" />
              </div>
              <div className="mt-3">
                <p className="text-[16px] sm:text-lg font-semibold text-[#1E2A38] leading-tight">
                  I Found
                </p>
                <p className="text-xs text-[#5A6776] mt-0.5 line-clamp-1">Help return an item</p>
              </div>
            </button>
          </section>
        )}

        {/* Category Chips */}
        <section aria-label="Filter by category" className="-mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {['all', ...CATEGORIES].map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[44px] px-4 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#4A6F94] text-white shadow-[0_8px_18px_-8px_rgba(74,111,148,0.55)]'
                      : 'bg-white text-[#334155] hover:bg-[#EAF0F6] shadow-[0_4px_12px_-6px_rgba(30,42,56,0.08)]'
                  }`}
                >
                  {cat === 'all' ? 'All' : cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Latest Thumbnail Strip */}
        {tab === 'home' && !search && categoryFilter === 'all' && (loading || latestItems.length > 0) && (
          <section aria-label="Latest reports" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-semibold text-[#1E2A38]">Latest</h2>
              <button
                type="button"
                onClick={scrollToFeed}
                className="min-h-[44px] px-2 text-sm font-medium text-[#4A6F94] hover:text-[#3B5B7B] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                View all
              </button>
            </div>

            {loading ? (
              <LatestStripSkeleton />
            ) : (
              <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                {latestItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenDetails(item)}
                    className="w-[132px] shrink-0 text-left group cursor-pointer focus:outline-none"
                  >
                    <div className="relative w-[132px] h-[96px] rounded-2xl overflow-hidden bg-[#ECEAE4] shadow-[0_6px_16px_-8px_rgba(30,42,56,0.14)]">
                      <ItemMedia
                        photo={item.photo}
                        title={item.title}
                        category={item.category}
                        type={item.type}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                        iconClassName="w-7 h-7"
                      />
                      <span
                        className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.type === 'found' ? 'bg-[#DF755A] text-white' : 'bg-[#4A6F94] text-white'
                        }`}
                      >
                        {item.type === 'found' ? 'Found' : 'Lost'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-[#1E2A38] truncate">
                      {item.title}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Sticky Filter Bar */}
        <div
          ref={feedSectionRef}
          className={`sticky top-0 md:top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 transition-all duration-200 ${
            scrolled ? 'glass-bar border-b border-black/5' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-white shadow-[0_4px_14px_-6px_rgba(30,42,56,0.1)] shrink-0">
              {(['all', 'lost', 'found'] as TypeFilter[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[38px] px-3 sm:px-4 rounded-xl text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    typeFilter === t
                      ? t === 'found'
                        ? 'bg-[#DF755A] text-white'
                        : 'bg-[#4A6F94] text-white'
                      : 'text-[#5A6776] hover:text-[#1E2A38]'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'lost' ? 'Lost' : 'Found'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className={`min-h-[44px] px-3.5 rounded-2xl text-xs sm:text-[13px] font-medium inline-flex items-center gap-1.5 shadow-[0_4px_14px_-6px_rgba(30,42,56,0.1)] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filtersOpen || activeFilterCount > 0
                  ? 'bg-[#EAF0F6] text-[#2F4E6E]'
                  : 'bg-white text-[#334155] hover:bg-[#EAF0F6]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>

          {filtersOpen && (
            <div className="mt-2.5 p-4 rounded-2xl bg-white shadow-[0_12px_28px_-12px_rgba(30,42,56,0.14)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-fade-up">
              <div>
                <label htmlFor="filter-category" className="block text-xs font-medium text-[#5A6776] mb-1">
                  Category
                </label>
                <select
                  id="filter-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                >
                  <option value="all">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-location" className="block text-xs font-medium text-[#5A6776] mb-1">
                  Location
                </label>
                <select
                  id="filter-location"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                >
                  <option value="all">All locations</option>
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-date" className="block text-xs font-medium text-[#5A6776] mb-1">
                  Date
                </label>
                <input
                  id="filter-date"
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                />
              </div>

              {tab === 'home' && (
                <div>
                  <label htmlFor="filter-status" className="block text-xs font-medium text-[#5A6776] mb-1">
                    Status
                  </label>
                  <select
                    id="filter-status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  >
                    <option value="all">All statuses</option>
                    <option value="open">Open</option>
                    <option value="returned">Returned</option>
                  </select>
                </div>
              )}

              {activeFilterCount > 0 && (
                <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="min-h-[40px] px-3 text-xs font-medium text-[#C35D43] hover:underline cursor-pointer"
                  >
                    Clear all filters
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Feed */}
        <section aria-label="Item feed" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold text-[#1E2A38]">
              {tab === 'returned' ? 'Returned posts' : 'Recent posts'}
            </h2>
            {!loading && (
              <span className="text-xs text-[#5A6776] tabular-nums">
                {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>

          {error && (
            <div role="alert" className="rounded-3xl bg-[#FCEEE9] p-5 text-[#5B2216] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm">{error}</p>
              <button
                type="button"
                onClick={() => void fetchItems()}
                className="min-h-[44px] px-4 rounded-xl bg-[#B34329] hover:bg-[#963620] text-white text-sm font-medium cursor-pointer shrink-0"
              >
                Try again
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <FeedCardSkeleton key={i} />
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-[24px] bg-white p-10 text-center shadow-[0_8px_24px_-8px_rgba(30,42,56,0.06)]">
              <div className="w-12 h-12 rounded-2xl bg-[#EAF0F6] text-[#4A6F94] flex items-center justify-center mx-auto mb-3">
                {activeFilterCount > 0 || search ? (
                  <SearchX className="w-6 h-6" />
                ) : (
                  <Inbox className="w-6 h-6" />
                )}
              </div>
              <h3 className="text-base font-semibold text-[#1E2A38]">
                {activeFilterCount > 0 || search
                  ? 'No matching items found'
                  : tab === 'returned'
                    ? 'No returned items yet'
                    : 'No posts yet'}
              </h3>
              <p className="text-sm text-[#5A6776] mt-1 max-w-sm mx-auto">
                {activeFilterCount > 0 || search
                  ? 'Try adjusting your search or clearing filters.'
                  : 'Be the first to report a lost or found item on campus.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {(activeFilterCount > 0 || search) && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="min-h-[44px] px-4 rounded-2xl bg-[#F6F5F1] text-[#1E2A38] text-sm font-medium hover:bg-[#ECEAE4] cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReportModalType('lost')}
                  className="min-h-[44px] px-4 rounded-2xl bg-[#4A6F94] text-white text-sm font-medium hover:bg-[#3B5B7B] cursor-pointer"
                >
                  Report an item
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {visibleItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    likeBusy={likeBusyIds.has(item.id)}
                    onLike={(x) => void handleLike(x)}
                    onComment={(x) => handleOpenDetails(x, true)}
                    onShare={(x) => void handleShare(x)}
                    onOpenDetails={(x) => handleOpenDetails(x, false)}
                  />
                ))}
              </div>

              {filteredItems.length > visibleCount && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="min-h-[48px] px-6 rounded-2xl bg-white hover:bg-[#EAF0F6] text-[#1E2A38] text-sm font-medium shadow-[0_8px_20px_-8px_rgba(30,42,56,0.1)] inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <ArrowDownCircle className="w-4 h-4 text-[#4A6F94]" />
                    <span>
                      Show more ({filteredItems.length - visibleCount} remaining)
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Mobile Bottom Navigation Bar (Home, +, Returned) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-bar border-t border-black/5 pb-safe"
      >
        <div className="grid grid-cols-3 items-center h-16 px-4 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => {
              setTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'home' ? 'text-[#4A6F94]' : 'text-[#5A6776]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-medium">Home</span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setReportModalType('lost')}
              aria-label="Report lost or found item"
              className="w-12 h-12 rounded-2xl bg-[#DF755A] hover:bg-[#C35D43] text-white flex items-center justify-center shadow-[0_10px_20px_-8px_rgba(223,117,90,0.65)] active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setTab('returned');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'returned' ? 'text-[#2C7A58]' : 'text-[#5A6776]'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-[11px] font-medium">Returned</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      {selectedItem && (
        <ItemDetailsModal
          item={selectedItem}
          allItems={items}
          studentId={studentId}
          focusComments={focusComments}
          onClose={handleCloseDetails}
          onSelectItem={(m) => handleOpenDetails(m, false)}
          onShare={(x) => void handleShare(x)}
          onLike={(x) => void handleLike(x)}
          onZoomPhoto={(src, alt) => setZoomPhoto({ src, alt })}
          onRefreshNeeded={() => fetchItems({ silent: true })}
          onToast={onToast}
        />
      )}

      {reportModalType && (
        <ReportFormModal
          initialType={reportModalType}
          studentId={studentId}
          allItems={items}
          onClose={() => setReportModalType(null)}
          onCreated={() => fetchItems({ silent: true })}
          onSelectExistingItem={(m) => {
            setReportModalType(null);
            handleOpenDetails(m, false);
          }}
          onToast={onToast}
        />
      )}

      {zoomPhoto && (
        <PhotoZoomModal
          src={zoomPhoto.src}
          alt={zoomPhoto.alt}
          onClose={() => setZoomPhoto(null)}
        />
      )}
    </div>
  );
};
