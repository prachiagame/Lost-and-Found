import React from 'react';
import { Heart, MessageCircle, Share2, ArrowUpRight, MapPin, CheckCircle2 } from 'lucide-react';
import { Item } from '../types';
import { ItemMedia } from './ItemMedia';
import { timeAgo } from '../lib/helpers';

interface ItemCardProps {
  item: Item;
  likeBusy: boolean;
  onLike: (item: Item) => void;
  onComment: (item: Item) => void;
  onShare: (item: Item) => void;
  onOpenDetails: (item: Item) => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({
  item,
  likeBusy,
  onLike,
  onComment,
  onShare,
  onOpenDetails,
}) => {
  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';

  return (
    <article className="bg-white rounded-[24px] overflow-hidden shadow-[0_12px_32px_-12px_rgba(30,42,56,0.1)] hover:shadow-[0_16px_36px_-12px_rgba(30,42,56,0.14)] transition-shadow flex flex-col min-w-0">
      <button
        type="button"
        onClick={() => onOpenDetails(item)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEAE4] text-left block focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4A6F94] cursor-pointer"
        aria-label={`Open details for ${item.title}`}
      >
        <ItemMedia
          photo={item.photo}
          title={item.title}
          category={item.category}
          type={item.type}
          className="w-full h-full transition-transform duration-300 hover:scale-[1.03]"
          iconClassName="w-11 h-11"
        />
        <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between gap-2 pointer-events-none">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold shadow-sm whitespace-nowrap ${
              isFound
                ? 'bg-[#DF755A] text-white'
                : 'bg-[#4A6F94] text-white'
            }`}
          >
            {isFound ? 'Found' : 'Lost'}
          </span>
          {isReturned && (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#2C7A58] text-white shadow-sm inline-flex items-center gap-1 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Returned
            </span>
          )}
        </div>
      </button>

      <div className="p-4 flex flex-col flex-1 min-w-0">
        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          className="text-left group cursor-pointer focus:outline-none min-w-0"
        >
          <h3 className="text-[16px] font-semibold text-[#1E2A38] leading-snug line-clamp-1 group-hover:text-[#4A6F94] transition-colors">
            {item.title}
          </h3>
        </button>

        <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#5A6776] min-w-0">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-[#4A6F94]" />
          <span className="truncate">{item.location}</span>
          <span aria-hidden="true" className="shrink-0">·</span>
          <span className="whitespace-nowrap shrink-0">{timeAgo(item.createdAt) || item.date}</span>
        </div>

        <p className="mt-1 text-xs text-[#6B7785] truncate">{item.category}</p>

        <div className="mt-auto pt-3 border-t border-black/5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5 min-w-0">
            <button
              type="button"
              onClick={() => onLike(item)}
              disabled={likeBusy}
              aria-pressed={item.liked}
              aria-label={item.liked ? `Unlike ${item.title}` : `Like ${item.title}`}
              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                item.liked
                  ? 'text-[#C35D43] bg-[#FCEEE9]'
                  : 'text-[#5A6776] hover:bg-[#F6F5F1] hover:text-[#1E2A38]'
              }`}
            >
              <Heart className={`w-4 h-4 shrink-0 ${item.liked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{item.likes}</span>
            </button>

            <button
              type="button"
              onClick={() => onComment(item)}
              aria-label={`Comments on ${item.title}`}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#5A6776] hover:bg-[#F6F5F1] hover:text-[#1E2A38] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">{item.comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => onShare(item)}
              aria-label={`Share ${item.title}`}
              className="min-h-[44px] min-w-[44px] px-2 rounded-xl inline-flex items-center justify-center text-[#5A6776] hover:bg-[#F6F5F1] hover:text-[#1E2A38] transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenDetails(item)}
            className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-semibold text-[#4A6F94] hover:bg-[#EAF0F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Details</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
