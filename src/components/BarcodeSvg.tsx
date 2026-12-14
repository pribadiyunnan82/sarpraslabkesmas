import React from 'react';
import { generateBarcodeBars } from '../utils/formatters';

interface BarcodeSvgProps {
  code: string;
  height?: number;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  code,
  height = 38,
  className = '',
}) => {
  const bars = generateBarcodeBars(code);
  let xCursor = 0;
  const elements: React.ReactNode[] = [];

  bars.forEach((width, idx) => {
    const isBar = idx % 2 === 0;
    if (isBar) {
      elements.push(
        <rect
          key={idx}
          x={xCursor}
          y={0}
          width={width * 1.5}
          height={height}
          fill="currentColor"
        />
      );
    }
    xCursor += width * 1.5;
  });

  return (
    <svg
      viewBox={`0 0 ${Math.max(xCursor, 60)} ${height}`}
      className={`text-slate-900 ${className}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Barcode ${code}`}
    >
      {elements}
    </svg>
  );
};
