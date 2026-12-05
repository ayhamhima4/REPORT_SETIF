import { Bus, Construction, Droplets, Lightbulb } from 'lucide-react';
import type { ReportCategory, ReportStatus } from '../shared/setifData';

export function CategoryIcon({
  category,
  className = 'w-4 h-4',
}: {
  category: ReportCategory;
  className?: string;
}) {
  switch (category) {
    case 'pothole':
      return <Construction className={className} aria-hidden="true" />;
    case 'streetlight':
      return <Lightbulb className={className} aria-hidden="true" />;
    case 'transport':
      return <Bus className={className} aria-hidden="true" />;
    case 'water_leak':
      return <Droplets className={className} aria-hidden="true" />;
  }
}

export function getPriorityStyle(severity: number, status: ReportStatus): {
  label: string;
  markerBg: string;
  markerBorder: string;
  textClass: string;
  dotColor: string;
} {
  if (status === 'تصلح') {
    return {
      label: 'مُصلح',
      markerBg: '#16A34A',
      markerBorder: '#14532D',
      textClass: 'text-emerald-700',
      dotColor: '#16A34A',
    };
  }
  if (severity >= 5) {
    return {
      label: 'حرج جداً',
      markerBg: '#DC2626',
      markerBorder: '#7F1D1D',
      textClass: 'text-red-700',
      dotColor: '#DC2626',
    };
  }
  if (severity === 4) {
    return {
      label: 'عالي الأولوية',
      markerBg: '#EA580C',
      markerBorder: '#7C2D12',
      textClass: 'text-orange-700',
      dotColor: '#EA580C',
    };
  }
  if (severity === 3) {
    return {
      label: 'متوسط',
      markerBg: '#D97706',
      markerBorder: '#78350F',
      textClass: 'text-amber-700',
      dotColor: '#D97706',
    };
  }
  return {
    label: 'عادي',
    markerBg: '#0F766E',
    markerBorder: '#134E4A',
    textClass: 'text-teal-700',
    dotColor: '#0F766E',
  };
}
