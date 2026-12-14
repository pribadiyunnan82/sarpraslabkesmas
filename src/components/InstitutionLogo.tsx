import React, { useState } from 'react';
import { BookOpen, Building2, Compass, ShieldCheck } from 'lucide-react';
import { LogoPreset } from '../types/sarpras';

interface InstitutionLogoProps {
  preset: LogoPreset;
  logoUrl?: string;
  institutionName?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const InstitutionLogo: React.FC<InstitutionLogoProps> = ({
  preset,
  logoUrl,
  institutionName = 'Sarpras OS',
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8'
      : size === 'lg'
        ? 'w-14 h-14'
        : 'w-10 h-10';

  const iconDims =
    size === 'sm'
      ? 'w-4 h-4'
      : size === 'lg'
        ? 'w-7 h-7'
        : 'w-5 h-5';

  if (preset === 'custom' && logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${institutionName}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white p-0.5 shrink-0`}
      />
    );
  }

  const Icon =
    preset === 'building'
      ? Building2
      : preset === 'book'
        ? BookOpen
        : preset === 'compass'
          ? Compass
          : ShieldCheck;

  return (
    <div
      className={`${dims} rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <Icon className={iconDims} />
    </div>
  );
};
