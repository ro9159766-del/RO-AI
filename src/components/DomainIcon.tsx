import {
  Award,
  BookOpen,
  Compass,
  FilePenLine,
  Globe2,
  Languages,
  Sprout,
  Store,
} from 'lucide-react';
import type { DomainModeId } from '../types/roai';

interface DomainIconProps {
  mode: DomainModeId;
  className?: string;
}

export function DomainIcon({ mode, className = 'w-4 h-4' }: DomainIconProps) {
  switch (mode) {
    case 'etudes':
      return <BookOpen className={className} />;
    case 'concours':
      return <Award className={className} />;
    case 'commerce':
      return <Store className={className} />;
    case 'redaction':
      return <FilePenLine className={className} />;
    case 'culture':
      return <Globe2 className={className} />;
    case 'agriculture':
      return <Sprout className={className} />;
    case 'langues':
      return <Languages className={className} />;
    case 'general':
    default:
      return <Compass className={className} />;
  }
}
