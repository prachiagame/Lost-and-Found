import React from 'react';

interface BrandMarkProps {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'dark', size = 'md' }) => {
  const colorClass = tone === 'light' ? 'text-white' : 'text-[#1E2A38]';
  const ampClass = tone === 'light' ? 'text-[#FAD6CB]' : 'text-[#DF755A]';
  const sizeClasses =
    size === 'sm'
      ? 'text-[15px] leading-[1.02]'
      : size === 'lg'
        ? 'text-[30px] leading-[0.98]'
        : 'text-[20px] leading-[1.0]';

  return (
    <span className={`inline-flex flex-col font-bold tracking-[-0.02em] select-none ${colorClass} ${sizeClasses}`}>
      <span>Lost</span>
      <span className="whitespace-nowrap">
        <span className={ampClass}>&amp;</span> Found
      </span>
    </span>
  );
};
