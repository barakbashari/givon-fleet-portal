import React from 'react';

interface LicensePlateProps {
  plateNumber: string;
  size?: 'sm' | 'md';
}

export const LicensePlate: React.FC<LicensePlateProps> = ({ plateNumber, size = 'md' }) => {
  const isSmall = size === 'sm';
  return (
    <div
      dir="ltr"
      className={`inline-flex shrink-0 items-stretch overflow-hidden whitespace-nowrap rounded-md border border-slate-900/25 bg-gradient-to-b from-[#FFDA29] to-[#F3C108] shadow-xs select-none ${
        isSmall ? 'h-6 text-[11px]' : 'h-7 text-[13px]'
      }`}
    >
      <div
        className={`flex flex-col items-center justify-center bg-[#0B4EA2] text-white font-bold leading-none ${
          isSmall ? 'px-1.5 text-[8px]' : 'px-1.5 text-[9px]'
        }`}
      >
        <span className="tracking-tight">IL</span>
      </div>
      <div
        className={`flex items-center justify-center font-mono font-extrabold tracking-wider text-slate-950 whitespace-nowrap ${
          isSmall ? 'px-2' : 'px-2.5'
        }`}
      >
        {plateNumber}
      </div>
    </div>
  );
};
