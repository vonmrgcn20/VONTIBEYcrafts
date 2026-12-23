import { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { EXAMPLE_SUBMISSIONS, SHOP_CATALOG } from '../data/shopCatalog';
import {
  CATEGORY_LABELS,
  FIELD_LIMITS,
  HEX_COLOR_PATTERN,
  PRODUCT_LIMITS,
  ProductInput,
  ProductVisibility,
  SAFE_IMAGE_URL_PATTERN,
  SAFE_PRODUCT_IMAGE_URL_PATTERN,
  ShopItem,
  Submission,
  SubmissionComment,
  SubmissionInput,
  SubmissionStatus,
} from '../types';

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'Collector').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Collector';
  return cleaned.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
}

function sanitizePhotoUrl(raw: string | null | undefined): string {
  const value = (raw ?? '').trim();
  if (!value || value.length > 500 || !/^https:\/\/[^\s"<>]+$/.test(value)) {
    return '';
  }
  return value;
}

export function validateSubmissionInput(input: SubmissionInput): string | null {
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < FIELD_LIMITS.TITLE_MIN || title.length > FIELD_LIMITS.TITLE_MAX) {
    return `Title must be between ${FIELD_LIMITS.TITLE_MIN} and ${FIELD_LIMITS.TITLE_MAX} characters.`;
  }
  if (
    description.length < FIELD_LIMITS.DESCRIPTION_MIN ||
    description.length > FIELD_LIMITS.DESCRIPTION_MAX
  ) {
    return `Notes must be between ${FIELD_LIMITS.DESCRIPTION_MIN} and ${FIELD_LIMITS.DESCRIPTION_MAX} characters.`;
  }
  if (!HEX_COLOR_PATTERN.test(input.accentColor)) {
    return 'Please pick a valid enamel accent color.';
  }
  if (
    input.imageUrl.length > FIELD_LIMITS.IMAGE_URL_MAX ||
    !SAFE_IMAGE_URL_PATTERN.test(input.imageUrl)
  ) {
    return 'Image must be a compressed upload, studio asset, or valid https:// URL.';
  }
  return null;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const photoUrl = sanitizePhotoUrl(user.photoURL);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        displayName,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existing.data();
      if (data.displayName !== displayName || data.photoUrl !== photoUrl) {
        await updateDoc(ref, {
          displayName,
          photoUrl,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribePublicSubmissions(
  onData: (items: Submission[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'submissions';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(40)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Submission[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title ?? ''),
          description: String(d.description ?? ''),
          category: d.category,
          submissionType: d.submissionType,
          plating: d.plating,
          badgeShape: d.badgeShape,
          accentColor: String(d.accentColor ?? '#8b1e24'),
          motif: d.motif,
          imageUrl: String(d.imageUrl ?? ''),
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Collector'),
          status: d.status ?? 'open',
          visibility: 'public',
          voteCount: typeof d.voteCount === 'number' ? d.voteCount : 0,
          commentCount: typeof d.commentCount === 'number' ? d.commentCount : 0,
          lastCommentId: String(d.lastCommentId ?? ''),
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function loadUserVotedSubmissionIds(uid: string): Promise<Set<string>> {
  try {
    const q = query(
      collectionGroup(db, 'votes'),
      where('voterId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const ids = new Set<string>();
    snap.docs.forEach((d) => {
      const subId = d.data().submissionId;
      if (typeof subId === 'string') {
        ids.add(subId);
      }
    });
    return ids;
  } catch (error) {
    console.warn('Could not preload vote collection group:', error);
    return new Set<string>();
  }
}

export async function createSubmission(input: SubmissionInput, user: User): Promise<string> {
  const validationError = validateSubmissionInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const subRef = doc(collection(db, 'submissions'));
  const path = `submissions/${subRef.id}`;
  const authorName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);

  try {
    await setDoc(subRef, {
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      submissionType: input.submissionType,
      plating: input.plating,
      badgeShape: input.badgeShape,
      accentColor: input.accentColor,
      motif: input.motif,
      imageUrl: input.imageUrl.trim(),
      authorId: user.uid,
      authorName,
      status: 'open',
      visibility: 'public',
      voteCount: 0,
      commentCount: 0,
      lastCommentId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return subRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleSubmissionVote(
  submissionId: string,
  user: User,
  currentlyVoted: boolean
): Promise<boolean> {
  const subRef = doc(db, 'submissions', submissionId);
  const voteRef = doc(db, 'submissions', submissionId, 'votes', user.uid);
  const path = `submissions/${submissionId}/votes/${user.uid}`;

  try {
    const batch = writeBatch(db);
    if (currentlyVoted) {
      batch.delete(voteRef);
      batch.update(subRef, {
        voteCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(voteRef, {
        voterId: user.uid,
        submissionId,
        createdAt: serverTimestamp(),
      });
      batch.update(subRef, {
        voteCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return !currentlyVoted;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadSubmissionComments(submissionId: string): Promise<SubmissionComment[]> {
  const path = `submissions/${submissionId}/comments`;
  try {
    const q = query(
      collection(db, 'submissions', submissionId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        submissionId: String(d.submissionId ?? submissionId),
        authorId: String(d.authorId ?? ''),
        authorName: String(d.authorName ?? 'Collector'),
        body: String(d.body ?? ''),
        createdAt: d.createdAt ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSubmissionComment(
  submissionId: string,
  rawBody: string,
  user: User
): Promise<SubmissionComment> {
  const body = rawBody.trim();
  if (body.length < FIELD_LIMITS.COMMENT_MIN || body.length > FIELD_LIMITS.COMMENT_MAX) {
    throw new Error(
      `Comment must be between ${FIELD_LIMITS.COMMENT_MIN} and ${FIELD_LIMITS.COMMENT_MAX} characters.`
    );
  }

  const subRef = doc(db, 'submissions', submissionId);
  const commentRef = doc(collection(db, 'submissions', submissionId, 'comments'));
  const authorName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const path = `submissions/${submissionId}/comments/${commentRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(commentRef, {
      submissionId,
      authorId: user.uid,
      authorName,
      body,
      createdAt: serverTimestamp(),
    });
    batch.update(subRef, {
      commentCount: increment(1),
      lastCommentId: commentRef.id,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: commentRef.id,
      submissionId,
      authorId: user.uid,
      authorName,
      body,
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSubmissionComment(
  submissionId: string,
  commentId: string
): Promise<void> {
  const subRef = doc(db, 'submissions', submissionId);
  const commentRef = doc(db, 'submissions', submissionId, 'comments', commentId);
  const path = `submissions/${submissionId}/comments/${commentId}`;

  try {
    const batch = writeBatch(db);
    batch.delete(commentRef);
    batch.update(subRef, {
      commentCount: increment(-1),
      lastCommentId: commentId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateSubmissionStatus(
  submissionId: string,
  status: SubmissionStatus
): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubmission(submissionId: string): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'submissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function publishStarterExamples(user: User): Promise<void> {
  const path = 'submissions';
  try {
    const batch = writeBatch(db);
    for (const ex of EXAMPLE_SUBMISSIONS) {
      const ref = doc(db, 'submissions', ex.id);
      batch.set(ref, {
        title: ex.title,
        description: ex.description,
        category: ex.category,
        submissionType: ex.submissionType,
        plating: ex.plating,
        badgeShape: ex.badgeShape,
        accentColor: ex.accentColor,
        motif: ex.motif,
        imageUrl: ex.imageUrl,
        authorId: user.uid,
        authorName: ex.authorName,
        status: 'open',
        visibility: 'public',
        voteCount: 0,
        commentCount: 0,
        lastCommentId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Storefront Products (Admin CRUD on Developer Page + Public Shop Read)
// ---------------------------------------------------------------------------

function normalizeProductDoc(id: string, d: Record<string, unknown>): ShopItem {
  const category = (
    ['pin', 'sticker', 'keychain', 'trinket'].includes(String(d.category))
      ? d.category
      : 'pin'
  ) as ShopItem['category'];
  const rawVariants = Array.isArray(d.variants)
    ? d.variants.map((v) => String(v).trim()).filter(Boolean)
    : ['Standard'];
  return {
    id,
    name: String(d.name ?? ''),
    category,
    categoryLabel: CATEGORY_LABELS[category],
    price: typeof d.price === 'number' && Number.isFinite(d.price) ? d.price : 0,
    availabilityLabel: String(d.availabilityLabel ?? 'In stock'),
    dimensions: String(d.dimensions ?? ''),
    description: String(d.description ?? ''),
    imageUrl: String(d.imageUrl ?? ''),
    variants: rawVariants.length > 0 ? rawVariants.slice(0, PRODUCT_LIMITS.VARIANTS_MAX) : ['Standard'],
    visibility: (d.visibility === 'hidden' ? 'hidden' : 'public') as ProductVisibility,
    sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : 0,
  };
}

export function validateProductInput(input: ProductInput): string | null {
  const name = input.name.trim();
  const avail = input.availabilityLabel.trim();
  const dims = input.dimensions.trim();
  const desc = input.description.trim();

  if (name.length < PRODUCT_LIMITS.NAME_MIN || name.length > PRODUCT_LIMITS.NAME_MAX) {
    return `Product name must be between ${PRODUCT_LIMITS.NAME_MIN} and ${PRODUCT_LIMITS.NAME_MAX} characters.`;
  }
  if (!Number.isFinite(input.price) || input.price < PRODUCT_LIMITS.PRICE_MIN || input.price > PRODUCT_LIMITS.PRICE_MAX) {
    return `Price must be between ₱${PRODUCT_LIMITS.PRICE_MIN} and ₱${PRODUCT_LIMITS.PRICE_MAX.toLocaleString()}.`;
  }
  if (avail.length < PRODUCT_LIMITS.AVAILABILITY_MIN || avail.length > PRODUCT_LIMITS.AVAILABILITY_MAX) {
    return `Availability label must be between ${PRODUCT_LIMITS.AVAILABILITY_MIN} and ${PRODUCT_LIMITS.AVAILABILITY_MAX} characters.`;
  }
  if (dims.length > PRODUCT_LIMITS.DIMENSIONS_MAX) {
    return `Dimensions must be at most ${PRODUCT_LIMITS.DIMENSIONS_MAX} characters.`;
  }
  if (desc.length < PRODUCT_LIMITS.DESCRIPTION_MIN || desc.length > PRODUCT_LIMITS.DESCRIPTION_MAX) {
    return `Description must be between ${PRODUCT_LIMITS.DESCRIPTION_MIN} and ${PRODUCT_LIMITS.DESCRIPTION_MAX} characters.`;
  }
  if (
    input.imageUrl.length > FIELD_LIMITS.IMAGE_URL_MAX ||
    !SAFE_PRODUCT_IMAGE_URL_PATTERN.test(input.imageUrl.trim())
  ) {
    return 'Image must be a compressed upload, studio asset path, or valid https:// URL.';
  }
  if (input.variants.length < 1 || input.variants.length > PRODUCT_LIMITS.VARIANTS_MAX) {
    return `Please provide between 1 and ${PRODUCT_LIMITS.VARIANTS_MAX} variants.`;
  }
  if (input.variants.some((v) => v.length < 1 || v.length > PRODUCT_LIMITS.VARIANT_MAX_LEN)) {
    return `Each variant must be between 1 and ${PRODUCT_LIMITS.VARIANT_MAX_LEN} characters.`;
  }
  return null;
}

export function subscribePublicProducts(
  onData: (items: ShopItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((docSnap) => normalizeProductDoc(docSnap.id, docSnap.data()))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllProductsAdmin(
  onData: (items: ShopItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((docSnap) => normalizeProductDoc(docSnap.id, docSnap.data()))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createProduct(input: ProductInput): Promise<string> {
  const err = validateProductInput(input);
  if (err) throw new Error(err);

  const ref = doc(collection(db, 'products'));
  const path = `products/${ref.id}`;
  try {
    await setDoc(ref, {
      name: input.name.trim(),
      category: input.category,
      price: Number(input.price),
      availabilityLabel: input.availabilityLabel.trim(),
      dimensions: input.dimensions.trim(),
      description: input.description.trim(),
      imageUrl: input.imageUrl.trim(),
      variants: input.variants.map((v) => v.trim()).slice(0, PRODUCT_LIMITS.VARIANTS_MAX),
      visibility: input.visibility,
      sortOrder: Math.max(0, Math.min(10000, Math.floor(input.sortOrder))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(productId: string, input: ProductInput): Promise<void> {
  const err = validateProductInput(input);
  if (err) throw new Error(err);

  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      name: input.name.trim(),
      category: input.category,
      price: Number(input.price),
      availabilityLabel: input.availabilityLabel.trim(),
      dimensions: input.dimensions.trim(),
      description: input.description.trim(),
      imageUrl: input.imageUrl.trim(),
      variants: input.variants.map((v) => v.trim()).slice(0, PRODUCT_LIMITS.VARIANTS_MAX),
      visibility: input.visibility,
      sortOrder: Math.max(0, Math.min(10000, Math.floor(input.sortOrder))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterProducts(): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    SHOP_CATALOG.forEach((item, idx) => {
      const ref = doc(db, 'products', item.id);
      batch.set(ref, {
        name: item.name,
        category: item.category,
        price: item.price,
        availabilityLabel: item.availabilityLabel,
        dimensions: item.dimensions,
        description: item.description,
        imageUrl: item.imageUrl,
        variants: item.variants,
        visibility: 'public',
        sortOrder: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
