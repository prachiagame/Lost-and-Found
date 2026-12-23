import React from 'react';

export const FeedCardSkeleton: React.FC = () => (
  <div className="bg-white rounded-[24px] overflow-hidden shadow-[0_8px_24px_-8px_rgba(30,42,56,0.06)]">
    <div className="aspect-[4/3] w-full skeleton" />
    <div className="p-4 space-y-3">
      <div className="h-5 w-3/4 rounded-lg skeleton" />
      <div className="h-4 w-1/2 rounded-lg skeleton" />
      <div className="pt-2 border-t border-black/5 flex gap-2">
        <div className="h-10 flex-1 rounded-xl skeleton" />
        <div className="h-10 flex-1 rounded-xl skeleton" />
        <div className="h-10 flex-1 rounded-xl skeleton" />
      </div>
    </div>
  </div>
);

export const LatestStripSkeleton: React.FC = () => (
  <div className="flex gap-3 overflow-hidden">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="w-[128px] shrink-0 space-y-2">
        <div className="w-[128px] h-[92px] rounded-2xl skeleton" />
        <div className="h-3.5 w-4/5 rounded skeleton" />
      </div>
    ))}
  </div>
);

export const AdminRowSkeleton: React.FC = () => (
  <div className="bg-white rounded-[24px] p-4 flex gap-4 shadow-[0_8px_24px_-8px_rgba(30,42,56,0.05)]">
    <div className="w-20 h-20 rounded-2xl skeleton shrink-0" />
    <div className="flex-1 space-y-2.5 min-w-0">
      <div className="h-5 w-2/3 rounded skeleton" />
      <div className="h-4 w-1/2 rounded skeleton" />
      <div className="h-9 w-full max-w-xs rounded-xl skeleton" />
    </div>
  </div>
);
