import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  Download,
  RefreshCw,
  LogOut,
  Trash2,
  Copy,
  Check,
  Flag,
  MessageCircle,
  ZoomIn,
  X,
  Loader2,
  WifiOff,
  ChevronDown,
  ChevronUp,
  Inbox,
} from 'lucide-react';
import { Item, ItemComment, ItemStatus } from '../types';
import { api } from '../lib/api';
import { copyToClipboard, exportItemsCsv, formatDate, timeAgo } from '../lib/helpers';
import { BrandMark } from './BrandMark';
import { ItemMedia } from './ItemMedia';
import { PhotoZoomModal } from './PhotoZoomModal';
import { AdminRowSkeleton } from './Skeletons';

interface AdminPanelProps {
  adminKey: string;
  initialItems: Item[];
  isOffline: boolean;
  onLogout: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

type StatFilter = 'all' | 'reported' | 'open' | 'returned' | 'hidden' | 'comments';
type SortOption = 'reported' | 'newest' | 'oldest' | 'most_comments' | 'most_liked';
type TypeFilter = 'all' | 'lost' | 'found';

interface ConfirmTarget {
  kind: 'item' | 'comment';
  id: string;
  label: string;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminKey,
  initialItems,
  isOffline,
  onLogout,
  onToast,
}) => {
  const [items, setItems] = useState<Item[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [statFilter, setStatFilter] = useState<StatFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('reported');
  const [search, setSearch] = useState('');

  const [expandedCommentsIds, setExpandedCommentsIds] = useState<Set<string>>(new Set());
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; alt: string } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const fetchAdminItems = useCallback(
    async (opts?: { silent?: boolean }) => {
      const seq = ++requestSeqRef.current;
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (opts?.silent) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await api.adminList(adminKey, controller.signal);
        if (seq !== requestSeqRef.current) return;
        if (!res.ok) {
          setError(res.error || 'Could not load admin items.');
          return;
        }
        setError('');
        setItems(res.items || []);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (seq !== requestSeqRef.current) return;
        setError('Could not load admin items.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [adminKey]
  );

  // 30-second visible-tab refresh, preserving scroll and search/filter state
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void fetchAdminItems({ silent: true });
      }
    }, 30000);
    return () => {
      window.clearInterval(interval);
      abortRef.current?.abort();
    };
  }, [fetchAdminItems]);

  const stats = useMemo(() => {
    let reported = 0;
    let open = 0;
    let returned = 0;
    let hidden = 0;
    let comments = 0;
    for (const item of items) {
      if ((item.flags ?? 0) > 0) reported += 1;
      if (item.status === 'open') open += 1;
      else if (item.status === 'returned') returned += 1;
      else if (item.status === 'hidden') hidden += 1;
      comments += item.comments.length;
    }
    return { total: items.length, reported, open, returned, hidden, comments };
  }, [items]);

  const allComments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{ item: Item; comment: ItemComment }> = [];
    for (const item of items) {
      if (typeFilter !== 'all' && item.type !== typeFilter) continue;
      for (const comment of item.comments) {
        if (q) {
          const hay = `${comment.name} ${comment.text} ${comment.studentId || ''} ${item.title}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({ item, comment });
      }
    }
    return list.sort(
      (a, b) => new Date(b.comment.createdAt).getTime() - new Date(a.comment.createdAt).getTime()
    );
  }, [items, search, typeFilter]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statFilter === 'reported' && (item.flags ?? 0) <= 0) return false;
      if (statFilter === 'open' && item.status !== 'open') return false;
      if (statFilter === 'returned' && item.status !== 'returned') return false;
      if (statFilter === 'hidden' && item.status !== 'hidden') return false;
      if (statFilter === 'comments' && item.comments.length === 0) return false;

      if (q) {
        const commentsText = item.comments
          .map((c) => `${c.name} ${c.text} ${c.studentId || ''}`)
          .join(' ');
        const hay = `${item.title} ${item.description} ${item.location} ${item.category} ${item.name} ${item.email} ${item.phone} ${item.studentId || ''} ${commentsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'reported') {
        const flagDiff = (b.flags ?? 0) - (a.flags ?? 0);
        if (flagDiff !== 0) return flagDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'most_comments') {
        return b.comments.length - a.comments.length;
      }
      if (sortBy === 'most_liked') {
        return b.likes - a.likes;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, statFilter, typeFilter, search, sortBy]);

  const handleCopyId = async (value: string, marker: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedId(marker);
      onToast(`Copied ${value}`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === marker ? null : prev));
      }, 1500);
    } else {
      onToast('Could not copy student ID.', 'error');
    }
  };

  const handleStatusChange = async (item: Item, status: ItemStatus) => {
    if (item.status === status || busyIds.has(item.id)) return;
    setBusyIds((prev) => new Set(prev).add(item.id));
    try {
      const res = await api.adminStatus(adminKey, item.id, status);
      if (!res.ok) {
        onToast(res.error || 'Could not update status.', 'error');
        return;
      }
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status } : x))
      );
      onToast(`Status updated to ${status}.`, 'success');
    } catch {
      onToast('Could not update status.', 'error');
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleteBusy(true);
    try {
      if (confirmTarget.kind === 'item') {
        const res = await api.adminDelete(adminKey, confirmTarget.id);
        if (!res.ok) {
          onToast(res.error || 'Could not delete post.', 'error');
          return;
        }
        setItems((prev) => prev.filter((x) => x.id !== confirmTarget.id));
        onToast('Post deleted.', 'success');
      } else {
        const res = await api.adminDeleteComment(adminKey, confirmTarget.id);
        if (!res.ok) {
          onToast(res.error || 'Could not delete comment.', 'error');
          return;
        }
        setItems((prev) =>
          prev.map((item) => ({
            ...item,
            comments: item.comments.filter((c) => c.id !== confirmTarget.id),
          }))
        );
        onToast('Comment deleted.', 'success');
      }
      setConfirmTarget(null);
    } catch {
      onToast('Delete request failed. Please try again.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const toggleCommentsExpanded = (id: string) => {
    setExpandedCommentsIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportCsv = () => {
    exportItemsCsv(filteredItems);
    onToast(`Exported ${filteredItems.length} items to CSV.`, 'success');
  };

  const statCards: Array<{ key: StatFilter; label: string; value: number; tone: string }> = [
    { key: 'all', label: 'Total', value: stats.total, tone: 'text-[#1E2A38]' },
    { key: 'reported', label: 'Reported', value: stats.reported, tone: 'text-[#B34329]' },
    { key: 'open', label: 'Open', value: stats.open, tone: 'text-[#4A6F94]' },
    { key: 'returned', label: 'Returned', value: stats.returned, tone: 'text-[#2C7A58]' },
    { key: 'hidden', label: 'Hidden', value: stats.hidden, tone: 'text-[#5A6776]' },
    { key: 'comments', label: 'Comments', value: stats.comments, tone: 'text-[#4A6F94]' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F1] pb-14">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 glass-bar border-b border-black/5 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark size="sm" tone="dark" />
          <span className="h-5 w-px bg-black/10 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-[#1E2A38] whitespace-nowrap truncate">
            Admin Panel
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchAdminItems({ silent: true })}
            disabled={refreshing || isOffline}
            aria-label="Refresh admin data"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white hover:bg-[#EAF0F6] text-[#1E2A38] flex items-center justify-center shadow-[0_4px_12px_-6px_rgba(30,42,56,0.12)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredItems.length === 0}
            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-white hover:bg-[#EAF0F6] text-[#1E2A38] text-xs sm:text-sm font-medium inline-flex items-center gap-2 shadow-[0_4px_12px_-6px_rgba(30,42,56,0.12)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#4A6F94]" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-[#4A6F94] hover:bg-[#3B5B7B] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 mt-6 space-y-6">
        {isOffline && (
          <div role="status" className="rounded-2xl bg-[#FCEEE9] text-[#5B2216] px-4 py-3 text-sm flex items-center gap-2.5">
            <WifiOff className="w-4 h-4 text-[#C35D43] shrink-0" />
            <span>You are offline. Changes will not save until reconnected.</span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-2xl bg-[#FCEEE9] text-[#5B2216] p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">{error}</p>
            <button
              type="button"
              onClick={() => void fetchAdminItems()}
              className="min-h-[44px] px-4 rounded-xl bg-[#B34329] text-white text-sm font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Clickable Stat Cards */}
        <section aria-label="Moderation stats" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {statCards.map((card) => {
            const active = statFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setStatFilter(card.key)}
                className={`text-left rounded-[22px] p-4 transition-all cursor-pointer min-h-[88px] flex flex-col justify-between ${
                  active
                    ? 'bg-[#4A6F94] text-white shadow-[0_14px_28px_-12px_rgba(74,111,148,0.55)]'
                    : 'bg-white text-[#1E2A38] shadow-[0_8px_24px_-10px_rgba(30,42,56,0.09)] hover:bg-[#F9FBFC]'
                }`}
              >
                <span className={`text-xs font-medium ${active ? 'text-white/85' : 'text-[#5A6776]'}`}>
                  {card.label}
                </span>
                <span className={`text-2xl font-bold tabular-nums mt-1 ${active ? 'text-white' : card.tone}`}>
                  {card.value}
                </span>
              </button>
            );
          })}
        </section>

        {/* Search, Type, Sort */}
        <section className="bg-white rounded-[24px] p-4 shadow-[0_8px_24px_-10px_rgba(30,42,56,0.08)] flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#5A6776] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, student ID, poster, location, or comment..."
              aria-label="Search admin items"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#7D8896] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="flex items-center p-1 rounded-xl bg-[#F6F5F1] gap-0.5">
              {(['all', 'lost', 'found'] as TypeFilter[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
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

            {statFilter !== 'comments' && (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort posts"
                className="min-h-[44px] px-3.5 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
              >
                <option value="reported">Reported first</option>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="most_comments">Most comments</option>
                <option value="most_liked">Most liked</option>
              </select>
            )}
          </div>
        </section>

        {/* Comments Moderation View when Comments stat card is selected */}
        {statFilter === 'comments' ? (
          <section aria-label="Comments moderation" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1E2A38]">
                All comments ({allComments.length})
              </h2>
              <button
                type="button"
                onClick={() => setStatFilter('all')}
                className="min-h-[40px] px-3 text-xs font-medium text-[#4A6F94] hover:underline cursor-pointer"
              >
                Show posts
              </button>
            </div>

            {allComments.length === 0 ? (
              <div className="rounded-[24px] bg-white p-10 text-center text-sm text-[#5A6776] shadow-[0_8px_24px_-10px_rgba(30,42,56,0.06)]">
                No comments match your filters.
              </div>
            ) : (
              <div className="space-y-3">
                {allComments.map(({ item, comment }) => {
                  const sid = comment.studentId || '';
                  const marker = `c-${comment.id}`;
                  return (
                    <div
                      key={comment.id}
                      className="rounded-[22px] bg-white p-4 shadow-[0_8px_24px_-10px_rgba(30,42,56,0.07)] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6776]">
                          <span className="font-semibold text-[#1E2A38] text-sm">{comment.name}</span>
                          <span>on</span>
                          <span className="font-medium text-[#4A6F94] truncate max-w-[240px]">
                            {item.title}
                          </span>
                          <span>·</span>
                          <span>{timeAgo(comment.createdAt)}</span>
                        </div>
                        <p className="text-sm text-[#334155] whitespace-pre-wrap break-words">
                          {comment.text}
                        </p>
                        {sid && (
                          <button
                            type="button"
                            onClick={() => void handleCopyId(sid, marker)}
                            className="mt-1 min-h-[34px] px-2.5 rounded-lg bg-[#EAF0F6] hover:bg-[#DCE6F0] text-[#2F4E6E] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>{sid}</span>
                            {copiedId === marker ? (
                              <Check className="w-3.5 h-3.5 text-[#2C7A58]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmTarget({
                            kind: 'comment',
                            id: comment.id,
                            label: `comment by ${comment.name}`,
                          })
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#FCEEE9] hover:bg-[#F8DFD6] text-[#B34329] text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Delete</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <AdminRowSkeleton key={i} />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-[24px] bg-white p-10 text-center shadow-[0_8px_24px_-10px_rgba(30,42,56,0.06)]">
            <Inbox className="w-8 h-8 text-[#4A6F94] mx-auto mb-2" />
            <p className="text-base font-semibold text-[#1E2A38]">No posts match</p>
            <p className="text-sm text-[#5A6776] mt-1">
              Try changing your stat filter or search query.
            </p>
          </div>
        ) : (
          <section aria-label="Posts list" className="space-y-3.5">
            {filteredItems.map((item) => {
              const isBusy = busyIds.has(item.id);
              const flags = item.flags ?? 0;
              const isExpanded = expandedCommentsIds.has(item.id);
              const sid = item.studentId || '';
              const itemMarker = `i-${item.id}`;

              return (
                <article
                  key={item.id}
                  className={`rounded-[24px] bg-white p-4 sm:p-5 shadow-[0_10px_28px_-12px_rgba(30,42,56,0.09)] space-y-4 ${
                    flags > 0 ? 'ring-1 ring-[#DF755A]/45' : ''
                  }`}
                >
                  <div className="flex flex-col md:flex-row gap-4">
                    {/* Thumbnail */}
                    <button
                      type="button"
                      onClick={() =>
                        item.photo && setZoomPhoto({ src: item.photo, alt: item.title })
                      }
                      className={`relative w-full md:w-32 h-40 md:h-32 rounded-2xl overflow-hidden bg-[#ECEAE4] shrink-0 ${
                        item.photo ? 'cursor-zoom-in group' : 'cursor-default'
                      }`}
                      aria-label={item.photo ? `Zoom photo of ${item.title}` : item.title}
                    >
                      <ItemMedia
                        photo={item.photo}
                        title={item.title}
                        category={item.category}
                        type={item.type}
                        className="w-full h-full"
                        iconClassName="w-8 h-8"
                      />
                      {item.photo && (
                        <span className="absolute bottom-2 right-2 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-90 group-hover:opacity-100">
                          <ZoomIn className="w-4 h-4" />
                        </span>
                      )}
                    </button>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            item.type === 'found'
                              ? 'bg-[#FCEEE9] text-[#B34329]'
                              : 'bg-[#EAF0F6] text-[#3B5B7B]'
                          }`}
                        >
                          {item.type === 'found' ? 'Found' : 'Lost'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            item.status === 'returned'
                              ? 'bg-[#E8F4EE] text-[#2C7A58]'
                              : item.status === 'hidden'
                                ? 'bg-[#ECEAE4] text-[#5A6776]'
                                : 'bg-[#F6F5F1] text-[#334155]'
                          }`}
                        >
                          {item.status}
                        </span>
                        {flags > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#B34329] text-white inline-flex items-center gap-1 tabular-nums">
                            <Flag className="w-3 h-3" />
                            {flags} {flags === 1 ? 'report' : 'reports'}
                          </span>
                        )}
                      </div>

                      <h3 className="text-[17px] font-semibold text-[#1E2A38] leading-snug break-words">
                        {item.title}
                      </h3>

                      <p className="text-sm text-[#334155] whitespace-pre-wrap break-words line-clamp-3">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5A6776]">
                        <span>{item.category}</span>
                        <span>·</span>
                        <span>{item.location}</span>
                        <span>·</span>
                        <span>{formatDate(item.date)}</span>
                        <span>·</span>
                        <span>Poster: {item.name} ({item.email})</span>
                        {item.phone && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">{item.phone}</span>
                          </>
                        )}
                      </div>

                      {item.type === 'found' && (
                        <p className="text-xs text-[#6F382A]">
                          Holding:{' '}
                          {item.holding === 'submitted'
                            ? `Submitted at ${item.place}, ${item.department}`
                            : 'With finder'}
                        </p>
                      )}

                      {/* Student ID copy */}
                      {sid && (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <span className="text-xs text-[#5A6776]">Student ID:</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyId(sid, itemMarker)}
                            className="min-h-[38px] px-3 rounded-xl bg-[#EAF0F6] hover:bg-[#DCE6F0] text-[#2F4E6E] font-mono text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            aria-label={`Copy student ID ${sid}`}
                          >
                            <span>{sid}</span>
                            {copiedId === itemMarker ? (
                              <Check className="w-3.5 h-3.5 text-[#2C7A58]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Controls row */}
                  <div className="pt-3 border-t border-black/5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`status-${item.id}`} className="sr-only">
                        Status for {item.title}
                      </label>
                      <select
                        id={`status-${item.id}`}
                        value={item.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleStatusChange(item, e.target.value as ItemStatus)
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#F6F5F1] text-sm font-medium text-[#1E2A38] focus:outline-none focus:ring-2 focus:ring-[#4A6F94] disabled:opacity-60"
                      >
                        <option value="open">Open</option>
                        <option value="returned">Returned</option>
                        <option value="hidden">Hidden</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => toggleCommentsExpanded(item.id)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#F6F5F1] hover:bg-[#ECEAE4] text-[#334155] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4 text-[#4A6F94]" />
                        <span className="tabular-nums">{item.comments.length} comments</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        setConfirmTarget({
                          kind: 'item',
                          id: item.id,
                          label: item.title,
                        })
                      }
                      className="min-h-[44px] px-4 rounded-xl bg-[#FCEEE9] hover:bg-[#F8DFD6] text-[#B34329] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete post</span>
                    </button>
                  </div>

                  {/* Expanded comments */}
                  {isExpanded && (
                    <div className="pt-2 space-y-2">
                      {item.comments.length === 0 ? (
                        <p className="text-xs text-[#5A6776] px-1">No comments on this post.</p>
                      ) : (
                        item.comments.map((c) => {
                          const cSid = c.studentId || '';
                          const cMarker = `ic-${c.id}`;
                          return (
                            <div
                              key={c.id}
                              className="rounded-2xl bg-[#F6F5F1] p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-[#1E2A38]">{c.name}</span>
                                  <span className="text-[#6B7785]">{timeAgo(c.createdAt)}</span>
                                  {cSid && (
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyId(cSid, cMarker)}
                                      className="px-2 py-0.5 rounded-lg bg-white text-[#2F4E6E] font-mono text-[11px] inline-flex items-center gap-1 hover:bg-[#EAF0F6] cursor-pointer"
                                    >
                                      <span>{cSid}</span>
                                      {copiedId === cMarker ? (
                                        <Check className="w-3 h-3 text-[#2C7A58]" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  )}
                                </div>
                                <p className="text-sm text-[#334155] whitespace-pre-wrap break-words">
                                  {c.text}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmTarget({
                                    kind: 'comment',
                                    id: c.id,
                                    label: `comment by ${c.name}`,
                                  })
                                }
                                className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#FCEEE9] text-[#B34329] text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Delete confirmation modal */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deleteBusy && setConfirmTarget(null)}
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm delete"
        >
          <div
            className="glass-modal rounded-[24px] p-6 max-w-sm w-full shadow-[0_24px_60px_-16px_rgba(30,42,56,0.3)] animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-semibold text-[#1E2A38]">
                Delete {confirmTarget.kind === 'item' ? 'post' : 'comment'}?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                disabled={deleteBusy}
                className="min-w-[40px] min-h-[40px] -mt-1 -mr-2 rounded-xl flex items-center justify-center text-[#5A6776] hover:bg-black/5 cursor-pointer"
                aria-label="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#5A6776] mt-2 break-words">
              This will permanently remove <span className="font-medium text-[#1E2A38]">{confirmTarget.label}</span>
              {confirmTarget.kind === 'item' ? ' along with its photo and comments.' : '.'}
            </p>
            <div className="mt-5 flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                disabled={deleteBusy}
                className="min-h-[44px] px-4 rounded-xl bg-[#F6F5F1] text-[#1E2A38] text-sm font-medium hover:bg-[#ECEAE4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleteBusy}
                className="min-h-[44px] px-4 rounded-xl bg-[#B34329] hover:bg-[#963620] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{deleteBusy ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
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
