import React, { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ACCENT_SWATCHES,
  BadgeShape,
  CATEGORY_LABELS,
  FIELD_LIMITS,
  MOTIF_OPTIONS,
  MotifId,
  PLATING_LABELS,
  PlatingFinish,
  ProductCategory,
  SAFE_IMAGE_URL_PATTERN,
  SHAPE_LABELS,
  SubmissionInput,
  SubmissionType,
} from '../types';
import { compressDesignImage } from '../utils/imageCompressor';
import { PinPreviewArt } from './PinPreviewArt';

interface SubmitDesignModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSubmit: (input: SubmissionInput) => Promise<void>;
}

const DEFAULT_PLATING_BY_CATEGORY: Record<ProductCategory, PlatingFinish> = {
  pin: 'gold',
  sticker: 'matte_vinyl',
  keychain: 'clear_acrylic',
  trinket: 'antique_brass',
};

export function SubmitDesignModal({
  open,
  user,
  onClose,
  onSignIn,
  onSubmit,
}: SubmitDesignModalProps) {
  const [submissionType, setSubmissionType] = useState<SubmissionType>('design_upload');
  const [category, setCategory] = useState<ProductCategory>('pin');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [plating, setPlating] = useState<PlatingFinish>('gold');
  const [badgeShape, setBadgeShape] = useState<BadgeShape>('round');
  const [accentColor, setAccentColor] = useState<string>('#8b1e24');
  const [motif, setMotif] = useState<MotifId>('cat');
  const [imageUrl, setImageUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCategoryChange = (next: ProductCategory) => {
    setCategory(next);
    setPlating(DEFAULT_PLATING_BY_CATEGORY[next]);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploadStatus('Compressing image...');
    try {
      const compressed = await compressDesignImage(file);
      setImageUrl(compressed);
      setExternalUrl('');
      setSubmissionType('design_upload');
      setUploadStatus(`Ready (${Math.round(compressed.length / 1024)} KB)`);
    } catch (err) {
      setUploadStatus(null);
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleApplyExternalUrl = () => {
    const trimmed = externalUrl.trim();
    if (!trimmed) {
      setImageUrl('');
      setUploadStatus(null);
      return;
    }
    if (!/^https:\/\/[^\s"<>]+$/.test(trimmed)) {
      setError('Image link must start with https://');
      return;
    }
    if (trimmed.length > FIELD_LIMITS.IMAGE_URL_MAX || !SAFE_IMAGE_URL_PATTERN.test(trimmed)) {
      setError('Please enter a valid https:// image URL.');
      return;
    }
    setError(null);
    setImageUrl(trimmed);
    setUploadStatus('External link added');
  };

  const handleClearImage = () => {
    setImageUrl('');
    setExternalUrl('');
    setUploadStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleResetAndClose = () => {
    setTitle('');
    setDescription('');
    setImageUrl('');
    setExternalUrl('');
    setUploadStatus(null);
    setError(null);
    onClose();
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('Please sign in with Google to publish your submission.');
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    if (trimmedTitle.length < FIELD_LIMITS.TITLE_MIN) {
      setError(`Title needs at least ${FIELD_LIMITS.TITLE_MIN} characters.`);
      return;
    }
    if (trimmedDesc.length < FIELD_LIMITS.DESCRIPTION_MIN) {
      setError(`Add at least ${FIELD_LIMITS.DESCRIPTION_MIN} characters of notes or details.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: trimmedTitle,
        description: trimmedDesc,
        category,
        submissionType,
        plating,
        badgeShape,
        accentColor,
        motif,
        imageUrl,
      });
      handleResetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-[#dcd7d0] shadow-[0_24px_60px_rgba(20,21,26,0.2)]">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#dcd7d0] sticky top-0 bg-white z-10">
          <div>
            <h2 id="submit-modal-title" className="text-xl font-semibold text-[#38383a]">
              Submit a Design or Recommendation
            </h2>
            <p className="text-xs text-[#5e5c5a] mt-0.5">
              Share artwork or describe an item you want made for the next studio batch.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close submission dialog"
            className="p-2 text-[#5e5c5a] hover:text-[#38383a] rounded-lg hover:bg-[#efece7] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-7">
            {/* Left column: live mockup preview + upload */}
            <div className="md:col-span-5 space-y-4">
              <div className="rounded-lg overflow-hidden border border-[#dcd7d0]">
                <PinPreviewArt
                  imageUrl={imageUrl}
                  title={title || 'Your concept'}
                  category={category}
                  plating={plating}
                  badgeShape={badgeShape}
                  accentColor={accentColor}
                  motif={motif}
                  size="preview"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[#5e5c5a]">
                <span>
                  {CATEGORY_LABELS[category]} · {PLATING_LABELS[plating]}
                </span>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="text-[#be123c] hover:underline cursor-pointer"
                  >
                    Remove image
                  </button>
                )}
              </div>

              {submissionType === 'design_upload' ? (
                <div className="space-y-3">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileChange(e.dataTransfer.files?.[0]);
                    }}
                    className="border border-dashed border-[#bdb6ac] rounded-lg p-4 text-center bg-[#f6f4f1] hover:border-[#8b1e24] transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      id="design-file-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleFileChange(e.target.files?.[0])}
                      className="sr-only"
                    />
                    <label
                      htmlFor="design-file-input"
                      className="flex flex-col items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-5 h-5 text-[#8b1e24]" />
                      <span className="text-sm font-medium text-[#38383a]">
                        Upload pin or sticker image
                      </span>
                      <span className="text-xs text-[#5e5c5a]">
                        PNG, JPG, or WebP · resized automatically
                      </span>
                    </label>
                    {uploadStatus && (
                      <p className="text-xs text-[#1f5238] mt-2 font-medium">{uploadStatus}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="Or paste https:// image URL"
                      className="flex-1 min-w-0 px-3 py-2 text-xs border border-[#c9c3ba] rounded-lg bg-white text-[#38383a] placeholder:text-[#7a7672]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyExternalUrl}
                      className="px-3 py-2 text-xs font-medium text-[#38383a] bg-[#efece7] hover:bg-[#dcd7d0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Use link
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5e5c5a] mb-2">
                      Quick motif preview
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {MOTIF_OPTIONS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setMotif(item.id)}
                          className={`px-2 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            motif === item.id
                              ? 'bg-[#8b1e24] text-white font-medium'
                              : 'bg-[#efece7] text-[#38383a] hover:bg-[#dcd7d0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5e5c5a] mb-2">
                      Enamel accent color
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => setAccentColor(swatch.hex)}
                          aria-label={swatch.label}
                          title={swatch.label}
                          className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                            accentColor === swatch.hex
                              ? 'ring-2 ring-offset-2 ring-[#8b1e24] scale-105'
                              : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right column: structured form fields */}
            <div className="md:col-span-7 space-y-4">
              <div className="inline-flex p-1 bg-[#efece7] rounded-lg">
                <button
                  type="button"
                  onClick={() => setSubmissionType('design_upload')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    submissionType === 'design_upload'
                      ? 'bg-white text-[#38383a] shadow-sm'
                      : 'text-[#5e5c5a] hover:text-[#38383a]'
                  }`}
                >
                  Upload Artwork
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmissionType('recommendation');
                    handleClearImage();
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    submissionType === 'recommendation'
                      ? 'bg-white text-[#38383a] shadow-sm'
                      : 'text-[#5e5c5a] hover:text-[#38383a]'
                  }`}
                >
                  Recommend Idea
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sub-title" className="text-sm font-medium text-[#38383a]">
                    Title
                  </label>
                  <span className="text-xs font-mono tabular-nums text-[#5e5c5a]">
                    {title.length}/{FIELD_LIMITS.TITLE_MAX}
                  </span>
                </div>
                <input
                  id="sub-title"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sleepy Ramen Cat Pin"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a] placeholder:text-[#7a7672]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sub-category" className="block text-sm font-medium text-[#38383a] mb-1">
                    Product type
                  </label>
                  <select
                    id="sub-category"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2.5 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                  >
                    {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((key) => (
                      <option key={key} value={key}>
                        {CATEGORY_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sub-plating" className="block text-sm font-medium text-[#38383a] mb-1">
                    Finish or plating
                  </label>
                  <select
                    id="sub-plating"
                    value={plating}
                    onChange={(e) => setPlating(e.target.value as PlatingFinish)}
                    className="w-full px-3 py-2.5 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                  >
                    {(Object.keys(PLATING_LABELS) as PlatingFinish[]).map((key) => (
                      <option key={key} value={key}>
                        {PLATING_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sub-shape" className="block text-sm font-medium text-[#38383a] mb-1">
                  Badge silhouette
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(SHAPE_LABELS) as BadgeShape[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBadgeShape(key)}
                      className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        badgeShape === key
                          ? 'bg-[#38383a] text-white font-medium'
                          : 'bg-[#efece7] text-[#38383a] hover:bg-[#dcd7d0]'
                      }`}
                    >
                      {SHAPE_LABELS[key]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sub-desc" className="text-sm font-medium text-[#38383a]">
                    Design notes & recommendation
                  </label>
                  <span className="text-xs font-mono tabular-nums text-[#5e5c5a]">
                    {description.length}/{FIELD_LIMITS.DESCRIPTION_MAX}
                  </span>
                </div>
                <textarea
                  id="sub-desc"
                  required
                  rows={4}
                  maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe size, colors, glitter or recessed details, or why you'd love this piece in the shop."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a] placeholder:text-[#7a7672] resize-y"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#be123c]">
                  {error}
                </p>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#dcd7d0]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#5e5c5a] hover:text-[#38383a] transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                {user ? (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'Publishing...' : 'Publish to Board'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      onSignIn().catch((err) =>
                        setError(err instanceof Error ? err.message : 'Sign-in cancelled.')
                      );
                    }}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] transition-colors cursor-pointer"
                  >
                    Sign in with Google to publish
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
