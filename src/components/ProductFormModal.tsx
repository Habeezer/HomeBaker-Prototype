import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { IonIcon } from '@ionic/react';
import {
  addOutline,
  chevronBackOutline,
  chevronForwardOutline,
  closeOutline,
  createOutline,
  cubeOutline,
  imageOutline,
  layersOutline,
  trashOutline,
} from 'ionicons/icons';
import { useCatalog } from '../context/CatalogContext';
import {
  ALLERGENS,
  CATEGORY_EMOJI,
  CATEGORY_TINT,
  MENU_CATEGORIES,
  type Category,
  type Dietary,
  type Product,
  type Readiness,
} from '../data/catalog';
import { uploadProductImage } from '../lib/image';

type PrepUnit = 'minutes' | 'hours' | 'days';

const PREP_UNITS: { id: PrepUnit; label: string }[] = [
  { id: 'minutes', label: 'Minutes' },
  { id: 'hours', label: 'Hours' },
  { id: 'days', label: 'Days' },
];

const READINESS_CARDS: { id: Readiness; title: string; desc: string; icon: string }[] = [
  {
    id: 'ready',
    title: 'Ready to Deliver',
    desc: 'Pre-made and packed. Fast dispatch.',
    icon: cubeOutline,
  },
  {
    id: 'half',
    title: 'Half-Ready',
    desc: 'Semi-baked bases, marinated snacks, DIY cake kits.',
    icon: layersOutline,
  },
  {
    id: 'custom',
    title: 'Customized Product',
    desc: 'Made-to-order cakes and hampers with custom notes.',
    icon: createOutline,
  },
];

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function hoursToPrep(hours: number): { value: number; unit: PrepUnit } {
  if (hours < 1) return { value: Math.max(1, Math.round(hours * 60)), unit: 'minutes' };
  if (hours >= 24 && hours % 24 === 0) return { value: hours / 24, unit: 'days' };
  return { value: Math.round(hours * 10) / 10, unit: 'hours' };
}

function prepToHours(value: number, unit: PrepUnit): number {
  if (unit === 'minutes') return value / 60;
  if (unit === 'days') return value * 24;
  return value;
}

interface ProductFormModalProps {
  product: Product | null;
  bakerId: string;
  vendorName: string;
  city: string;
  /** Render the publisher inline inside a page section instead of a modal. */
  inline?: boolean;
  /** True while the seller waits for Admin FSSAI approval: saves as a draft. */
  pendingApproval?: boolean;
  onClose: () => void;
  onSaved: (product: Product) => void;
}

export default function ProductFormModal({
  product,
  bakerId,
  vendorName,
  city,
  inline = false,
  pendingApproval = false,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { addProduct, updateProduct } = useCatalog();
  const initialPrep = hoursToPrep(product?.leadTimeHours ?? 4);

  const [name, setName] = useState(product?.name ?? '');
  const [category, setCategory] = useState<Category>(product?.category ?? 'cakes');
  const [description, setDescription] = useState(product?.description ?? '');
  const [readiness, setReadiness] = useState<Readiness>(product?.readiness ?? 'ready');
  const [variants, setVariants] = useState<{ label: string; price: string; inStock: boolean }[]>(
    product
      ? product.variants.map((variant) => ({
          label: variant.label,
          price: String(variant.price),
          inStock: variant.inStock !== false,
        }))
      : [{ label: '500g', price: '', inStock: true }],
  );
  const [prepValue, setPrepValue] = useState(String(initialPrep.value));
  const [prepUnit, setPrepUnit] = useState<PrepUnit>(initialPrep.unit);
  const [dietary, setDietary] = useState<Dietary>(product?.dietary ?? 'eggless');
  const [ingredients, setIngredients] = useState<string[]>(product?.ingredients ?? []);
  const [ingredientInput, setIngredientInput] = useState('');
  const [customizationAvailable, setCustomizationAvailable] = useState(
    product?.customizationAvailable ?? false,
  );
  const [customizationNote, setCustomizationNote] = useState(product?.customizationNote ?? '');
  const [allergens, setAllergens] = useState<string[]>(product?.allergens ?? []);
  const [shelfLife, setShelfLife] = useState(product?.shelfLife ?? '');
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addIngredient = (raw: string) => {
    const parts = raw
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setIngredients((prev) => Array.from(new Set([...prev, ...parts])).slice(0, 12));
    setIngredientInput('');
    setErrors((prev) => {
      const next = { ...prev };
      delete next.ingredients;
      return next;
    });
  };

  const handleIngredientKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addIngredient(ingredientInput);
    }
  };

  const removeIngredient = (value: string) => {
    setIngredients((prev) => prev.filter((item) => item !== value));
  };

  const toggleAllergen = (value: string) => {
    setAllergens((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const handleFileList = async (files: File[]) => {
    if (files.length === 0) return;
    setUploadError('');
    const room = MAX_PHOTOS - images.length;
    if (room <= 0) {
      setUploadError(`You can add up to ${MAX_PHOTOS} photos per product.`);
      return;
    }
    setUploading(true);
    try {
      const picked: File[] = [];
      for (const file of files.slice(0, room)) {
        const typeOk =
          /^image\/(jpeg|png|webp)$/.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
        if (!typeOk) {
          setUploadError(`${file.name} is not a JPG, PNG or WEBP image.`);
          continue;
        }
        if (file.size > MAX_PHOTO_BYTES) {
          setUploadError(`${file.name} is larger than 5 MB.`);
          continue;
        }
        picked.push(file);
      }
      if (picked.length === 0) return;
      const urls: string[] = [];
      for (const file of picked) {
        urls.push(await uploadProductImage(file));
      }
      setImages((prev) => [...prev, ...urls].slice(0, MAX_PHOTOS));
      if (files.length > room) {
        setUploadError(`Only ${room} more photo${room === 1 ? '' : 's'} could be added.`);
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not read one of the photos.');
    } finally {
      setUploading(false);
    }
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    void handleFileList(files);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    const files = Array.from(event.dataTransfer.files ?? []).filter((file) =>
      file.type.startsWith('image/'),
    );
    if (files.length === 0) {
      setUploadError('Drop image files only (JPG, PNG, WebP).');
      return;
    }
    void handleFileList(files);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
  };

  const makeCover = (index: number) => {
    if (index <= 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.splice(target, 0, picked);
      return next;
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};

    if (!name.trim()) next.name = 'Enter the product name buyers will see.';
    if (!description.trim()) next.description = 'Add a short description for the product page.';

    const cleanedVariants = variants
      .map((variant) => ({
        label: variant.label.trim(),
        price: Number(variant.price),
        inStock: variant.inStock,
      }))
      .filter((variant) => variant.label.length > 0 && Number.isFinite(variant.price));
    if (cleanedVariants.length === 0) {
      next.variants = 'Add at least one weight / volume option with a price.';
    } else if (variants.some((variant) => !variant.label.trim() || !(Number(variant.price) > 0))) {
      next.variants = 'Every variant needs a label and a price above ₹0.';
    }

    const prepNum = Number(prepValue);
    if (!Number.isFinite(prepNum) || prepNum <= 0) {
      next.prep = 'Enter a preparation time greater than 0.';
    }
    if (ingredients.length === 0) next.ingredients = 'Add at least one premium ingredient.';
    if (!shelfLife.trim()) next.shelfLife = 'Add shelf life and storage instructions.';

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const price = Math.min(...cleanedVariants.map((variant) => variant.price));
    const leadTimeHours = Math.max(1 / 60, Math.round(prepToHours(prepNum, prepUnit) * 100) / 100);

    const nextProduct: Product = {
      id: product?.id ?? `p-${Date.now().toString(36)}-${Math.floor(Math.random() * 10000)}`,
      name: name.trim(),
      bakerId,
      vendor: vendorName,
      city,
      category,
      emoji: product?.emoji ?? CATEGORY_EMOJI[category],
      tint: product?.tint ?? CATEGORY_TINT[category],
      images,
      description: description.trim(),
      variants: cleanedVariants,
      price,
      leadTimeHours,
      readiness,
      dietary,
      ingredients,
      customizationAvailable,
      customizationNote: customizationAvailable ? customizationNote.trim() : '',
      allergens,
      shelfLife: shelfLife.trim(),
      fragile: product?.fragile ?? false,
      pendingFssai: pendingApproval,
      rating: product?.rating ?? 0,
      reviewCount: product?.reviewCount ?? 0,
    };

    setErrors({});
    if (product) updateProduct(nextProduct);
    else addProduct(nextProduct);
    onSaved(nextProduct);
  };

  const form = (
      <form
        onSubmit={handleSubmit}
        noValidate
        onClick={(event) => event.stopPropagation()}
        className={
          inline
            ? 'relative flex w-full flex-col'
            : 'relative mx-auto flex min-h-dvh w-full max-w-3xl flex-col bg-surface sm:min-h-0 sm:rounded-3xl sm:border sm:border-line sm:shadow-warm-lg'
        }
      >
        <header
          className={
            inline
              ? 'flex items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-4 sm:px-6'
              : 'sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-4 backdrop-blur sm:rounded-t-3xl sm:px-6'
          }
        >
          <div>
            <span className="pill bg-brand-soft text-brand">
              {product ? 'Edit product' : 'Product Publisher'}
            </span>
            <h2 className="mt-1.5 font-heading text-xl font-extrabold text-cocoa">
              {product ? 'Edit Product' : 'Add New Product'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product form"
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-line bg-surface text-cocoa transition hover:text-brand"
          >
            <IonIcon icon={closeOutline} className="text-[20px]" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-4 px-4 py-5 sm:px-6">
          {/* Multi-photo uploader */}
          <section
            className={`card-warm p-4 transition ${
              dragActive ? 'border-brand ring-2 ring-brand/25' : ''
            }`}
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-heading text-sm font-extrabold text-cocoa">
                <IonIcon icon={imageOutline} className="text-[17px] text-brand" aria-hidden="true" />
                Section A · Multi-Photo Gallery
              </h3>
              <span className="text-[11px] text-taupe">
                {images.length}/{MAX_PHOTOS} · first photo is the cover
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {images.map((image, index) => (
                <div
                  key={`${index}-${image.slice(-14)}`}
                  className="relative aspect-square overflow-hidden rounded-xl border border-line bg-cream"
                >
                  <img
                    src={image}
                    alt={`Product photo ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {index === 0 && (
                    <span className="pill absolute left-1.5 top-1.5 bg-brand text-white">Cover</span>
                  )}
                  <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() => moveImage(index, -1)}
                          aria-label={`Move photo ${index + 1} earlier`}
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-surface/95 text-cocoa shadow-warm-sm transition hover:text-brand"
                        >
                          <IonIcon
                            icon={chevronBackOutline}
                            className="text-[13px]"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                      {index < images.length - 1 && (
                        <button
                          type="button"
                          onClick={() => moveImage(index, 1)}
                          aria-label={`Move photo ${index + 1} later`}
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-surface/95 text-cocoa shadow-warm-sm transition hover:text-brand"
                        >
                          <IonIcon
                            icon={chevronForwardOutline}
                            className="text-[13px]"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() => makeCover(index)}
                          className="cursor-pointer rounded-full bg-surface/95 px-2 py-1 font-heading text-[10px] font-bold text-cocoa shadow-warm-sm transition hover:text-brand"
                        >
                          Make cover
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-surface/95 text-berry shadow-warm-sm transition hover:bg-berry hover:text-white"
                    >
                      <IonIcon icon={closeOutline} className="text-[13px]" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}

              {images.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="grid aspect-square cursor-pointer place-items-center rounded-xl border border-dashed border-line bg-canvas text-center text-taupe transition hover:border-brand/50 hover:text-brand disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex flex-col items-center gap-1 px-2">
                    <IonIcon icon={imageOutline} className="text-[22px]" aria-hidden="true" />
                    <span className="font-heading text-[11px] font-bold">
                      {uploading ? 'Processing…' : 'Add photos'}
                    </span>
                  </span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFiles}
            />
            {uploadError && (
              <p role="alert" className="mt-2 text-xs font-medium text-berry">
                {uploadError}
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-taupe">
              {dragActive
                ? 'Drop the photos here to upload.'
                : 'Drag and drop up to 5 JPG, PNG or WEBP photos (5 MB each), or tap “Add photos”. Use the arrows to reorder, and “Make cover” to set the primary cover photo. Photos are resized and stored in this browser or Firebase Storage when configured.'}
            </p>
          </section>

          {/* Readiness type */}
          <section className="card-warm p-4">
            <h3 className="font-heading text-sm font-extrabold text-cocoa">
              Section B · Product Readiness Type
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {READINESS_CARDS.map((card) => {
                const active = readiness === card.id;
                return (
                  <label
                    key={card.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition ${
                      active
                        ? 'border-brand bg-brand-soft/60'
                        : 'border-line bg-canvas hover:border-brand/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name="readiness"
                      checked={active}
                      onChange={() => setReadiness(card.id)}
                      className="mt-1 accent-brand"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 font-heading text-xs font-extrabold text-cocoa">
                        <IonIcon icon={card.icon} className="text-[15px] text-brand" aria-hidden="true" />
                        {card.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed muted">
                        {card.desc}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Basic details */}
          <section className="card-warm p-4">
            <h3 className="font-heading text-sm font-extrabold text-cocoa">
              Section C · Product Details
            </h3>
            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="field-label">
                  Detailed Item Name <span className="text-brand">*</span>
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Rose & Pistachio Tea Cake"
                  className="field"
                />
                {errors.name && (
                  <span className="mt-1 block text-xs font-medium text-berry">{errors.name}</span>
                )}
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="field-label">Menu Category</span>
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value as Category)}
                    className="field"
                  >
                    {MENU_CATEGORIES.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="field-label">
                  Rich Description <span className="text-brand">*</span>
                </span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  placeholder="Describe the taste, texture, portion and what makes it special."
                  className="field resize-y"
                />
                {errors.description && (
                  <span className="mt-1 block text-xs font-medium text-berry">
                    {errors.description}
                  </span>
                )}
              </label>
            </div>
          </section>

          {/* Pricing & variants */}
          <section className="card-warm p-4">
            <h3 className="font-heading text-sm font-extrabold text-cocoa">
              Section C · Pricing &amp; Stock Variants
            </h3>
            <p className="mt-1 text-xs muted">
              Add one or more weight or volume options (for example 250g, 500g, 1kg, Box of 6). Each
              option has its own price and stock toggle. The lowest price shows as “From” on cards.
            </p>
            <div className="mt-3 space-y-2">
              {variants.map((variant, index) => (
                <div key={index} className="rounded-2xl border border-line bg-canvas p-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={variant.label}
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, label: event.target.value } : item,
                          ),
                        )
                      }
                      placeholder="e.g. 500g, 1kg, Box of 6"
                      aria-label={`Variant ${index + 1} label`}
                      className="field min-w-0 flex-1"
                    />
                    <span className="text-sm font-semibold text-taupe">₹</span>
                    <input
                      type="number"
                      min={0}
                      value={variant.price}
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, price: event.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Price"
                      aria-label={`Variant ${index + 1} price`}
                      className="field w-24 sm:w-28"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) =>
                          prev.length > 1
                            ? prev.filter((_, itemIndex) => itemIndex !== index)
                            : prev,
                        )
                      }
                      disabled={variants.length === 1}
                      aria-label={`Remove variant ${index + 1}`}
                      className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-taupe transition hover:border-berry/30 hover:bg-berry-soft hover:text-berry disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <IonIcon icon={trashOutline} className="text-[16px]" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-taupe">
                      {variant.label.trim() || `Variant ${index + 1}`}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={variant.inStock}
                      onClick={() =>
                        setVariants((prev) =>
                          prev.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, inStock: !item.inStock } : item,
                          ),
                        )
                      }
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 font-heading text-[11px] font-bold transition ${
                        variant.inStock
                          ? 'border-sage/30 bg-sage-soft text-sage'
                          : 'border-berry/25 bg-berry-soft text-berry'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          variant.inStock ? 'bg-sage' : 'bg-berry'
                        }`}
                      />
                      {variant.inStock ? 'In stock' : 'Out of stock'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setVariants((prev) => [...prev, { label: '', price: '', inStock: true }])
              }
              className="btn-ghost mt-2.5 px-3.5 py-2 text-xs"
            >
              <IonIcon icon={addOutline} className="text-[15px]" aria-hidden="true" />
              Add variant
            </button>
            {errors.variants && (
              <p className="mt-2 text-xs font-medium text-berry">{errors.variants}</p>
            )}
          </section>

          {/* Preparation time + dietary */}
          <section className="card-warm p-4">
            <h3 className="mb-3 font-heading text-sm font-extrabold text-cocoa">
              Section C · Preparation Time &amp; Dietary
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="field-label">
                  Preparation Time <span className="text-brand">*</span>
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={prepValue}
                    onChange={(event) => setPrepValue(event.target.value)}
                    placeholder="e.g. 4"
                    aria-label="Preparation time value"
                    className="field w-24"
                  />
                  <select
                    value={prepUnit}
                    onChange={(event) => setPrepUnit(event.target.value as PrepUnit)}
                    aria-label="Preparation time unit"
                    className="field flex-1"
                  >
                    {PREP_UNITS.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.label}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.prep && (
                  <span className="mt-1 block text-xs font-medium text-berry">{errors.prep}</span>
                )}
                <span className="mt-1 block text-[11px] text-taupe">
                  How long the baker needs after the order is confirmed.
                </span>
              </div>

              <div>
                <span className="field-label">Dietary</span>
                <div role="radiogroup" aria-label="Dietary" className="flex gap-2">
                  {(['eggless', 'egg'] as Dietary[]).map((option) => {
                    const active = dietary === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setDietary(option)}
                        className={`flex-1 cursor-pointer rounded-full border px-4 py-2.5 font-heading text-xs font-bold transition ${
                          active
                            ? 'border-brand bg-brand text-white'
                            : 'border-line bg-canvas text-taupe hover:border-brand/40 hover:text-cocoa'
                        }`}
                      >
                        {option === 'eggless' ? 'Eggless' : 'Contains Egg'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Highlighted metadata */}
          <section className="rounded-2xl border border-brand/25 bg-brand-soft/50 p-4">
            <h3 className="font-heading text-sm font-extrabold text-cocoa">
              Section D · Ingredients, Customization, Allergens &amp; Storage
            </h3>

            <div className="mt-3 space-y-4">
              {/* Premium ingredients */}
              <div>
                <span className="field-label">
                  Premium Ingredients <span className="text-brand">*</span>
                </span>
                <div className="chip-input">
                  {ingredients.map((ingredient) => (
                    <span
                      key={ingredient}
                      className="pill border border-brand/25 bg-surface px-2.5 py-1.5 text-xs text-cocoa"
                    >
                      {ingredient}
                      <button
                        type="button"
                        onClick={() => removeIngredient(ingredient)}
                        aria-label={`Remove ${ingredient}`}
                        className="ml-0.5 cursor-pointer text-taupe transition hover:text-berry"
                      >
                        <IonIcon icon={closeOutline} className="text-[12px]" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={ingredientInput}
                    onChange={(event) => setIngredientInput(event.target.value)}
                    onKeyDown={handleIngredientKey}
                    placeholder="Type e.g. Pure Ghee and press Enter"
                    aria-label="Add premium ingredient"
                    className="min-w-[140px] flex-1 bg-transparent px-1.5 py-1 text-sm text-cocoa outline-none placeholder:text-taupe/70"
                  />
                  <button
                    type="button"
                    onClick={() => addIngredient(ingredientInput)}
                    className="cursor-pointer rounded-full bg-surface px-3 py-1.5 font-heading text-[11px] font-bold text-brand shadow-warm-sm transition hover:bg-cream"
                  >
                    Add
                  </button>
                </div>
                {errors.ingredients && (
                  <span className="mt-1 block text-xs font-medium text-berry">
                    {errors.ingredients}
                  </span>
                )}
              </div>

              {/* Customization toggle */}
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3">
                <span>
                  <span className="block font-heading text-xs font-extrabold text-cocoa">
                    Customization Available?
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed muted">
                    Shows custom message, flavour and design inputs on the product page.
                  </span>
                </span>
                <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
                  <input
                    type="checkbox"
                    checked={customizationAvailable}
                    onChange={(event) => setCustomizationAvailable(event.target.checked)}
                    className="peer sr-only"
                  />
                  <span className="absolute inset-0 rounded-full bg-line transition peer-checked:bg-brand" />
                  <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-warm-sm transition peer-checked:translate-x-5" />
                </span>
              </label>

              {customizationAvailable && (
                <label className="block">
                  <span className="field-label">Customization instructions for buyers</span>
                  <textarea
                    value={customizationNote}
                    onChange={(event) => setCustomizationNote(event.target.value)}
                    rows={2}
                    placeholder="e.g. Share the occasion, cake message, flavour and any reference design. We confirm on WhatsApp before baking."
                    className="field resize-y"
                  />
                </label>
              )}

              {/* Allergens */}
              <div>
                <span className="field-label">Allergen Alerts</span>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((allergen) => {
                    const checked = allergens.includes(allergen);
                    return (
                      <label
                        key={allergen}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          checked
                            ? 'border-berry/30 bg-berry-soft text-berry'
                            : 'border-line bg-surface text-taupe hover:text-cocoa'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAllergen(allergen)}
                          className="accent-berry"
                        />
                        {allergen}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Shelf life */}
              <label className="block">
                <span className="field-label">
                  Shelf Life &amp; Storage Instructions <span className="text-brand">*</span>
                </span>
                <textarea
                  value={shelfLife}
                  onChange={(event) => setShelfLife(event.target.value)}
                  rows={2}
                  placeholder="e.g. Best within 48 hours in an airtight container; refrigerate at 4°C."
                  className="field resize-y"
                />
                {errors.shelfLife && (
                  <span className="mt-1 block text-xs font-medium text-berry">
                    {errors.shelfLife}
                  </span>
                )}
              </label>

            </div>
          </section>
        </div>

        <footer
          className={
            inline
              ? 'flex items-center justify-between gap-3 border-t border-line bg-canvas px-4 py-4 sm:px-6'
              : 'sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-surface/95 px-4 py-4 backdrop-blur sm:rounded-b-3xl sm:px-6'
          }
        >
          <button type="button" onClick={onClose} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" className="btn-primary flex-1 sm:flex-none">
            {product ? 'Save Changes' : 'Publish Product'}
          </button>
        </footer>
      </form>
  );

  if (inline) {
    return <div className="card-warm overflow-hidden">{form}</div>;
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product ? 'Edit product' : 'Add new product'}
      onClick={onClose}
    >
      {form}
    </div>
  );
}
