import type { StructuredAddress } from '../lib/address';

export type Readiness = 'ready' | 'half' | 'custom';
export type Category = 'cakes' | 'snacks' | 'brownies' | 'hampers';
export type Dietary = 'eggless' | 'egg';

export interface ProductVariant {
  label: string;
  price: number;
  /** Stock toggle. Missing means in stock (older saved products). */
  inStock?: boolean;
}

export interface Product {
  id: string;
  name: string;
  bakerId: string;
  vendor: string;
  city: string;
  category: Category;
  emoji: string;
  tint: string;
  /** Uploaded product photos (data URLs). The first photo is the cover. */
  images: string[];
  description: string;
  variants: ProductVariant[];
  /** Lowest variant price, used for cards and "from" pricing. */
  price: number;
  leadTimeHours: number;
  readiness: Readiness;
  dietary: Dietary;
  ingredients: string[];
  customizationAvailable: boolean;
  customizationNote: string;
  allergens: string[];
  shelfLife: string;
  /** Fragile items are packed with extra care. */
  fragile: boolean;
  /** True while the seller is waiting for Admin FSSAI approval (draft). */
  pendingFssai?: boolean;
  rating: number;
  reviewCount: number;
}

export interface Baker {
  id: string;
  name: string;
  ownerName: string;
  city: string;
  locality: string;
  address: string;
  /** Structured kitchen address (house, street, landmark, post office, city, PIN). */
  addressParts?: StructuredAddress;
  fssai: string;
  upiId: string;
  lat: number;
  lng: number;
  bio: string;
  specialty: string;
  avatarEmoji: string;
  avatarImage?: string;
  coverTint: string;
  open: boolean;
  rating: number;
  reviewCount: number;
  avgPrepHours: number;
  fssaiVerified: boolean;
}

export const MENU_CATEGORIES: { id: Category; label: string }[] = [
  { id: 'cakes', label: 'Custom Cakes' },
  { id: 'snacks', label: 'Tea-Time Snacks' },
  { id: 'brownies', label: 'Brownies & Desserts' },
  { id: 'hampers', label: 'Festive Hampers' },
];

export const CATEGORY_LABEL: Record<Category, string> = {
  cakes: 'Custom Cakes',
  snacks: 'Tea-Time Snacks',
  brownies: 'Brownies & Desserts',
  hampers: 'Festive Hampers',
};

export const READINESS_META: Record<
  Readiness,
  { label: string; short: string; pill: string; blurb: string }
> = {
  ready: {
    label: 'Ready to Deliver',
    short: 'Ready to Deliver',
    pill: 'bg-sage-soft text-sage',
    blurb: 'Pre-made and packed. Fast dispatch.',
  },
  half: {
    label: 'Half-Ready',
    short: 'Half-Ready',
    pill: 'bg-honey-soft text-honey',
    blurb: 'Semi-baked bases, snack mixes and DIY kits.',
  },
  custom: {
    label: 'Customized',
    short: 'Customized',
    pill: 'bg-brand-soft text-brand',
    blurb: 'Made to order with your message and design.',
  },
};

export const ALLERGENS = ['Dairy', 'Nuts', 'Gluten', 'Eggs', 'Soy'] as const;

export const CATEGORY_EMOJI: Record<Category, string> = {
  cakes: '🍰',
  snacks: '🥨',
  brownies: '🍫',
  hampers: '🎁',
};

export const CATEGORY_TINT: Record<Category, string> = {
  cakes: 'from-[#fbeae4] to-[#f6d9cd]',
  snacks: 'from-[#fcf0df] to-[#f5dcb8]',
  brownies: 'from-[#f1e4da] to-[#e2c8b6]',
  hampers: 'from-[#efe9f5] to-[#ddd0ea]',
};

export function formatRupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

/** Human-friendly preparation time: "30 Minutes", "4 Hours", "2 Days". */
export function formatPrepTime(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '—';
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes < 60) return `${totalMinutes} Minutes`;
  if (hours < 24) {
    const rounded = Math.round(hours * 10) / 10;
    return `${rounded} Hour${rounded === 1 ? '' : 's'}`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} Day${days === 1 ? '' : 's'}`;
}

/** "24 Hours Notice" for custom items, "4 Hours" for ready stock. */
export function formatLeadTime(hours: number, readiness?: Readiness): string {
  const base = formatPrepTime(hours);
  return readiness === 'custom' ? `${base} Notice` : base;
}

export const BAKERS: Baker[] = [
  {
    id: 'meera',
    name: 'Meera’s Home Kitchen',
    ownerName: 'Meera Nair',
    city: 'Kasaragod',
    locality: 'Kottachery',
    address: 'Kottachery Road, Kasaragod, Kerala 671315',
    fssai: '12345678901234',
    upiId: 'meera.kitchen@okhdfcbank',
    lat: 12.5005,
    lng: 74.9905,
    bio: 'Small-batch cakes baked to order in my home kitchen, with pure ghee, local spices and lots of patience.',
    specialty: 'Custom cakes · Tea-time bakes',
    avatarEmoji: '🧁',
    coverTint: 'from-[#3b231a] via-[#7a3b23] to-[#e86f4b]',
    open: true,
    rating: 4.8,
    reviewCount: 124,
    avgPrepHours: 18,
    fssaiVerified: true,
  },
  {
    id: 'ritu',
    name: 'Oven Tales by Ritu',
    ownerName: 'Ritu Sharma',
    city: 'Kasaragod',
    locality: 'Thalangara',
    address: 'Thalangara, Kasaragod, Kerala 671122',
    fssai: '22345678901234',
    upiId: 'oventales@ybl',
    lat: 12.4875,
    lng: 74.982,
    bio: 'Chocolate-first desserts, baked fresh in small batches. Known for the dark cocoa truffle loaf.',
    specialty: 'Brownies · Chocolate loaves',
    avatarEmoji: '🍫',
    coverTint: 'from-[#2b1a14] via-[#5a2f21] to-[#b9552f]',
    open: true,
    rating: 4.7,
    reviewCount: 86,
    avgPrepHours: 8,
    fssaiVerified: true,
  },
  {
    id: 'amma',
    name: 'Amma’s Snack Corner',
    ownerName: 'Lakshmi Menon',
    city: 'Kanhangad',
    locality: 'Achikanam',
    address: 'Achikanam, Kanhangad, Kerala 671531',
    fssai: '32345678901234',
    upiId: 'ammasnacks@oksbi',
    lat: 12.3085,
    lng: 75.091,
    bio: 'Traditional Kerala tea-time snacks fried in small batches, the way Amma made them.',
    specialty: 'Festive snacks · Namkeen',
    avatarEmoji: '🥨',
    coverTint: 'from-[#3b231a] via-[#7c4a1f] to-[#e08e26]',
    open: true,
    rating: 4.6,
    reviewCount: 58,
    avgPrepHours: 12,
    fssaiVerified: true,
  },
  {
    id: 'shreeji',
    name: 'Shreeji Mithai Ghar',
    ownerName: 'Paresh Patel',
    city: 'Kasaragod',
    locality: 'Chengala',
    address: 'Chengala, Kasaragod, Kerala 671541',
    fssai: '42345678901234',
    upiId: 'shreejimithai@paytm',
    lat: 12.535,
    lng: 75.02,
    bio: 'Slow-cooked khoya sweets and DIY mithai kits with saffron and roasted cashew.',
    specialty: 'Mithai · DIY sweet kits',
    avatarEmoji: '🍬',
    coverTint: 'from-[#38200f] via-[#8a5a1c] to-[#e0b04a]',
    open: true,
    rating: 4.7,
    reviewCount: 64,
    avgPrepHours: 9,
    fssaiVerified: true,
  },
  {
    id: 'cookie-jar',
    name: 'The Cookie Jar',
    ownerName: 'Anjali Rao',
    city: 'Bekal',
    locality: 'Bekal',
    address: 'Bekal Fort Road, Bekal, Kerala 671316',
    fssai: '52345678901234',
    upiId: 'thecookiejar@axl',
    lat: 12.3947,
    lng: 75.0344,
    bio: 'Ghee-rich cookies and tea-time jars, baked every morning in Bekal.',
    specialty: 'Cookies · Tea-time jars',
    avatarEmoji: '🍪',
    coverTint: 'from-[#3a2618] via-[#7a5a2e] to-[#d9a75a]',
    open: true,
    rating: 4.9,
    reviewCount: 91,
    avgPrepHours: 8,
    fssaiVerified: true,
  },
  {
    id: 'ghee-grace',
    name: 'Ghee & Grace',
    ownerName: 'Suresh Kumar',
    city: 'Payyanur',
    locality: 'Payyanur',
    address: 'Payyanur, Kerala 670307',
    fssai: '62345678901234',
    upiId: 'gheeandgrace@ibl',
    lat: 12.099,
    lng: 75.194,
    bio: 'Ghee-forward sweets and half-ready bases for festive gifting.',
    specialty: 'Ghee sweets · Gift boxes',
    avatarEmoji: '🧈',
    coverTint: 'from-[#3b2a10] via-[#8a6a1f] to-[#e0b64a]',
    open: true,
    rating: 4.5,
    reviewCount: 37,
    avgPrepHours: 12,
    fssaiVerified: true,
  },
];

export const PRODUCTS: Product[] = [
  {
    id: 'p1',
    name: 'Rose & Pistachio Tea Cake',
    bakerId: 'meera',
    vendor: 'Meera’s Home Kitchen',
    city: 'Kasaragod',
    category: 'cakes',
    emoji: '🍰',
    tint: 'from-[#fbeae4] to-[#f6d9cd]',
    images: [],
    description:
      'Soft cardamom sponge soaked in Kashmiri rose syrup, finished with roasted pistachio and dried rose petals. Baked fresh after you order.',
    variants: [
      { label: '500g', price: 649 },
      { label: '1kg', price: 1199 },
    ],
    price: 649,
    leadTimeHours: 24,
    readiness: 'custom',
    dietary: 'egg',
    ingredients: ['Pure Cow Ghee', 'Farm-Fresh Eggs', 'Kashmiri Rose Syrup', 'Roasted Pistachios'],
    customizationAvailable: true,
    customizationNote:
      'Tell us the occasion, cake message, flavour and any reference design. We confirm before baking.',
    allergens: ['Dairy', 'Nuts', 'Gluten', 'Eggs'],
    shelfLife: 'Best within 3 days; refrigerate at 4°C. Bring to room temperature 20 minutes before serving.',
    fragile: false,
    rating: 4.8,
    reviewCount: 42,
  },
  {
    id: 'p2',
    name: 'Dark Cocoa Truffle Loaf',
    bakerId: 'ritu',
    vendor: 'Oven Tales by Ritu',
    city: 'Kasaragod',
    category: 'cakes',
    emoji: '🍫',
    tint: 'from-[#f1e4da] to-[#e2c8b6]',
    images: [],
    description:
      'Rich 70% cocoa loaf with a silky Belgian couverture ganache centre. A tea-time favourite, ready to slice.',
    variants: [
      { label: '500g', price: 799 },
      { label: '1kg', price: 1499 },
    ],
    price: 799,
    leadTimeHours: 4,
    readiness: 'ready',
    dietary: 'egg',
    ingredients: ['Belgian Couverture Chocolate', 'Dutch Cocoa', 'Fresh Cream', 'Cultured Butter'],
    customizationAvailable: true,
    customizationNote: 'Add a hand-written note or a name plaque. The loaf is glazed after you order.',
    allergens: ['Dairy', 'Gluten', 'Eggs', 'Soy'],
    shelfLife: 'Best within 5 days; refrigerate at 4°C. Slice with a warm knife.',
    fragile: false,
    rating: 4.7,
    reviewCount: 31,
  },
  {
    id: 'p3',
    name: 'Chakli & Ribbon Pakoda Box',
    bakerId: 'amma',
    vendor: 'Amma’s Snack Corner',
    city: 'Kanhangad',
    category: 'snacks',
    emoji: '🥨',
    tint: 'from-[#fcf0df] to-[#f5dcb8]',
    images: [],
    description:
      'Crisp festive mix of rice-flour chakli and ribbon pakoda, fried in small batches with curry leaf and sesame.',
    variants: [
      { label: '250g', price: 320 },
      { label: '500g', price: 620 },
    ],
    price: 320,
    leadTimeHours: 12,
    readiness: 'ready',
    dietary: 'eggless',
    ingredients: ['Rice Flour', 'Roasted Gram', 'Cold-Pressed Groundnut Oil', 'Sesame Seeds'],
    customizationAvailable: false,
    customizationNote: '',
    allergens: [],
    shelfLife: 'Best within 15 days in an airtight container. Keep away from sunlight.',
    fragile: false,
    rating: 4.6,
    reviewCount: 58,
  },
  {
    id: 'p4',
    name: 'Kaju Khoya Barfi Base (Half-Ready)',
    bakerId: 'shreeji',
    vendor: 'Shreeji Mithai Ghar',
    city: 'Kasaragod',
    category: 'snacks',
    emoji: '🍬',
    tint: 'from-[#fdf3e3] to-[#f7e2c0]',
    images: [],
    description:
      'Slow-cooked khoya and roasted cashew base with saffron. Set it at home in 15 minutes and cut into barfi squares.',
    variants: [
      { label: '250g', price: 480 },
      { label: '500g', price: 920 },
    ],
    price: 480,
    leadTimeHours: 6,
    readiness: 'half',
    dietary: 'eggless',
    ingredients: ['Slow-Cooked Khoya', 'Roasted Cashew', 'Kashmiri Saffron', 'Organic Sugar'],
    customizationAvailable: false,
    customizationNote: '',
    allergens: ['Dairy', 'Nuts'],
    shelfLife: 'Use within 2 days; refrigerate the base. Set at home and cut into squares.',
    fragile: false,
    rating: 4.7,
    reviewCount: 28,
  },
  {
    id: 'p5',
    name: 'Butter Jeera Cookies',
    bakerId: 'cookie-jar',
    vendor: 'The Cookie Jar',
    city: 'Bekal',
    category: 'snacks',
    emoji: '🍪',
    tint: 'from-[#f7efe3] to-[#ead8bd]',
    images: [],
    description:
      'Flaky, ghee-rich cookies with toasted cumin and a pinch of rock salt. Baked fresh every morning.',
    variants: [
      { label: 'Box of 12', price: 260 },
      { label: 'Box of 24', price: 480 },
    ],
    price: 260,
    leadTimeHours: 8,
    readiness: 'ready',
    dietary: 'eggless',
    ingredients: ['Wheat Flour', 'Pure Cow Ghee', 'Toasted Cumin', 'Rock Salt'],
    customizationAvailable: false,
    customizationNote: '',
    allergens: ['Gluten', 'Dairy'],
    shelfLife: 'Best within 10 days in an airtight container.',
    fragile: false,
    rating: 4.9,
    reviewCount: 77,
  },
  {
    id: 'p6',
    name: 'Mysore Pak Ghee Base (Half-Ready)',
    bakerId: 'ghee-grace',
    vendor: 'Ghee & Grace',
    city: 'Payyanur',
    category: 'snacks',
    emoji: '🧈',
    tint: 'from-[#fcf1dd] to-[#f4d9a9]',
    images: [],
    description:
      'Semi-set desi ghee and gram flour base in a glass jar. Finish on the stove for 8 minutes for melt-in-mouth pieces.',
    variants: [
      { label: '250g', price: 380 },
      { label: '500g', price: 720 },
    ],
    price: 380,
    leadTimeHours: 10,
    readiness: 'half',
    dietary: 'eggless',
    ingredients: ['Pure Desi Ghee', 'Besan', 'Organic Jaggery', 'Green Cardamom'],
    customizationAvailable: false,
    customizationNote: '',
    allergens: ['Dairy'],
    shelfLife: 'Best within 5 days in an airtight container; refrigerate after opening.',
    fragile: true,
    rating: 4.5,
    reviewCount: 37,
  },
];

export const SAMPLE_ORDERS = [
  {
    id: 'HB-2401',
    status: 'baking' as const,
    placedOn: '22 Dec 2026',
    items: [{ name: 'Rose & Pistachio Tea Cake', qty: 1, price: 649, variant: '500g' }],
    vendor: 'Meera’s Home Kitchen',
    total: 649,
    leadTime: 'Baking now · ready in about 24 hrs',
    payMode: 'Direct UPI',
  },
  {
    id: 'HB-2387',
    status: 'delivered' as const,
    placedOn: '15 Dec 2026',
    items: [
      { name: 'Butter Jeera Cookies', qty: 2, price: 260, variant: 'Box of 12' },
      { name: 'Chakli & Ribbon Pakoda Box', qty: 1, price: 320, variant: '250g' },
    ],
    vendor: 'The Cookie Jar, Amma’s Snack Corner',
    total: 840,
    leadTime: 'Delivered on 16 Dec',
    payMode: 'Direct UPI',
  },
];
