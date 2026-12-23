import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Mail,
  Bell,
  Share2,
  CheckCircle2,
  Flag,
  MapPin,
  Calendar,
  User,
  Phone,
  Building2,
  MessageCircle,
  Loader2,
  Heart,
  Send,
  ZoomIn,
} from 'lucide-react';
import { Item } from '../types';
import { ItemMedia } from './ItemMedia';
import { findPossibleMatches, formatDate, timeAgo } from '../lib/helpers';
import { api } from '../lib/api';

interface ItemDetailsModalProps {
  item: Item;
  allItems: Item[];
  studentId: string;
  focusComments?: boolean;
  onClose: () => void;
  onSelectItem: (item: Item) => void;
  onShare: (item: Item) => void;
  onLike: (item: Item) => void;
  onZoomPhoto: (src: string, alt: string) => void;
  onRefreshNeeded: () => Promise<void>;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export const ItemDetailsModal: React.FC<ItemDetailsModalProps> = ({
  item,
  allItems,
  studentId,
  focusComments = false,
  onClose,
  onSelectItem,
  onShare,
  onLike,
  onZoomPhoto,
  onRefreshNeeded,
  onToast,
}) => {
  const commentsRef = useRef<HTMLDivElement>(null);
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');

  const [panel, setPanel] = useState<'none' | 'notify' | 'resolve' | 'report'>('none');

  const [notifyName, setNotifyName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyText, setNotifyText] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyError, setNotifyError] = useState('');

  const [pin, setPin] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolveError, setResolveError] = useState('');

  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    setPanel('none');
    setCommentError('');
    setNotifyError('');
    setResolveError('');
    setReportError('');
    setPin('');
  }, [item.id]);

  useEffect(() => {
    if (focusComments && commentsRef.current) {
      commentsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusComments, item.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const matches = useMemo(() => findPossibleMatches(item, allItems), [item, allItems]);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError('');
    const name = commentName.trim();
    const text = commentText.trim();
    if (!name || !text) {
      setCommentError('Enter your name and comment.');
      return;
    }

    setCommentBusy(true);
    try {
      const res = await api.comment(studentId, item.id, name, text);
      if (!res.ok) {
        setCommentError(res.error || 'Could not post comment.');
        return;
      }
      setCommentText('');
      onToast('Comment added.', 'success');
      await onRefreshNeeded();
    } catch {
      setCommentError('Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifyError('');
    const email = notifyEmail.trim();
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) {
      setNotifyError('Enter a valid email address.');
      return;
    }

    setNotifyBusy(true);
    try {
      const res = await api.notify(
        studentId,
        item.id,
        notifyName.trim(),
        email,
        notifyText.trim()
      );
      if (!res.ok) {
        setNotifyError(res.error || 'Could not send notification.');
        return;
      }
      setNotifyText('');
      setPanel('none');
      onToast('Message emailed to the poster.', 'success');
    } catch {
      setNotifyError('Could not send notification.');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResolveError('');
    if (!/^\d{4}$/.test(pin.trim())) {
      setResolveError('Enter the 4-digit PIN set when posting.');
      return;
    }

    setResolveBusy(true);
    try {
      const res = await api.resolve(studentId, item.id, pin.trim());
      if (!res.ok) {
        setResolveError(res.error || 'Wrong PIN.');
        return;
      }
      setPin('');
      setPanel('none');
      onToast('Marked as returned.', 'success');
      await onRefreshNeeded();
    } catch {
      setResolveError('Could not update status.');
    } finally {
      setResolveBusy(false);
    }
  };

  const handleReportConfirm = async () => {
    setReportError('');
    setReportBusy(true);
    try {
      const res = await api.report(studentId, item.id);
      if (!res.ok) {
        setReportError(res.error || 'Could not report post.');
        return;
      }
      setPanel('none');
      onToast('Post reported to campus moderators.', 'success');
    } catch {
      setReportError('Could not report post.');
    } finally {
      setReportBusy(false);
    }
  };

  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';
  const mailHref = `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`Campus Lost & Found: ${item.title}`)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div
        className="glass-modal w-full sm:max-w-2xl max-h-[94dvh] sm:max-h-[90dvh] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_-16px_rgba(30,42,56,0.28)] flex flex-col overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-black/5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                isFound ? 'bg-[#FCEEE9] text-[#B34329]' : 'bg-[#EAF0F6] text-[#3B5B7B]'
              }`}
            >
              {isFound ? 'Found' : 'Lost'}
            </span>
            {isReturned && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E8F4EE] text-[#2C7A58] inline-flex items-center gap-1 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Returned
              </span>
            )}
            <span className="text-xs text-[#5A6776] truncate hidden sm:inline">
              {item.category}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onLike(item)}
              aria-pressed={item.liked}
              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                item.liked ? 'text-[#C35D43] bg-[#FCEEE9]' : 'text-[#5A6776] hover:bg-black/5'
              }`}
              aria-label="Toggle like"
            >
              <Heart className={`w-4 h-4 ${item.liked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{item.likes}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5A6776] hover:bg-black/5 hover:text-[#1E2A38] transition-colors cursor-pointer"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto overscroll-contain flex-1">
          {/* Photo */}
          <div className="relative aspect-[16/10] w-full bg-[#ECEAE4]">
            <ItemMedia
              photo={item.photo}
              title={item.title}
              category={item.category}
              type={item.type}
              className="w-full h-full"
              iconClassName="w-14 h-14"
              onClick={item.photo ? () => onZoomPhoto(item.photo, item.title) : undefined}
            />
            {item.photo && (
              <button
                type="button"
                onClick={() => onZoomPhoto(item.photo, item.title)}
                className="absolute bottom-3 right-3 min-h-[40px] px-3 rounded-full bg-black/60 hover:bg-black/75 text-white text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-sm transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                Zoom
              </button>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {/* Title & meta */}
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-[#1E2A38] leading-snug break-words">
                {item.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#5A6776]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#4A6F94] shrink-0" />
                  {item.location}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#4A6F94] shrink-0" />
                  {formatDate(item.date)}
                </span>
                <span className="text-xs text-[#6B7785]">{item.category}</span>
                {timeAgo(item.createdAt) && (
                  <span className="text-xs text-[#6B7785]">Posted {timeAgo(item.createdAt)}</span>
                )}
              </div>
              <p className="mt-4 text-[15px] text-[#334155] leading-relaxed whitespace-pre-wrap break-words">
                {item.description}
              </p>
            </div>

            {/* Found item holding status */}
            {isFound && (
              <div className="rounded-2xl bg-[#FCEEE9] p-4 flex items-start gap-3">
                <Building2 className="w-5 h-5 text-[#C35D43] shrink-0 mt-0.5" />
                <div className="text-sm min-w-0">
                  <p className="font-semibold text-[#5B2216]">Where this item is now</p>
                  {item.holding === 'submitted' ? (
                    <p className="text-[#6F382A] mt-0.5 break-words">
                      Submitted at <span className="font-medium">{item.place}</span>
                      {item.department ? `, ${item.department}` : ''}.
                    </p>
                  ) : (
                    <p className="text-[#6F382A] mt-0.5">With finder</p>
                  )}
                </div>
              </div>
            )}

            {/* Poster details */}
            <div className="rounded-2xl bg-[#F6F5F1] p-4 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#1E2A38]">Posted by</h3>
              <div className="grid sm:grid-cols-2 gap-2.5 text-sm text-[#334155]">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-4 h-4 text-[#4A6F94] shrink-0" />
                  <span className="truncate font-medium">{item.name}</span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-4 h-4 text-[#4A6F94] shrink-0" />
                  <a
                    href={mailHref}
                    className="truncate text-[#4A6F94] hover:underline"
                  >
                    {item.email}
                  </a>
                </div>
                {item.phone && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Phone className="w-4 h-4 text-[#4A6F94] shrink-0" />
                    <a
                      href={`tel:${item.phone}`}
                      className="tabular-nums text-[#334155] hover:text-[#4A6F94]"
                    >
                      {item.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              <a
                href={mailHref}
                className="min-h-[44px] px-4 rounded-2xl bg-[#4A6F94] hover:bg-[#3B5B7B] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>Email</span>
              </a>

              <button
                type="button"
                onClick={() => setPanel(panel === 'notify' ? 'none' : 'notify')}
                className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  panel === 'notify'
                    ? 'bg-[#DF755A] text-white'
                    : 'bg-[#FCEEE9] text-[#B34329] hover:bg-[#F8DFD6]'
                }`}
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span>Notify</span>
              </button>

              <button
                type="button"
                onClick={() => onShare(item)}
                className="min-h-[44px] px-4 rounded-2xl bg-[#EAF0F6] hover:bg-[#DCE6F0] text-[#2F4E6E] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Share</span>
              </button>

              {!isReturned && (
                <button
                  type="button"
                  onClick={() => setPanel(panel === 'resolve' ? 'none' : 'resolve')}
                  className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    panel === 'resolve'
                      ? 'bg-[#2C7A58] text-white'
                      : 'bg-[#E8F4EE] text-[#2C7A58] hover:bg-[#D6ECE1]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Mark returned</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPanel(panel === 'report' ? 'none' : 'report')}
                className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  panel === 'report'
                    ? 'bg-[#B34329] text-white'
                    : 'bg-[#F6F5F1] text-[#5A6776] hover:bg-[#ECEAE4] hover:text-[#1E2A38]'
                }`}
              >
                <Flag className="w-4 h-4 shrink-0" />
                <span>Report post</span>
              </button>
            </div>

            {/* Expandable inline action panels */}
            {panel === 'notify' && (
              <form
                onSubmit={handleNotifySubmit}
                className="rounded-2xl bg-[#F6F5F1] p-4 space-y-3 animate-fade-up"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#1E2A38]">Send an email to the poster</h4>
                  <button
                    type="button"
                    onClick={() => setPanel('none')}
                    className="text-xs text-[#5A6776] hover:text-[#1E2A38] min-h-[36px] px-2 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={notifyName}
                    onChange={(e) => setNotifyName(e.target.value)}
                    placeholder="Your name"
                    disabled={notifyBusy}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  />
                  <input
                    type="email"
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder="Your email (required)"
                    required
                    disabled={notifyBusy}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  />
                </div>
                <textarea
                  value={notifyText}
                  onChange={(e) => setNotifyText(e.target.value)}
                  placeholder="Write a short message (e.g., where to meet or details to confirm ownership)."
                  rows={3}
                  disabled={notifyBusy}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:outline-none focus:ring-2 focus:ring-[#4A6F94] resize-none"
                />
                {notifyError && <p className="text-sm text-[#B34329]">{notifyError}</p>}
                <button
                  type="submit"
                  disabled={notifyBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#DF755A] hover:bg-[#C35D43] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {notifyBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>{notifyBusy ? 'Sending...' : 'Send notification'}</span>
                </button>
              </form>
            )}

            {panel === 'resolve' && (
              <form
                onSubmit={handleResolveSubmit}
                className="rounded-2xl bg-[#E8F4EE] p-4 space-y-3 animate-fade-up"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#1E3B2E]">Mark as returned</h4>
                  <button
                    type="button"
                    onClick={() => setPanel('none')}
                    className="text-xs text-[#2C7A58] hover:text-[#1E3B2E] min-h-[36px] px-2 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <p className="text-xs text-[#2C5B46]">
                  Enter the 4-digit PIN chosen when this post was submitted.
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4-digit PIN"
                    disabled={resolveBusy}
                    className="w-36 min-h-[44px] px-3.5 rounded-xl bg-white text-sm tabular-nums tracking-[0.25em] text-[#1E2A38] placeholder:tracking-normal placeholder:text-[#8692A0] focus:outline-none focus:ring-2 focus:ring-[#2C7A58]"
                  />
                  <button
                    type="submit"
                    disabled={resolveBusy}
                    className="min-h-[44px] px-5 rounded-xl bg-[#2C7A58] hover:bg-[#226146] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {resolveBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{resolveBusy ? 'Updating...' : 'Confirm returned'}</span>
                  </button>
                </div>
                {resolveError && <p className="text-sm text-[#B34329]">{resolveError}</p>}
              </form>
            )}

            {panel === 'report' && (
              <div className="rounded-2xl bg-[#FCEEE9] p-4 space-y-3 animate-fade-up">
                <h4 className="text-sm font-semibold text-[#5B2216]">Report this post?</h4>
                <p className="text-xs text-[#6F382A]">
                  Campus moderators will review this post for spam, misuse, or incorrect details.
                </p>
                {reportError && <p className="text-sm text-[#B34329]">{reportError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleReportConfirm}
                    disabled={reportBusy}
                    className="min-h-[44px] px-4 rounded-xl bg-[#B34329] hover:bg-[#963620] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {reportBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{reportBusy ? 'Reporting...' : 'Yes, report post'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanel('none')}
                    disabled={reportBusy}
                    className="min-h-[44px] px-4 rounded-xl bg-white text-[#334155] text-sm font-medium hover:bg-black/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Possible Matches */}
            {matches.length > 0 && (
              <div className="pt-4 border-t border-black/5 space-y-3">
                <h3 className="text-base font-semibold text-[#1E2A38]">Possible matches</h3>
                <div className="grid gap-2.5">
                  {matches.map(({ item: m, sameLocation }) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectItem(m)}
                      className="w-full text-left p-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAF0F6] transition-colors flex items-center gap-3 cursor-pointer"
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                        <ItemMedia
                          photo={m.photo}
                          title={m.title}
                          category={m.category}
                          type={m.type}
                          className="w-full h-full"
                          iconClassName="w-6 h-6"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#1E2A38] truncate">{m.title}</p>
                        <p className="text-xs text-[#5A6776] truncate">
                          {m.type === 'found' ? 'Found' : 'Lost'} · {m.location}
                          {sameLocation ? ' (same location)' : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Comments */}
            <div ref={commentsRef} className="pt-4 border-t border-black/5 space-y-4">
              <h3 className="text-base font-semibold text-[#1E2A38] inline-flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#4A6F94]" />
                <span>Comments</span>
                <span className="text-sm font-normal text-[#5A6776] tabular-nums">
                  ({item.comments.length})
                </span>
              </h3>

              {item.comments.length === 0 ? (
                <p className="text-sm text-[#5A6776]">No comments yet. Add a tip or question below.</p>
              ) : (
                <ul className="space-y-3">
                  {item.comments.map((c) => (
                    <li key={c.id} className="rounded-2xl bg-[#F6F5F1] px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#1E2A38] truncate">{c.name}</span>
                        <span className="text-xs text-[#6B7785] whitespace-nowrap shrink-0">
                          {timeAgo(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#334155] whitespace-pre-wrap break-words">
                        {c.text}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleCommentSubmit} className="space-y-2.5 pt-2">
                <input
                  type="text"
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  placeholder="Your name"
                  disabled={commentBusy}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                />
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add a comment..."
                  rows={2}
                  disabled={commentBusy}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94] resize-none"
                />
                {commentError && <p className="text-sm text-[#B34329]">{commentError}</p>}
                <button
                  type="submit"
                  disabled={commentBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#4A6F94] hover:bg-[#3B5B7B] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {commentBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>{commentBusy ? 'Posting...' : 'Post comment'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
