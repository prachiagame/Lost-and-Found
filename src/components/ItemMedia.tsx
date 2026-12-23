import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  CreditCard,
  KeyRound,
  Wallet,
  BookOpen,
  Shirt,
  Briefcase,
  Package,
} from 'lucide-react';
import { ItemType } from '../types';

export function CategoryIcon({
  category,
  className = 'w-8 h-8',
}: {
  category: string;
  className?: string;
}) {
  switch (category) {
    case 'Electronics':
      return <Smartphone className={className} />;
    case 'ID Card':
      return <CreditCard className={className} />;
    case 'Keys':
      return <KeyRound className={className} />;
    case 'Wallet':
      return <Wallet className={className} />;
    case 'Books':
      return <BookOpen className={className} />;
    case 'Clothing':
      return <Shirt className={className} />;
    case 'Bag':
      return <Briefcase className={className} />;
    default:
      return <Package className={className} />;
  }
}

interface ItemMediaProps {
  photo: string;
  title: string;
  category: string;
  type: ItemType;
  className?: string;
  iconClassName?: string;
  onClick?: () => void;
}

export const ItemMedia: React.FC<ItemMediaProps> = ({
  photo,
  title,
  category,
  type,
  className = 'w-full h-full',
  iconClassName = 'w-10 h-10',
  onClick,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photo]);

  const showImage = Boolean(photo && !failed);
  const bgClass =
    type === 'found'
      ? 'bg-gradient-to-br from-[#FCEEE9] via-[#F9E3DA] to-[#F4D5C9] text-[#B85940]'
      : 'bg-gradient-to-br from-[#EAF0F6] via-[#DDE7F1] to-[#CFE0EF] text-[#3F6386]';

  if (!showImage) {
    return (
      <div
        onClick={onClick}
        className={`${className} ${bgClass} flex flex-col items-center justify-center gap-2 select-none ${onClick ? 'cursor-pointer' : ''}`}
        role={onClick ? 'button' : undefined}
        aria-label={onClick ? `${title} placeholder` : undefined}
      >
        <CategoryIcon category={category} className={iconClassName} />
        <span className="text-[11px] font-medium opacity-80">{category || 'Item'}</span>
      </div>
    );
  }

  return (
    <img
      src={photo}
      alt={title}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      onClick={onClick}
      className={`${className} object-cover ${onClick ? 'cursor-zoom-in' : ''}`}
    />
  );
};
