import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CATEGORY_LABELS,
  formatPeso,
  PRODUCT_LIMITS,
  ProductCategory,
  ProductInput,
  ProductVisibility,
  SAFE_PRODUCT_IMAGE_URL_PATTERN,
  ShopItem,
  STATUS_LABELS,
  Submission,
  SubmissionStatus,
} from '../types';
import {
  createProduct,
  deleteProduct,
  seedStarterProducts,
  subscribeAllProductsAdmin,
  updateProduct,
} from '../services/firestoreService';
import { compressDesignImage } from '../utils/imageCompressor';

interface DeveloperPageProps {
  user: User | null;
  isAdmin: boolean;
  submissions: Submission[];
  onBackToStore: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSubmissionStatusChange: (submissionId: string, status: SubmissionStatus) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  onToast: (message: string) => void;
}

const EMPTY_FORM: ProductInput = {
  name: '',
  category: 'pin',
  price: 180,
  availabilityLabel: 'In stock',
  dimensions: '30 mm × 30 mm',
  description: '',
  imageUrl: '',
  variants: ['Gold plating', 'Silver plating'],
  visibility: 'public',
  sortOrder: 0,
};

export function DeveloperPage({
  user,
  isAdmin,
  submissions,
  onBackToStore,
  onSignIn,
  onSignOut,
  onSubmissionStatusChange,
  onDeleteSubmission,
  onToast,
}: DeveloperPageProps) {
  const [activeTab, setActiveTab] = useState<'products' | 'submissions'>('products');
  const [products, setProducts] = useState<ShopItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [variantsText, setVariantsText] = useState(EMPTY_FORM.variants.join(', '));
  const [externalUrl, setExternalUrl] = useState('');
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      setLoadingProducts(false);
      return;
    }
    setLoadingProducts(true);
    const unsub = subscribeAllProductsAdmin(
      (list) => {
        setProducts(list);
        setLoadingProducts(false);
      },
      () => {
        onToast('Could not load products.');
        setLoadingProducts(false);
      }
    );
    return unsub;
  }, [isAdmin, onToast]);

  const openCreateForm = () => {
    setEditingId(null);
    const nextOrder = products.length;
    setForm({ ...EMPTY_FORM, sortOrder: nextOrder });
    setVariantsText(EMPTY_FORM.variants.join(', '));
    setExternalUrl('');
    setUploadNote(null);
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (product: ShopItem) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      price: product.price,
      availabilityLabel: product.availabilityLabel,
      dimensions: product.dimensions,
      description: product.description,
      imageUrl: product.imageUrl,
      variants: product.variants,
      visibility: product.visibility ?? 'public',
      sortOrder: product.sortOrder ?? 0,
    });
    setVariantsText(product.variants.join(', '));
    setExternalUrl(product.imageUrl.startsWith('data:') ? '' : product.imageUrl);
    setUploadNote(null);
    setFormError(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
    setUploadNote(null);
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setUploadNote('Compressing image...');
    try {
      const compressed = await compressDesignImage(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
      setExternalUrl('');
      setUploadNote(`Ready (${Math.round(compressed.length / 1024)} KB)`);
    } catch (err) {
      setUploadNote(null);
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleApplyUrl = () => {
    const trimmed = externalUrl.trim();
    if (!trimmed) {
      setForm((prev) => ({ ...prev, imageUrl: '' }));
      setUploadNote(null);
      return;
    }
    if (!SAFE_PRODUCT_IMAGE_URL_PATTERN.test(trimmed)) {
      setFormError('Enter an https:// URL or local /src/assets/images/ path.');
      return;
    }
    setFormError(null);
    setForm((prev) => ({ ...prev, imageUrl: trimmed }));
    setUploadNote('Image URL set');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedVariants = variantsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, PRODUCT_LIMITS.VARIANTS_MAX);

    if (parsedVariants.length === 0) {
      setFormError('Add at least one variant (comma-separated).');
      return;
    }

    const payload: ProductInput = {
      ...form,
      price: Number(form.price),
      variants: parsedVariants,
      sortOrder: Number(form.sortOrder) || 0,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateProduct(editingId, payload);
        onToast(`Updated "${payload.name}".`);
      } else {
        await createProduct(payload);
        onToast(`Added "${payload.name}" to the catalog.`);
      }
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (product: ShopItem) => {
    const nextVis: ProductVisibility = product.visibility === 'hidden' ? 'public' : 'hidden';
    try {
      await updateProduct(product.id, {
        name: product.name,
        category: product.category,
        price: product.price,
        availabilityLabel: product.availabilityLabel,
        dimensions: product.dimensions,
        description: product.description,
        imageUrl: product.imageUrl,
        variants: product.variants,
        visibility: nextVis,
        sortOrder: product.sortOrder ?? 0,
      });
      onToast(nextVis === 'public' ? `"${product.name}" is now live.` : `"${product.name}" hidden from shop.`);
    } catch {
      onToast('Could not update visibility.');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteProduct(productId);
      setConfirmDeleteId(null);
      onToast('Product deleted.');
    } catch {
      onToast('Could not delete product.');
    }
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    try {
      await seedStarterProducts();
      onToast('Loaded starter products into your catalog.');
    } catch {
      onToast('Could not seed starter products.');
    } finally {
      setSeeding(false);
    }
  };

  // Defense-in-depth: never render developer studio UI for unauthorized users
  if (!user || !isAdmin) {
    return null;
  }

  const liveCount = products.filter((p) => p.visibility !== 'hidden').length;
  const hiddenCount = products.length - liveCount;
  const avgPrice =
    products.length > 0
      ? products.reduce((sum, p) => sum + p.price, 0) / products.length
      : 0;

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 lg:py-14">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#dcd7d0]">
        <div>
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5e5c5a] hover:text-[#8b1e24] transition-colors mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to storefront
          </button>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#38383a]">
            Developer Product Studio
          </h1>
          <p className="text-sm text-[#5e5c5a] mt-2">
            Add, edit, price in Philippine Pesos (₱), and toggle visibility for every item in the VONTIBEY crafts shop.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {products.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarter}
              className="px-4 py-2.5 text-xs font-medium text-[#38383a] bg-[#efece7] hover:bg-[#dcd7d0] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {seeding ? 'Loading...' : 'Load 5 starter products'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] hover:bg-[#6d1419] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-7 border-b border-[#dcd7d0]">
        <div>
          <p className="text-xs text-[#5e5c5a]">Total products</p>
          <p className="text-2xl font-mono tabular-nums font-medium text-[#38383a] mt-1">
            {products.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5e5c5a]">Live in shop</p>
          <p className="text-2xl font-mono tabular-nums font-medium text-[#38383a] mt-1">
            {liveCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5e5c5a]">Hidden drafts</p>
          <p className="text-2xl font-mono tabular-nums font-medium text-[#38383a] mt-1">
            {hiddenCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5e5c5a]">Average price</p>
          <p className="text-2xl font-mono tabular-nums font-medium text-[#8b1e24] mt-1">
            {formatPeso(avgPrice)}
          </p>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#efece7] rounded-lg w-fit my-7">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'products'
              ? 'bg-[#38383a] text-[#f6f4f1]'
              : 'text-[#5e5c5a] hover:text-[#38383a]'
          }`}
        >
          Products (<span className="font-mono tabular-nums">{products.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submissions')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'submissions'
              ? 'bg-[#38383a] text-[#f6f4f1]'
              : 'text-[#5e5c5a] hover:text-[#38383a]'
          }`}
        >
          Community Submissions (<span className="font-mono tabular-nums">{submissions.length}</span>)
        </button>
      </div>

      {activeTab === 'products' ? (
        <div className="space-y-8">
          {/* Create / Edit Form */}
          {showForm && (
            <form
              onSubmit={handleSave}
              className="bg-white border border-[#dcd7d0] rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#dcd7d0] pb-4">
                <h2 className="text-xl font-semibold text-[#38383a]">
                  {editingId ? 'Edit Product' : 'New Product'}
                </h2>
                <button
                  type="button"
                  onClick={closeForm}
                  className="text-xs font-medium text-[#5e5c5a] hover:text-[#38383a] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
                <div className="lg:col-span-4 space-y-4">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#efece7] border border-[#dcd7d0] flex items-center justify-center">
                    {form.imageUrl ? (
                      <img
                        src={form.imageUrl}
                        alt={form.name || 'Product preview'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-[#5e5c5a]">No image selected</span>
                    )}
                  </div>

                  <div className="border border-dashed border-[#bdb6ac] rounded-lg p-3.5 text-center bg-[#f6f4f1]">
                    <input
                      ref={fileInputRef}
                      id="dev-product-file"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleFileUpload(e.target.files?.[0])}
                      className="sr-only"
                    />
                    <label
                      htmlFor="dev-product-file"
                      className="inline-flex items-center gap-2 text-xs font-medium text-[#38383a] cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-[#8b1e24]" />
                      Upload product photo
                    </label>
                    {uploadNote && (
                      <p className="text-xs text-[#1f5238] mt-1.5 font-medium">{uploadNote}</p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="https:// or /src/assets/images/..."
                      className="flex-1 min-w-0 px-3 py-2 text-xs border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyUrl}
                      className="px-3 py-2 text-xs font-medium bg-[#efece7] text-[#38383a] hover:bg-[#dcd7d0] rounded-lg cursor-pointer shrink-0"
                    >
                      Set
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prod-name" className="block text-xs font-medium text-[#38383a] mb-1">
                        Product name
                      </label>
                      <input
                        id="prod-name"
                        type="text"
                        required
                        maxLength={PRODUCT_LIMITS.NAME_MAX}
                        value={form.name}
                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g. Velvet Moth Enamel Pin"
                        className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-cat" className="block text-xs font-medium text-[#38383a] mb-1">
                        Category
                      </label>
                      <select
                        id="prod-cat"
                        value={form.category}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            category: e.target.value as ProductCategory,
                          }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      >
                        {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="prod-price" className="block text-xs font-medium text-[#38383a] mb-1">
                        Price (₱)
                      </label>
                      <input
                        id="prod-price"
                        type="number"
                        min={0}
                        max={PRODUCT_LIMITS.PRICE_MAX}
                        step="1"
                        required
                        value={form.price}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, price: Number(e.target.value) }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-avail" className="block text-xs font-medium text-[#38383a] mb-1">
                        Stock status
                      </label>
                      <input
                        id="prod-avail"
                        type="text"
                        required
                        maxLength={PRODUCT_LIMITS.AVAILABILITY_MAX}
                        value={form.availabilityLabel}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, availabilityLabel: e.target.value }))
                        }
                        placeholder="In stock, Pre-drop, Sold out"
                        className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-dims" className="block text-xs font-medium text-[#38383a] mb-1">
                        Dimensions / pack
                      </label>
                      <input
                        id="prod-dims"
                        type="text"
                        maxLength={PRODUCT_LIMITS.DIMENSIONS_MAX}
                        value={form.dimensions}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, dimensions: e.target.value }))
                        }
                        placeholder="32 mm × 24 mm"
                        className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="prod-variants" className="block text-xs font-medium text-[#38383a] mb-1">
                        Variants (comma-separated, max 6)
                      </label>
                      <input
                        id="prod-variants"
                        type="text"
                        required
                        value={variantsText}
                        onChange={(e) => setVariantsText(e.target.value)}
                        placeholder="Gold plating, Silver plating"
                        className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-vis" className="block text-xs font-medium text-[#38383a] mb-1">
                        Visibility
                      </label>
                      <select
                        id="prod-vis"
                        value={form.visibility}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            visibility: e.target.value as ProductVisibility,
                          }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                      >
                        <option value="public">Live in shop</option>
                        <option value="hidden">Hidden draft</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="prod-desc" className="block text-xs font-medium text-[#38383a] mb-1">
                      Description
                    </label>
                    <textarea
                      id="prod-desc"
                      rows={3}
                      required
                      maxLength={PRODUCT_LIMITS.DESCRIPTION_MAX}
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Short description shown on the shop card."
                      className="w-full px-3 py-2 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                    />
                  </div>

                  {formError && (
                    <p role="alert" className="text-xs font-medium text-[#8b1e24]">
                      {formError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#dcd7d0]">
                    <button
                      type="button"
                      onClick={closeForm}
                      className="px-4 py-2 text-sm text-[#5e5c5a] hover:text-[#38383a] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Product list */}
          {loadingProducts ? (
            <p className="text-sm text-[#5e5c5a] py-8">Loading catalog...</p>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#dcd7d0] rounded-xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-[#38383a]">
                Your live Firestore catalog is empty
              </p>
              <p className="text-sm text-[#5e5c5a] max-w-md mx-auto">
                Click "Load 5 starter products" to import the preview items and edit their prices, photos, and stock statuses—or add a brand new product.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto bg-white border border-[#dcd7d0] rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#dcd7d0] text-xs font-medium text-[#5e5c5a]">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Price</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Visibility</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe7e1] text-sm">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-[#f6f4f1]/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-10 rounded-md object-cover bg-[#efece7] shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-10 rounded-md bg-[#efece7] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-[#38383a] truncate">{product.name}</p>
                            <p className="text-xs text-[#5e5c5a] truncate">
                              {product.variants.join(' · ')}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5e5c5a] whitespace-nowrap">
                        {CATEGORY_LABELS[product.category]}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-medium text-[#38383a] whitespace-nowrap">
                        {formatPeso(product.price)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5e5c5a] whitespace-nowrap">
                        {product.availabilityLabel}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleVisibility(product)}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                            product.visibility === 'hidden'
                              ? 'text-[#5e5c5a] hover:text-[#38383a]'
                              : 'text-[#1f5238] hover:text-[#8b1e24]'
                          }`}
                        >
                          {product.visibility === 'hidden' ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hidden
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Live
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === product.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[#5e5c5a] hover:text-[#38383a] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(product.id)}
                              className="px-2.5 py-1 bg-[#8b1e24] text-[#f6f4f1] rounded font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditForm(product)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#38383a] hover:text-[#8b1e24] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              aria-label={`Delete ${product.name}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#5e5c5a] hover:text-[#8b1e24] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto bg-white border border-[#dcd7d0] rounded-xl">
          {submissions.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#5e5c5a]">
              No live community submissions yet.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#dcd7d0] text-xs font-medium text-[#5e5c5a]">
                  <th className="py-3.5 px-4">Design</th>
                  <th className="py-3.5 px-4">Creator</th>
                  <th className="py-3.5 px-4">Votes</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe7e1] text-sm">
                {submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#f6f4f1]/60">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#38383a]">{sub.title}</p>
                      <p className="text-xs text-[#5e5c5a]">
                        {CATEGORY_LABELS[sub.category]}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5e5c5a] whitespace-nowrap">
                      {sub.authorName}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#38383a] whitespace-nowrap">
                      {sub.voteCount}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Status for ${sub.title}`}
                        value={sub.status}
                        onChange={(e) =>
                          onSubmissionStatusChange(sub.id, e.target.value as SubmissionStatus)
                        }
                        className="px-2.5 py-1.5 text-xs border border-[#c9c3ba] rounded-md bg-white text-[#38383a]"
                      >
                        {(Object.keys(STATUS_LABELS) as SubmissionStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {confirmDeleteSubId === sub.id ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSubId(null)}
                            className="text-[#5e5c5a] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteSubmission(sub.id);
                              setConfirmDeleteSubId(null);
                            }}
                            className="px-2.5 py-1 bg-[#8b1e24] text-[#f6f4f1] rounded cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSubId(sub.id)}
                          className="text-xs text-[#5e5c5a] hover:text-[#8b1e24] cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
