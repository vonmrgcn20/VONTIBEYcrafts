import { Timestamp } from 'firebase/firestore';

export type ProductCategory = 'pin' | 'sticker' | 'keychain' | 'trinket';
export type SubmissionType = 'design_upload' | 'recommendation';
export type PlatingFinish =
  | 'gold'
  | 'silver'
  | 'rose_gold'
  | 'black_nickel'
  | 'matte_vinyl'
  | 'clear_acrylic'
  | 'antique_brass';
export type BadgeShape = 'die_cut' | 'round' | 'heart' | 'shield' | 'star' | 'cloud';
export type MotifId =
  | 'cat'
  | 'frog'
  | 'moon'
  | 'flower'
  | 'tea'
  | 'mushroom'
  | 'fish'
  | 'strawberry'
  | 'sun'
  | 'heart'
  | 'star'
  | 'spark';
export type SubmissionStatus = 'open' | 'in_review' | 'selected';

// Verbatim validation boundaries synced with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  TITLE_MIN: 3,
  TITLE_MAX: 80,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 600,
  COMMENT_MIN: 2,
  COMMENT_MAX: 500,
  IMAGE_URL_MAX: 160000,
} as const;

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
export const SAFE_IMAGE_URL_PATTERN =
  /^(|\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)|https:\/\/[^\s"<>]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;

export const SAFE_PRODUCT_IMAGE_URL_PATTERN =
  /^(|\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)|\/assets\/aistudio\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)|https:\/\/[^\s"<>]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;

export const PRODUCT_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 80,
  AVAILABILITY_MIN: 1,
  AVAILABILITY_MAX: 40,
  DIMENSIONS_MAX: 60,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 500,
  VARIANT_MAX_LEN: 40,
  VARIANTS_MAX: 6,
  PRICE_MIN: 0,
  PRICE_MAX: 1000000,
} as const;

export const FREE_SHIPPING_THRESHOLD_PHP = 1500;

export function formatPeso(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₱${safe.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const ADMIN_EMAILS = [
  'jesummargacinio@gmail.com',
  'margaciniojesu@gmail.com',
  'vhonmar12345@gmail.com',
  'marvhonmargacinioln@gmail.com',
] as const;

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (ADMIN_EMAILS as readonly string[]).includes(email.toLowerCase());
}

export interface Submission {
  id: string;
  title: string;
  description: string;
  category: ProductCategory;
  submissionType: SubmissionType;
  plating: PlatingFinish;
  badgeShape: BadgeShape;
  accentColor: string;
  motif: MotifId;
  imageUrl: string;
  authorId: string;
  authorName: string;
  status: SubmissionStatus;
  visibility: 'public';
  voteCount: number;
  commentCount: number;
  lastCommentId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  isExample?: boolean;
}

export interface SubmissionInput {
  title: string;
  description: string;
  category: ProductCategory;
  submissionType: SubmissionType;
  plating: PlatingFinish;
  badgeShape: BadgeShape;
  accentColor: string;
  motif: MotifId;
  imageUrl: string;
}

export interface SubmissionComment {
  id: string;
  submissionId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Timestamp | null;
}

export type ProductVisibility = 'public' | 'hidden';

export interface ShopItem {
  id: string;
  name: string;
  category: ProductCategory;
  categoryLabel: string;
  price: number;
  availabilityLabel: string;
  imageUrl: string;
  description: string;
  variants: string[];
  dimensions: string;
  visibility?: ProductVisibility;
  sortOrder?: number;
  isStarter?: boolean;
}

export interface ProductInput {
  name: string;
  category: ProductCategory;
  price: number;
  availabilityLabel: string;
  dimensions: string;
  description: string;
  imageUrl: string;
  variants: string[];
  visibility: ProductVisibility;
  sortOrder: number;
}

export interface BagItem {
  itemId: string;
  name: string;
  variant: string;
  price: number;
  imageUrl: string;
  quantity: number;
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  pin: 'Enamel Pin',
  sticker: 'Sticker',
  keychain: 'Keychain',
  trinket: 'Trinket',
};

export const CATEGORY_PLURAL_LABELS: Record<ProductCategory, string> = {
  pin: 'Pins',
  sticker: 'Stickers',
  keychain: 'Keychains',
  trinket: 'Trinkets',
};

export const PLATING_LABELS: Record<PlatingFinish, string> = {
  gold: 'Gold plating',
  silver: 'Silver plating',
  rose_gold: 'Rose gold',
  black_nickel: 'Black nickel',
  matte_vinyl: 'Matte vinyl',
  clear_acrylic: 'Clear acrylic',
  antique_brass: 'Antique brass',
};

export const SHAPE_LABELS: Record<BadgeShape, string> = {
  die_cut: 'Die-cut',
  round: 'Round badge',
  heart: 'Heart',
  shield: 'Shield',
  star: 'Star',
  cloud: 'Cloud',
};

export const STATUS_LABELS: Record<SubmissionStatus, string> = {
  open: 'Open for votes',
  in_review: 'In review',
  selected: 'Selected for drop',
};

export const ACCENT_SWATCHES = [
  { label: 'Dark Red', hex: '#8b1e24' },
  { label: 'Charcoal', hex: '#38383a' },
  { label: 'Crimson', hex: '#a1252c' },
  { label: 'Forest', hex: '#1f5238' },
  { label: 'Amber', hex: '#9a5b13' },
  { label: 'Slate', hex: '#4b5563' },
  { label: 'Burgundy', hex: '#5f1419' },
  { label: 'Teal', hex: '#185c57' },
] as const;

export const MOTIF_OPTIONS: { id: MotifId; label: string }[] = [
  { id: 'cat', label: 'Cat' },
  { id: 'frog', label: 'Frog' },
  { id: 'moon', label: 'Moon' },
  { id: 'flower', label: 'Botanical' },
  { id: 'tea', label: 'Teacup' },
  { id: 'mushroom', label: 'Mushroom' },
  { id: 'fish', label: 'Koi' },
  { id: 'strawberry', label: 'Berry' },
  { id: 'sun', label: 'Sun' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'spark', label: 'Spark' },
];
