import {
  ArrowUpDownIcon,
  EyeOffIcon,
  FileImageIcon,
  FileOutputIcon,
  FilePlusIcon,
  FileTextIcon,
  ImagesIcon,
  LayersIcon,
  LockIcon,
  type LucideProps,
  Minimize2Icon,
  RotateCwIcon,
  ScanTextIcon,
  ScissorsIcon,
  SignatureIcon,
  SparklesIcon,
  StampIcon,
  TextCursorInputIcon,
  Trash2Icon,
  UnlockIcon,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { PdfToolIcon } from '@/lib/pdf/registry';

const ICONS: Record<PdfToolIcon, ComponentType<LucideProps>> = {
  layers: LayersIcon,
  scissors: ScissorsIcon,
  minimize: Minimize2Icon,
  image: FileImageIcon,
  'file-plus': FilePlusIcon,
  rotate: RotateCwIcon,
  reorder: ArrowUpDownIcon,
  trash: Trash2Icon,
  'file-output': FileOutputIcon,
  'file-text': FileTextIcon,
  images: ImagesIcon,
  lock: LockIcon,
  unlock: UnlockIcon,
  signature: SignatureIcon,
  form: TextCursorInputIcon,
  redact: EyeOffIcon,
  stamp: StampIcon,
  scan: ScanTextIcon,
  sparkles: SparklesIcon,
};

export function ToolIcon({ icon, className }: { readonly icon: PdfToolIcon; readonly className?: string }) {
  const Icon = ICONS[icon];
  return <Icon className={className} aria-hidden="true" />;
}
