import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Upload, Trash2, Loader2, ShieldAlert, KeyRound } from 'lucide-react';
import { CATEGORIES, LOCATIONS, HoldingOption, Item, ItemType } from '../types';
import { api } from '../lib/api';
import { compressImageToJpegBase64, findPossibleMatches, todayIsoDate } from '../lib/helpers';
import { ItemMedia } from './ItemMedia';

interface ReportFormModalProps {
  initialType: ItemType;
  studentId: string;
  allItems: Item[];
  onClose: () => void;
  onCreated: () => Promise<void>;
  onSelectExistingItem: (item: Item) => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export const ReportFormModal: React.FC<ReportFormModalProps> = ({
  initialType,
  studentId,
  allItems,
  onClose,
  onCreated,
  onSelectExistingItem,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [location, setLocation] = useState<string>(LOCATIONS[0]);
  const [date, setDate] = useState(todayIsoDate());
  const [description, setDescription] = useState('');
  const [holding, setHolding] = useState<HoldingOption>('with_me');
  const [place, setPlace] = useState('');
  const [department, setDepartment] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');

  const [imageBase64, setImageBase64] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [imageBusy, setImageBusy] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, submitting]);

  const possibleMatches = useMemo(() => {
    if (!title.trim() && !location) return [];
    return findPossibleMatches(
      { type, category, location, title },
      allItems
    );
  }, [type, category, location, title, allItems]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setImageBusy(true);
    try {
      const { base64, previewUrl } = await compressImageToJpegBase64(file, 800, 0.82);
      setImageBase64(base64);
      setImagePreview(previewUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setImageBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = () => {
    setImageBase64('');
    setImagePreview('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !category || !location || !date || !description.trim()) {
      setError('Fill in all required item details.');
      return;
    }
    if (type === 'found') {
      if (!imageBase64) {
        setError('A photo is required for found items.');
        return;
      }
      if (holding === 'submitted' && (!place.trim() || !department.trim())) {
        setError('Enter the place and department where the item was submitted.');
        return;
      }
    }
    if (!name.trim()) {
      setError('Enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      setError('Phone must be 10 digits, or leave it blank.');
      return;
    }
    if (!/^\d{4}$/.test(pin.trim())) {
      setError('Choose a 4-digit PIN to mark the item returned later.');
      return;
    }
    if (!code.trim()) {
      setError('Enter the campus code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.create(studentId, {
        code: code.trim(),
        type,
        title: title.trim(),
        category,
        description: description.trim(),
        location,
        date,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        pin: pin.trim(),
        image: imageBase64,
        ...(type === 'found'
          ? {
              holding,
              place: holding === 'submitted' ? place.trim() : '',
              department: holding === 'submitted' ? department.trim() : '',
            }
          : {}),
      });

      if (!res.ok) {
        setError(res.error || 'Could not submit report. Your entries were kept.');
        return;
      }

      onToast(
        type === 'lost' ? 'Lost item report posted.' : 'Found item report posted.',
        'success'
      );
      await onCreated();
      onClose();
    } catch {
      setError('Could not submit report. Your entries were kept.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => !submitting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={type === 'lost' ? 'Report lost item' : 'Report found item'}
    >
      <div
        className="glass-modal w-full sm:max-w-xl max-h-[94dvh] sm:max-h-[90dvh] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_-16px_rgba(30,42,56,0.28)] flex flex-col overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-black/5 shrink-0">
          <h2 className="text-lg font-semibold text-[#1E2A38]">
            {type === 'lost' ? 'Report a lost item' : 'Report a found item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-[#5A6776] hover:bg-black/5 hover:text-[#1E2A38] cursor-pointer disabled:opacity-50"
            aria-label="Close form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">
          <div className="overflow-y-auto overscroll-contain flex-1 p-5 sm:p-6 space-y-5">
            {/* Lost / Found segmented toggle */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#ECEAE4] gap-1" role="tablist" aria-label="Report type">
              <button
                type="button"
                role="tab"
                aria-selected={type === 'lost'}
                onClick={() => setType('lost')}
                disabled={submitting}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  type === 'lost'
                    ? 'bg-[#4A6F94] text-white shadow-sm'
                    : 'text-[#5A6776] hover:text-[#1E2A38]'
                }`}
              >
                I Lost
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={type === 'found'}
                onClick={() => setType('found')}
                disabled={submitting}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  type === 'found'
                    ? 'bg-[#DF755A] text-white shadow-sm'
                    : 'text-[#5A6776] hover:text-[#1E2A38]'
                }`}
              >
                I Found
              </button>
            </div>

            {/* Photo upload */}
            <div>
              <label className="block text-sm font-medium text-[#1E2A38] mb-2">
                Photo {type === 'found' ? <span className="text-[#C35D43]">(required)</span> : <span className="text-[#6B7785] font-normal">(optional)</span>}
              </label>

              {imagePreview ? (
                <div className="relative rounded-2xl overflow-hidden bg-[#ECEAE4]">
                  <img
                    src={imagePreview}
                    alt="Selected item preview"
                    className="w-full max-h-56 object-cover"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    disabled={submitting}
                    className="absolute top-2.5 right-2.5 min-h-[40px] px-3 rounded-xl bg-black/65 hover:bg-black/80 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={submitting || imageBusy}
                  className="w-full min-h-[112px] rounded-2xl border-2 border-dashed border-[#CFD6DF] hover:border-[#4A6F94] bg-[#F6F5F1] hover:bg-[#EAF0F6]/50 transition-colors flex flex-col items-center justify-center gap-2 px-4 py-5 cursor-pointer"
                >
                  {imageBusy ? (
                    <Loader2 className="w-6 h-6 text-[#4A6F94] animate-spin" />
                  ) : (
                    <Upload className="w-6 h-6 text-[#4A6F94]" />
                  )}
                  <span className="text-sm font-medium text-[#1E2A38]">
                    {imageBusy ? 'Resizing photo...' : 'Upload a photo'}
                  </span>
                  <span className="text-xs text-[#6B7785]">
                    Automatically resized to max 800px JPEG
                  </span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Item details */}
            <div className="space-y-4">
              <div>
                <label htmlFor="report-title" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                  Item title <span className="text-[#C35D43]">*</span>
                </label>
                <input
                  id="report-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Black Casio calculator"
                  maxLength={120}
                  disabled={submitting}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="report-category" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                    Category <span className="text-[#C35D43]">*</span>
                  </label>
                  <select
                    id="report-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={submitting}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="report-location" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                    Location <span className="text-[#C35D43]">*</span>
                  </label>
                  <select
                    id="report-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    disabled={submitting}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  >
                    {LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Possible matches preview */}
              {possibleMatches.length > 0 && (
                <div className="rounded-2xl bg-[#EAF0F6] p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#2F4E6E]">
                    Possible matches already posted
                  </p>
                  <div className="space-y-2">
                    {possibleMatches.map(({ item: m }) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectExistingItem(m)}
                        className="w-full text-left p-2 rounded-xl bg-white hover:bg-[#F8FAFC] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                          <ItemMedia
                            photo={m.photo}
                            title={m.title}
                            category={m.category}
                            type={m.type}
                            className="w-full h-full"
                            iconClassName="w-4 h-4"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#1E2A38] truncate">{m.title}</p>
                          <p className="text-[11px] text-[#5A6776] truncate">
                            {m.type === 'found' ? 'Found' : 'Lost'} · {m.location}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="report-date" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                  Date {type === 'lost' ? 'lost' : 'found'} <span className="text-[#C35D43]">*</span>
                </label>
                <input
                  id="report-date"
                  type="date"
                  value={date}
                  max={todayIsoDate()}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={submitting}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                />
              </div>

              <div>
                <label htmlFor="report-description" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                  Description <span className="text-[#C35D43]">*</span>
                </label>
                <textarea
                  id="report-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Color, brand, stickers, or any identifying marks"
                  rows={3}
                  maxLength={500}
                  disabled={submitting}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94] resize-none"
                />
              </div>
            </div>

            {/* Found holding options */}
            {type === 'found' && (
              <div className="rounded-2xl bg-[#FCEEE9] p-4 space-y-3">
                <p className="text-sm font-medium text-[#5B2216]">
                  Is it with you or submitted somewhere?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHolding('with_me')}
                    disabled={submitting}
                    className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                      holding === 'with_me'
                        ? 'bg-[#DF755A] text-white shadow-sm'
                        : 'bg-white text-[#5B2216] hover:bg-white/80'
                    }`}
                  >
                    With me
                  </button>
                  <button
                    type="button"
                    onClick={() => setHolding('submitted')}
                    disabled={submitting}
                    className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                      holding === 'submitted'
                        ? 'bg-[#DF755A] text-white shadow-sm'
                        : 'bg-white text-[#5B2216] hover:bg-white/80'
                    }`}
                  >
                    Submitted somewhere
                  </button>
                </div>

                {holding === 'submitted' && (
                  <div className="grid sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label htmlFor="report-place" className="block text-xs font-medium text-[#5B2216] mb-1">
                        Place <span className="text-[#B34329]">*</span>
                      </label>
                      <input
                        id="report-place"
                        type="text"
                        value={place}
                        onChange={(e) => setPlace(e.target.value)}
                        placeholder="e.g., Security Desk"
                        disabled={submitting}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:outline-none focus:ring-2 focus:ring-[#DF755A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="report-dept" className="block text-xs font-medium text-[#5B2216] mb-1">
                        Department <span className="text-[#B34329]">*</span>
                      </label>
                      <input
                        id="report-dept"
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g., Main Gate Office"
                        disabled={submitting}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:outline-none focus:ring-2 focus:ring-[#DF755A]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Contact info */}
            <div className="space-y-3.5 pt-2 border-t border-black/5">
              <div className="rounded-2xl bg-[#EAF0F6] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#2F4E6E]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#4A6F94]" />
                <p>Your name, email, and phone number will be visible to logged-in students.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="report-name" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                    Your name <span className="text-[#C35D43]">*</span>
                  </label>
                  <input
                    id="report-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    disabled={submitting}
                    className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  />
                </div>
                <div>
                  <label htmlFor="report-email" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                    Email <span className="text-[#C35D43]">*</span>
                  </label>
                  <input
                    id="report-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu"
                    disabled={submitting}
                    className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="report-phone" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                    Phone <span className="text-[#6B7785] font-normal">(optional)</span>
                  </label>
                  <input
                    id="report-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10 digits"
                    disabled={submitting}
                    className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm tabular-nums text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  />
                </div>
                <div>
                  <label htmlFor="report-pin" className="block text-sm font-medium text-[#1E2A38] mb-1.5">
                    4-digit PIN <span className="text-[#C35D43]">*</span>
                  </label>
                  <input
                    id="report-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Used to mark returned"
                    disabled={submitting}
                    className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm tabular-nums text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
                  />
                </div>
              </div>
            </div>

            {/* Campus code at the end */}
            <div className="pt-2 border-t border-black/5">
              <label htmlFor="report-code" className="block text-sm font-medium text-[#1E2A38] mb-1.5 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#4A6F94]" />
                <span>Campus code</span>
                <span className="text-[#C35D43]">*</span>
              </label>
              <input
                id="report-code"
                type="password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter your department campus code"
                autoComplete="off"
                disabled={submitting}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F5F1] text-sm text-[#1E2A38] placeholder:text-[#8692A0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A6F94]"
              />
              <p className="text-xs text-[#6B7785] mt-1.5">
                Required only when submitting a new report.
              </p>
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#B34329] bg-[#FCEEE9] rounded-2xl px-4 py-3">
                {error}
              </p>
            )}
          </div>

          {/* Sticky submit footer */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-black/5 bg-white/90 shrink-0 pb-safe">
            <button
              type="submit"
              disabled={submitting || imageBusy}
              className={`w-full min-h-[48px] rounded-2xl text-white text-[15px] font-medium flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer ${
                type === 'found'
                  ? 'bg-[#DF755A] hover:bg-[#C35D43]'
                  : 'bg-[#4A6F94] hover:bg-[#3B5B7B]'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>{type === 'lost' ? 'Post lost item' : 'Post found item'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
