import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { IonIcon } from '@ionic/react';
import {
  cloudUploadOutline,
  documentTextOutline,
  refreshOutline,
  shieldCheckmarkOutline,
  trashOutline,
} from 'ionicons/icons';
import { uploadProductImage } from '../lib/image';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

interface FssaiCertificateUploadProps {
  value: string;
  fileName?: string;
  onChange: (dataUrl: string, fileName: string) => void;
  onRemove: () => void;
  error?: string;
}

function validateFile(file: File): string | null {
  const typeOk = ALLOWED_TYPES.includes(file.type) || ALLOWED_EXTENSIONS.test(file.name);
  if (!typeOk) return 'Upload a JPG, PNG or WEBP image of the FSSAI certificate.';
  if (file.size > MAX_FILE_BYTES) return 'The certificate image must be 5 MB or smaller.';
  return null;
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Mandatory FSSAI certificate image upload with live preview, type and size
 * checks, drag and drop, and a Replace Image action.
 */
export default function FssaiCertificateUpload({
  value,
  fileName,
  onChange,
  onRemove,
  error,
}: FssaiCertificateUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [meta, setMeta] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLocalError('');
    const problem = validateFile(file);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadProductImage(file);
      onChange(uploaded, file.name);
      setMeta(`${file.name} · ${formatSize(file.size)}`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not read the certificate image.');
    } finally {
      setUploading(false);
    }
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    void handleFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    void handleFile(event.dataTransfer.files?.[0]);
  };

  const shownError = localError || error;

  return (
    <div>
      <span className="field-label">
        Digital Copy of FSSAI License Certificate <span className="text-brand">*</span>
      </span>

      {value ? (
        <div className="rounded-2xl border border-sage/30 bg-sage-soft/40 p-3">
          <div className="relative overflow-hidden rounded-xl border border-line bg-canvas">
            <img
              src={value}
              alt="Uploaded FSSAI certificate preview"
              className="max-h-72 w-full object-contain"
            />
            <span className="pill absolute left-2 top-2 bg-sage text-white">
              <IonIcon icon={shieldCheckmarkOutline} className="text-[12px]" aria-hidden="true" />
              Certificate attached
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1.5 text-[11px] text-taupe">
              <IonIcon
                icon={documentTextOutline}
                className="shrink-0 text-[14px] text-sage"
                aria-hidden="true"
              />
              <span className="truncate">
                {fileName || 'FSSAI certificate'}
                {meta ? ` · ${meta}` : ''}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="btn-ghost px-3 py-1.5 text-xs"
              >
                <IonIcon icon={refreshOutline} className="text-[14px]" aria-hidden="true" />
                {uploading ? 'Processing…' : 'Replace Image'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  setMeta('');
                }}
                aria-label="Remove FSSAI certificate"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-line bg-surface text-taupe transition hover:border-berry/30 hover:bg-berry-soft hover:text-berry"
              >
                <IonIcon icon={trashOutline} className="text-[15px]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={`flex flex-col items-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
            dragActive
              ? 'border-brand bg-brand-soft/50'
              : shownError
                ? 'border-berry/40 bg-berry-soft/40'
                : 'border-line bg-canvas'
          }`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-cream text-brand">
            <IonIcon icon={cloudUploadOutline} className="text-[24px]" aria-hidden="true" />
          </span>
          <p className="mt-3 font-heading text-sm font-bold text-cocoa">
            Upload FSSAI License Certificate
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed muted">
            Drag and drop a clear photo or scan of your 14-digit FSSAI licence. JPG, PNG or WEBP up
            to 5 MB.
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="btn-primary mt-3 px-4 py-2.5 text-xs"
          >
            <IonIcon icon={cloudUploadOutline} className="text-[16px]" aria-hidden="true" />
            {uploading ? 'Processing image…' : 'Choose Certificate Image'}
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleInput}
      />

      {shownError && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-berry">
          {shownError}
        </p>
      )}
      <p className="mt-1.5 text-[11px] leading-relaxed text-taupe">
        An Admin reviews this certificate image before your products go live on the storefront.
      </p>
    </div>
  );
}
