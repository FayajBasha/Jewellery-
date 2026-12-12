import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Loader2,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, setAdminToken } from '../services/api';
import { useDragToScroll } from '../utils/dragScroll';
import { AdminCustomersPanel } from './AdminCustomersPanel';
import { RazaCrestLogo } from './RazaCrestLogo';
import {
  AUDIENCE_OPTIONS,
  COLLECTION_TAGS,
  DEFAULT_CATEGORIES,
  DEFAULT_STOREFRONT_VISUALS,
  GOLD_EDIT_CATEGORIES,
  METAL_PURITIES,
  OCCASION_OPTIONS,
  SILVER_EDIT_CATEGORIES,
  type AudienceType,
  type AvailabilityStatus,
  type CollectionTag,
  type DiscountType,
  type DynamicCategory,
  type HeroSlideConfig,
  type JewelryCategory,
  type JewelryItem,
  type JewelryItemInput,
  type MakingChargesType,
  type MetalPurity,
  type MetalRate,
  type OccasionType,
  type StoreSettings,
  type StorefrontVisuals,
  type VisitInquiry,
  type WeightPrecision,
} from '../types/jewelry';
import {
  compositeDirectBackground,
  compositeStudioImage,
  DIRECT_BG_PRESETS,
  extractCleanSubjectForDirectBg,
  getAiStudioWarmStatus,
  preloadAiStudioModel,
  prepareDirectJewelryBlob,
  processNoisyJewelryImage,
  STUDIO_BACKDROPS,
  type AiWarmStatus,
  type StudioBackdrop,
  type StudioFraming,
} from '../utils/aiImageStudio';
import {
  calculateNetWeight,
  calculatePriceBreakdown,
  formatINR,
  formatWeight,
  getPurityShortLabel,
  getRateForPurity,
  hasMetalPurity,
  resolveShareOrigin,
} from '../utils/pricing';

interface AdminPortalProps {
  rates: MetalRate[];
  items: JewelryItem[];
  settings: StoreSettings;
  visuals?: StorefrontVisuals;
  categories?: DynamicCategory[];
  onDataChanged: () => Promise<void>;
  onItemsUpdated?: (items: JewelryItem[]) => void;
  onCategoriesUpdated?: (categories: DynamicCategory[]) => void;
  onRatesUpdated?: (rates: MetalRate[]) => void;
  onSettingsUpdated?: (settings: StoreSettings) => void;
  onVisualsUpdated?: (visuals: StorefrontVisuals) => void;
  onClose: () => void;
}

type AdminTab = 'post' | 'rates' | 'inventory' | 'categories' | 'customers' | 'visuals' | 'inquiries';
type UploadMode = 'direct' | 'ai';

interface DirectUploadTask {
  id: string;
  file: File;
  fingerprint: string;
  previewUrl: string;
  status: 'queued' | 'preparing' | 'uploading' | 'done' | 'error' | 'cancelled';
  progress: number;
  error?: string;
  uploadedUrl?: string;
}

const ALLOWED_DIRECT_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_DIRECT_FILE_BYTES = 15 * 1024 * 1024;

interface ItemFormState {
  sku: string;
  name: string;
  category: JewelryCategory;
  categoryId?: string;
  metalPurity: MetalPurity;
  audience: AudienceType;
  occasion: OccasionType;
  collections: CollectionTag[];
  grossWeightStr: string;
  stoneWeightStr: string;
  wastagePercentStr: string;
  makingChargesType: MakingChargesType;
  makingChargesStr: string;
  stoneChargesStr: string;
  gstApplicable: boolean;
  discountType: DiscountType;
  discountValueStr: string;
  description: string;
  availability: AvailabilityStatus;
  coverImageUrl: string;
  cutoutImageUrl: string | null;
  galleryImages: string[];
  featured: boolean;
}

function createEmptyFormState(): ItemFormState {
  return {
    sku: '',
    name: '',
    category: 'Necklaces',
    metalPurity: 'NONE',
    audience: 'Women',
    occasion: 'None',
    collections: [],
    grossWeightStr: '',
    stoneWeightStr: '',
    wastagePercentStr: '',
    makingChargesType: 'flat',
    makingChargesStr: '',
    stoneChargesStr: '',
    gstApplicable: false, // Unchecked by default
    discountType: 'none',
    discountValueStr: '',
    description: '',
    availability: 'In Stock',
    coverImageUrl: '',
    cutoutImageUrl: null,
    galleryImages: [],
    featured: false,
  };
}

export function AdminPortal({
  rates,
  items,
  settings,
  visuals,
  categories = DEFAULT_CATEGORIES,
  onDataChanged,
  onItemsUpdated,
  onCategoriesUpdated,
  onRatesUpdated,
  onSettingsUpdated,
  onVisualsUpdated,
  onClose,
}: AdminPortalProps) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminUsername, setAdminUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loggedInUsername, setLoggedInUsername] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('post');
  const [toast, setToast] = useState<string | null>(null);
  const adminTabsDrag = useDragToScroll<HTMLDivElement>();

  // Security credential change form
  const [secCurrentPassword, setSecCurrentPassword] = useState('');
  const [secNewUsername, setSecNewUsername] = useState('');
  const [secNewPassword, setSecNewPassword] = useState('');
  const [secConfirmPassword, setSecConfirmPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);

  // Rates editor state (string so empty shows "Nil")
  const [rateEdits, setRateEdits] = useState<Record<string, string>>({});
  const [savingRates, setSavingRates] = useState(false);

  // Item form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ItemFormState>(() => createEmptyFormState());
  const [savingItem, setSavingItem] = useState(false);

  // Upload Mode ('direct' by default for millisecond uploads; switch to 'ai' for noisy backgrounds)
  const [uploadMode, setUploadMode] = useState<UploadMode>('direct');
  const [backdrop, setBackdrop] = useState<StudioBackdrop>('ivory-silk');
  const [studioFraming, setStudioFraming] = useState<StudioFraming>('standard');
  const [enhanceLuster, setEnhanceLuster] = useState(true);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [aiWarmStatus, setAiWarmStatus] = useState<AiWarmStatus>(() => getAiStudioWarmStatus());
  const [aiElapsedMs, setAiElapsedMs] = useState(0);
  const [aiDurationMs, setAiDurationMs] = useState<number | null>(null);
  const [aiCleaningMode, setAiCleaningMode] = useState<'instant' | 'neural' | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const [uploadQueue, setUploadQueue] = useState<DirectUploadTask[]>([]);
  const uploadControllersRef = useRef<Map<string, AbortController>>(new Map());
  const activeUploadsRef = useRef(0);
  const [originalPreview, setOriginalPreview] = useState<string | null>(null);
  const [cutoutDataUrl, setCutoutDataUrl] = useState<string | null>(null);
  const [studioDataUrl, setStudioDataUrl] = useState<string | null>(null);
  const [usedAiSeg, setUsedAiSeg] = useState<boolean | null>(null);
  const [aiOriginalUploadedUrl, setAiOriginalUploadedUrl] = useState<string | null>(null);
  const [aiTargetSlotUrl, setAiTargetSlotUrl] = useState<string | null>(null);
  const [aiApproved, setAiApproved] = useState(false);
  const [applyingAi, setApplyingAi] = useState(false);

  // Direct Upload custom background colour / custom background image state
  const [directBgActiveMode, setDirectBgActiveMode] = useState<'original' | 'custom'>('original');
  const [directLocalPreviewUrl, setDirectLocalPreviewUrl] = useState<string | null>(null);
  const [directBgOriginalUrl, setDirectBgOriginalUrl] = useState<string | null>(null);
  const [directBgCutoutUrl, setDirectBgCutoutUrl] = useState<string | null>(null);
  const [directBgCutoutForUrl, setDirectBgCutoutForUrl] = useState<string | null>(null);
  const [directBgPreviewUrl, setDirectBgPreviewUrl] = useState<string | null>(null);
  const [directBgColor, setDirectBgColor] = useState<string>('#FFFFFF');
  const [directBgCustomImgUrl, setDirectBgCustomImgUrl] = useState<string | null>(null);
  const [directBgBusy, setDirectBgBusy] = useState(false);
  const [directBgApproved, setDirectBgApproved] = useState(false);
  const [directBgNote, setDirectBgNote] = useState<string | null>(null);

  const [replacingGalleryIdx, setReplacingGalleryIdx] = useState<number | null>(null);
  const [audiencePrompted, setAudiencePrompted] = useState(false);
  const uploadingGallery = uploadQueue.some(
    (t) => t.status === 'queued' || t.status === 'preparing' || t.status === 'uploading'
  );

  // Inventory filter state
  const [invCategory, setInvCategory] = useState('All');
  const [invAudience, setInvAudience] = useState<string>('All');
  const [invCollection, setInvCollection] = useState<string>('All');
  const [invSearch, setInvSearch] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Inquiries & Store settings state
  const [inquiries, setInquiries] = useState<VisitInquiry[]>([]);
  const [deletingInquiryId, setDeletingInquiryId] = useState<number | null>(null);
  const [settingsEdit, setSettingsEdit] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Dynamic Category Management state
  const [newCatName, setNewCatName] = useState('');
  const [newCatGroup, setNewCatGroup] = useState<'GOLD' | 'SILVER'>('GOLD');
  const [creatingCat, setCreatingCat] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [deleteCatTarget, setDeleteCatTarget] = useState<{
    cat: DynamicCategory;
    linkedCount: number;
  } | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const [deletingCat, setDeletingCat] = useState(false);

  // Storefront Visuals Editor state (Gold Edit, Silver Edit, Men/Women/Kids, Occasions, Hero Slides)
  const [visualsEdit, setVisualsEdit] = useState<StorefrontVisuals>(
    visuals || DEFAULT_STOREFRONT_VISUALS
  );
  const [uploadingVisualKey, setUploadingVisualKey] = useState<string | null>(null);
  const [savingVisuals, setSavingVisuals] = useState(false);

  useEffect(() => {
    if (visuals) setVisualsEdit(visuals);
  }, [visuals]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    api
      .getAdminAuthStatus()
      .then((status) => {
        setAuthenticated(Boolean(status.authenticated));
        setLoggedInUsername(status.username);
        if (status.username) setSecNewUsername(status.username);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const r of rates) map[r.purityKey] = String(r.ratePerGram);
    setRateEdits(map);
  }, [rates]);

  useEffect(() => {
    setSettingsEdit(settings);
  }, [settings]);

  // Quietly warm up AI Studio model when admin selects AI Cleaner tab
  useEffect(() => {
    if (authenticated && uploadMode === 'ai' && aiWarmStatus === 'idle') {
      setAiWarmStatus('loading');
      void preloadAiStudioModel().then(setAiWarmStatus);
    }
  }, [authenticated, uploadMode, aiWarmStatus]);

  // Live timer while AI cleaner runs
  useEffect(() => {
    if (!aiStatus) {
      setAiElapsedMs(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => setAiElapsedMs(Date.now() - start), 100);
    return () => clearInterval(timer);
  }, [aiStatus]);

  // Cleanup object URLs & active uploads on unmount
  useEffect(() => {
    const controllers = uploadControllersRef.current;
    return () => {
      aiAbortRef.current?.abort();
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    };
  }, []);

  useEffect(() => {
    if (!form.categoryId) return;
    const matched = categories.find((c) => c.id === form.categoryId);
    if (matched && matched.name !== form.category) {
      setForm((prev) => ({ ...prev, category: matched.name }));
    }
  }, [categories, form.categoryId, form.category]);

  useEffect(() => {
    if (authenticated && activeTab === 'inquiries') {
      api.getInquiries().then(setInquiries).catch(() => {});
    }
  }, [authenticated, activeTab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!adminUsername.trim() || !passcode) {
      setAuthError('Please enter both your Jeweller Admin ID and Password.');
      return;
    }
    setLoggingIn(true);
    try {
      const res = await api.loginAdmin(passcode, adminUsername.trim());
      setAuthenticated(true);
      setLoggedInUsername(res.username);
      setSecNewUsername(res.username);
      setPasscode('');
    } catch (err: any) {
      setAuthError(err?.message || 'Invalid Admin ID or Password.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setAuthenticated(false);
    setLoggedInUsername(null);
    setAdminUsername('');
    setPasscode('');
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (secNewUsername.trim().length < 3) {
      showToast('Admin Username must be at least 3 characters.');
      return;
    }
    if (secNewPassword.length < 6) {
      showToast('New Password must be at least 6 characters.');
      return;
    }
    if (secNewPassword !== secConfirmPassword) {
      showToast('New Password and Confirm Password do not match.');
      return;
    }
    setSavingCreds(true);
    try {
      const res = await api.updateAdminCredentials({
        currentPassword: secCurrentPassword,
        newUsername: secNewUsername.trim(),
        newPassword: secNewPassword,
      });
      setLoggedInUsername(res.username);
      setSecCurrentPassword('');
      setSecNewPassword('');
      setSecConfirmPassword('');
      showToast(`Admin login updated cleanly for "${res.username}".`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update admin credentials.');
    } finally {
      setSavingCreds(false);
    }
  };

  // Numeric calculations from string fields
  const grossNum = Number(form.grossWeightStr) || 0;
  const stoneNum = Number(form.stoneWeightStr) || 0;
  const wastageNum = Number(form.wastagePercentStr) || 0;
  const makingNum = Number(form.makingChargesStr) || 0;
  const stoneChargeNum = Number(form.stoneChargesStr) || 0;
  const discountNum = Number(form.discountValueStr) || 0;

  const netWeight = calculateNetWeight(grossNum, stoneNum);
  const livePurityRate = getRateForPurity(rates, form.metalPurity);

  const pricePreview = calculatePriceBreakdown({
    grossWeight: grossNum,
    stoneWeight: stoneNum,
    netWeight,
    wastagePercent: wastageNum,
    makingChargesType: form.makingChargesType,
    makingCharges: makingNum,
    stoneCharges: stoneChargeNum,
    gstApplicable: form.gstApplicable,
    discountType: form.discountType,
    discountValue: discountNum,
    ratePerGram: livePurityRate,
  });

  const syncGalleryState = (
    nextGallery: string[],
    extra?: Partial<Pick<ItemFormState, 'coverImageUrl' | 'cutoutImageUrl'>>
  ) => {
    const clean = Array.from(new Set(nextGallery.filter(Boolean)));
    setForm((f) => ({
      ...f,
      galleryImages: clean,
      coverImageUrl: extra?.coverImageUrl !== undefined ? extra.coverImageUrl : clean[0] || '',
      cutoutImageUrl: extra?.cutoutImageUrl !== undefined ? extra.cutoutImageUrl : f.cutoutImageUrl,
    }));
  };

  const runDirectUploadTask = async (task: DirectUploadTask) => {
    const controller = new AbortController();
    uploadControllersRef.current.set(task.id, controller);
    activeUploadsRef.current += 1;

    try {
      setUploadQueue((q) =>
        q.map((t) => (t.id === task.id ? { ...t, status: 'preparing', progress: 10, error: undefined } : t))
      );
      const blob = await prepareDirectJewelryBlob(task.file, 1280, controller.signal);

      setUploadQueue((q) =>
        q.map((t) => (t.id === task.id ? { ...t, status: 'uploading', progress: 25 } : t))
      );
      const uploaded = await api.uploadImageFile(
        blob,
        (pct) => {
          setUploadQueue((q) =>
            q.map((t) =>
              t.id === task.id
                ? { ...t, progress: Math.max(25, Math.min(99, 25 + Math.round(pct * 0.75))) }
                : t
            )
          );
        },
        controller.signal
      );

      setUploadQueue((q) =>
        q.map((t) =>
          t.id === task.id
            ? { ...t, status: 'done', progress: 100, uploadedUrl: uploaded.url, error: undefined }
            : t
        )
      );
      setOriginalPreview(null);
      setCutoutDataUrl(null);
      setAiOriginalUploadedUrl(null);
      setAiTargetSlotUrl(null);
      setAiApproved(false);
      setUsedAiSeg(null);
      setAiDurationMs(null);
      setForm((f) => {
        const combined = Array.from(new Set([...f.galleryImages, uploaded.url].filter(Boolean)));
        const nextCover = f.coverImageUrl || combined[0] || '';
        const ordered = nextCover ? [nextCover, ...combined.filter((u) => u !== nextCover)] : combined;
        return {
          ...f,
          coverImageUrl: ordered[0] || '',
          cutoutImageUrl: null,
          galleryImages: ordered,
        };
      });
      setStudioDataUrl((prev) => (!prev || prev === task.previewUrl ? uploaded.url : prev));
      setDirectBgOriginalUrl((prev) => (!prev || prev === task.previewUrl ? uploaded.url : prev));
      setAudiencePrompted(true);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setUploadQueue((q) =>
          q.map((t) => (t.id === task.id ? { ...t, status: 'cancelled', error: 'Cancelled' } : t))
        );
      } else {
        setUploadQueue((q) =>
          q.map((t) =>
            t.id === task.id
              ? { ...t, status: 'error', error: err?.message || 'Upload failed' }
              : t
          )
        );
      }
    } finally {
      uploadControllersRef.current.delete(task.id);
      activeUploadsRef.current = Math.max(0, activeUploadsRef.current - 1);
    }
  };

  useEffect(() => {
    const queued = uploadQueue.filter((t) => t.status === 'queued');
    if (queued.length === 0 || activeUploadsRef.current >= 2) return;
    const slots = Math.min(queued.length, 2 - activeUploadsRef.current);
    for (let i = 0; i < slots; i++) {
      void runDirectUploadTask(queued[i]);
    }
  }, [uploadQueue]);

  const enqueueDirectFiles = (files: File[]) => {
    const existingFingerprints = new Set(
      uploadQueue.filter((t) => t.status !== 'cancelled' && t.status !== 'error').map((t) => t.fingerprint)
    );
    const nextTasks: DirectUploadTask[] = [];
    let skippedDupes = 0;
    const errors: string[] = [];

    for (const file of files) {
      const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;
      if (existingFingerprints.has(fingerprint)) {
        skippedDupes++;
        continue;
      }
      if (file.type && !ALLOWED_DIRECT_MIME.has(file.type.toLowerCase())) {
        errors.push(`${file.name}: unsupported file format (use JPG, PNG, WebP, or AVIF).`);
        continue;
      }
      if (file.size > MAX_DIRECT_FILE_BYTES) {
        errors.push(`${file.name}: exceeds 15 MB limit.`);
        continue;
      }
      existingFingerprints.add(fingerprint);
      nextTasks.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        fingerprint,
        previewUrl: URL.createObjectURL(file),
        status: 'queued',
        progress: 0,
      });
    }

    if (nextTasks.length > 0) {
      const firstPreview = nextTasks[0].previewUrl;
      setUploadQueue((q) => [...q, ...nextTasks]);
      // Show uploaded photo instantaneously (< 5ms) before network upload finishes
      if (!form.coverImageUrl) {
        setDirectLocalPreviewUrl(firstPreview);
        setStudioDataUrl(firstPreview);
        setDirectBgOriginalUrl(firstPreview);
        setOriginalPreview(null);
        setAudiencePrompted(true);
        if (directBgActiveMode === 'custom') {
          void applyDirectBackgroundChoice({ sourceOverrideUrl: firstPreview });
        }
      }
    }
    if (errors.length > 0) {
      showToast(errors[0]);
    } else if (skippedDupes > 0) {
      showToast(
        nextTasks.length > 0
          ? `Added ${nextTasks.length} photo(s); skipped ${skippedDupes} duplicate(s).`
          : `Skipped ${skippedDupes} duplicate file(s) already in queue.`
      );
    } else if (nextTasks.length > 0) {
      showToast(
        nextTasks.length > 1
          ? `Preview ready! Uploading ${nextTasks.length} photos in background...`
          : 'Preview ready! Saving photo in background...'
      );
    }
  };

  const handleCancelUploadTask = (id: string) => {
    const ctrl = uploadControllersRef.current.get(id);
    if (ctrl) ctrl.abort();
    setUploadQueue((q) =>
      q.map((t) => (t.id === id ? { ...t, status: 'cancelled', error: 'Cancelled' } : t))
    );
  };

  const handleRetryUploadTask = (id: string) => {
    setUploadQueue((q) =>
      q.map((t) => (t.id === id ? { ...t, status: 'queued', progress: 0, error: undefined } : t))
    );
  };

  const handleRemoveUploadTask = (id: string) => {
    const ctrl = uploadControllersRef.current.get(id);
    if (ctrl) ctrl.abort();
    setUploadQueue((q) => {
      const target = q.find((t) => t.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return q.filter((t) => t.id !== id);
    });
  };

  const handleCancelAiCleaning = () => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiStatus(null);
    showToast('AI Studio cleaning cancelled.');
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    e.target.value = '';

    if (uploadMode === 'direct') {
      enqueueDirectFiles(files);
      return;
    }

    const aiCtrl = new AbortController();
    aiAbortRef.current = aiCtrl;
    try {
      // AI Studio Cleaner mode: run original preservation upload & ultra-fast AI cleaning in parallel
      setAiDurationMs(null);
      setAiCleaningMode(null);
      setAiStatus('Cleaning noisy background & saving original...');

      const uploadPromise = Promise.all(
        files.map(async (file) => {
          const blob = await prepareDirectJewelryBlob(file, 1024, aiCtrl.signal);
          return api.uploadImageFile(blob, undefined, aiCtrl.signal);
        })
      );
      const cleanPromise = processNoisyJewelryImage(files[0], {
        backdrop,
        enhanceLuster,
        framing: studioFraming,
        signal: aiCtrl.signal,
        onStage: (stage) => setAiStatus(stage),
      });

      const [untouchedUploads, result] = await Promise.all([uploadPromise, cleanPromise]);
      const untouchedUrls = untouchedUploads.map((u) => u.url);

      setOriginalPreview(result.originalDataUrl);
      setCutoutDataUrl(result.cutoutDataUrl);
      setStudioDataUrl(result.studioDataUrl);
      setUsedAiSeg(result.usedAiSegmentation);
      setAiCleaningMode(result.cleaningMode || 'instant');
      setAiDurationMs(result.durationMs);
      if (result.cleaningMode === 'neural') setAiWarmStatus('ready');
      setAiOriginalUploadedUrl(untouchedUrls[0]);
      setAiTargetSlotUrl(untouchedUrls[0]);
      setAiApproved(false);

      // Keep untouched original in the item until the admin reviews & explicitly approves the AI studio preview
      setForm((f) => {
        const combined = Array.from(new Set([...f.galleryImages, ...untouchedUrls].filter(Boolean)));
        const nextCover = f.coverImageUrl || combined[0] || '';
        const ordered = nextCover
          ? [nextCover, ...combined.filter((u) => u !== nextCover)]
          : combined;
        return {
          ...f,
          coverImageUrl: ordered[0] || '',
          galleryImages: ordered,
        };
      });

      setAiStatus(null);
      setAudiencePrompted(true);
      const speedLabel =
        result.durationMs < 1000
          ? `${result.durationMs} ms`
          : `${(result.durationMs / 1000).toFixed(1)}s`;
      showToast(`AI Studio preview ready in ${speedLabel}! Compare & click Approve.`);
    } catch (err: any) {
      setAiStatus(null);
      if (err?.name !== 'AbortError') {
        showToast(`Image error: ${err?.message || 'Failed to process image'}`);
      }
    } finally {
      if (aiAbortRef.current === aiCtrl) aiAbortRef.current = null;
    }
  };

  const handleApproveAiEnhanced = async () => {
    if (!studioDataUrl || !cutoutDataUrl) return;
    setApplyingAi(true);
    setAiStatus('Saving approved AI studio image...');
    try {
      const [studioUpload, cutoutUpload] = await Promise.all([
        api.uploadImage(studioDataUrl),
        api.uploadImage(cutoutDataUrl),
      ]);
      const targetUrl = aiTargetSlotUrl || form.galleryImages[0] || form.coverImageUrl;
      setForm((f) => {
        const baseGallery =
          f.galleryImages.length > 0 ? f.galleryImages : f.coverImageUrl ? [f.coverImageUrl] : [];
        let replaced = false;
        const mapped = baseGallery.map((url) => {
          if (!replaced && url === targetUrl) {
            replaced = true;
            return studioUpload.url;
          }
          return url;
        });
        const nextGallery = replaced ? mapped : [studioUpload.url, ...mapped];
        const clean = Array.from(new Set(nextGallery.filter(Boolean)));
        const nextCover =
          f.coverImageUrl === targetUrl || !f.coverImageUrl ? studioUpload.url : clean[0] || studioUpload.url;
        return {
          ...f,
          coverImageUrl: nextCover,
          cutoutImageUrl: cutoutUpload.url,
          galleryImages: clean,
        };
      });
      setAiTargetSlotUrl(studioUpload.url);
      setAiApproved(true);
      showToast('AI Studio enhanced image approved & applied!');
    } catch (err: any) {
      showToast(`Failed to apply AI image: ${err?.message || 'Error'}`);
    } finally {
      setAiStatus(null);
      setApplyingAi(false);
    }
  };

  const handleUseOriginalUntouched = () => {
    if (!aiOriginalUploadedUrl) return;
    const prevTarget = aiTargetSlotUrl;
    setForm((f) => {
      const baseGallery =
        f.galleryImages.length > 0 ? f.galleryImages : f.coverImageUrl ? [f.coverImageUrl] : [];
      let restored = false;
      const mapped = baseGallery.map((url) => {
        if (!restored && prevTarget && url === prevTarget) {
          restored = true;
          return aiOriginalUploadedUrl;
        }
        return url;
      });
      const clean = Array.from(
        new Set((restored ? mapped : [aiOriginalUploadedUrl, ...mapped]).filter(Boolean))
      );
      const nextCover =
        prevTarget && f.coverImageUrl === prevTarget ? aiOriginalUploadedUrl : clean[0] || aiOriginalUploadedUrl;
      return {
        ...f,
        coverImageUrl: nextCover,
        cutoutImageUrl: null,
        galleryImages: clean,
      };
    });
    setAiTargetSlotUrl(aiOriginalUploadedUrl);
    setAiApproved(false);
    showToast('Using untouched original photo.');
  };

  const handleRecomposite = async (
    nextBackdrop: StudioBackdrop,
    nextLuster: boolean,
    nextFraming: StudioFraming = studioFraming
  ) => {
    setBackdrop(nextBackdrop);
    setEnhanceLuster(nextLuster);
    setStudioFraming(nextFraming);
    if (!cutoutDataUrl) return;
    setAiStatus('Updating AI preview...');
    try {
      const updatedStudio = await compositeStudioImage(
        cutoutDataUrl,
        nextBackdrop,
        nextLuster,
        900,
        nextFraming
      );
      setStudioDataUrl(updatedStudio);
      setAiApproved(false);
      showToast('Preview updated — click Approve to apply.');
    } finally {
      setAiStatus(null);
    }
  };

  const handleCleanExistingPhoto = async (sourceUrl: string, forceDeepAi = false) => {
    if (!sourceUrl || aiStatus) return;
    setUploadMode('ai');
    setAiDurationMs(null);
    setAiCleaningMode(null);
    const aiCtrl = new AbortController();
    aiAbortRef.current = aiCtrl;
    setAiStatus(forceDeepAi ? 'Running Deep Neural AI background pass...' : 'Cleaning photo in AI Studio...');
    try {
      const result = await processNoisyJewelryImage(sourceUrl, {
        backdrop,
        enhanceLuster,
        framing: studioFraming,
        forceDeepAi,
        signal: aiCtrl.signal,
        onStage: (stage) => setAiStatus(stage),
      });
      setOriginalPreview(result.originalDataUrl);
      setCutoutDataUrl(result.cutoutDataUrl);
      setStudioDataUrl(result.studioDataUrl);
      setUsedAiSeg(result.usedAiSegmentation);
      setAiCleaningMode(result.cleaningMode || (forceDeepAi ? 'neural' : 'instant'));
      setAiDurationMs(result.durationMs);
      if (result.cleaningMode === 'neural') setAiWarmStatus('ready');
      setAiOriginalUploadedUrl(aiOriginalUploadedUrl || sourceUrl);
      setAiTargetSlotUrl(aiTargetSlotUrl || sourceUrl);
      setAiApproved(false);
      const speedLabel =
        result.durationMs < 1000
          ? `${result.durationMs} ms`
          : `${(result.durationMs / 1000).toFixed(1)}s`;
      showToast(`AI Studio preview ready in ${speedLabel}! Compare and click Approve.`);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        showToast(`AI Cleaner error: ${err?.message || 'Failed to clean photo'}`);
      }
    } finally {
      setAiStatus(null);
      if (aiAbortRef.current === aiCtrl) aiAbortRef.current = null;
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    enqueueDirectFiles(files);
  };

  const handleReplaceGalleryImage = async (idx: number, file?: File) => {
    if (!file) return;
    if (file.type && !ALLOWED_DIRECT_MIME.has(file.type.toLowerCase())) {
      showToast('Unsupported image format. Use JPG, PNG, WebP, or AVIF.');
      return;
    }
    if (file.size > MAX_DIRECT_FILE_BYTES) {
      showToast('Image file must be under 15 MB.');
      return;
    }
    setReplacingGalleryIdx(idx);
    try {
      const blob = await prepareDirectJewelryBlob(file, 1280);
      const uploaded = await api.uploadImageFile(blob);
      const oldUrl = form.galleryImages[idx];
      const nextGallery = form.galleryImages.map((u, i) => (i === idx ? uploaded.url : u));
      syncGalleryState(nextGallery, {
        coverImageUrl: idx === 0 || form.coverImageUrl === oldUrl ? uploaded.url : form.coverImageUrl,
      });
      if (idx === 0) setStudioDataUrl(uploaded.url);
      showToast(`Replaced image #${idx + 1}.`);
    } catch (err: any) {
      showToast(`Replace failed: ${err?.message || 'Error'}`);
    } finally {
      setReplacingGalleryIdx(null);
    }
  };

  const handleMoveGalleryImage = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= form.galleryImages.length) return;
    const nextGallery = [...form.galleryImages];
    const [moved] = nextGallery.splice(idx, 1);
    nextGallery.splice(targetIdx, 0, moved);
    syncGalleryState(nextGallery, { coverImageUrl: nextGallery[0] || '' });
    if (nextGallery[0]) setStudioDataUrl(nextGallery[0]);
  };

  const handleSetPrimaryImage = (idx: number) => {
    if (idx <= 0 || idx >= form.galleryImages.length) return;
    const selected = form.galleryImages[idx];
    const nextGallery = [selected, ...form.galleryImages.filter((_, i) => i !== idx)];
    syncGalleryState(nextGallery, { coverImageUrl: selected });
    setStudioDataUrl(selected);
    showToast('Updated primary cover photo!');
  };

  const resetDirectBackgroundState = () => {
    setDirectBgActiveMode('original');
    setDirectBgPreviewUrl(null);
    setDirectBgCutoutUrl(null);
    setDirectBgCutoutForUrl(null);
    setDirectBgCustomImgUrl(null);
    setDirectBgApproved(false);
    setDirectBgNote(null);
  };

  const applyDirectBackgroundChoice = async (opts: {
    color?: string;
    bgImgDataUrl?: string | null;
    forceNeural?: boolean;
    sourceOverrideUrl?: string;
  }) => {
    const nextColor = opts.color ?? directBgColor;
    const nextBgImg = opts.bgImgDataUrl === undefined ? directBgCustomImgUrl : opts.bgImgDataUrl;
    setDirectBgActiveMode('custom');
    setDirectBgColor(nextColor);
    setDirectBgCustomImgUrl(nextBgImg);
    setDirectBgNote(null);

    const activeCover =
      opts.sourceOverrideUrl ||
      directBgOriginalUrl ||
      directLocalPreviewUrl ||
      form.coverImageUrl ||
      form.galleryImages[0] ||
      '';
    if (!activeCover) {
      // Pre-selected before uploading photo: choice stays highlighted at the top and auto-applies on upload
      return;
    }
    if (directBgBusy) return;

    // Prefer in-memory local blob URL when available for instant zero-network cutout
    const matchingTask = uploadQueue.find((t) => t.uploadedUrl === activeCover || t.previewUrl === activeCover);
    const localFastSource = matchingTask?.previewUrl || activeCover;

    setDirectBgOriginalUrl(activeCover);
    setDirectBgBusy(true);

    try {
      let cutout = directBgCutoutUrl;
      if (!cutout || directBgCutoutForUrl !== localFastSource || opts.forceNeural) {
        const extracted = await extractCleanSubjectForDirectBg(localFastSource, {
          forceNeural: opts.forceNeural,
        });
        if (!extracted.separated) {
          setDirectBgPreviewUrl(null);
          setDirectBgApproved(false);
          setDirectBgNote(
            'Background edges blend closely with this jewellery piece — retaining untouched original photo to protect details.'
          );
          showToast('Retained original photo so jewellery edges stay 100% intact.');
          return;
        }
        cutout = extracted.cutoutDataUrl;
        setDirectBgCutoutUrl(cutout);
        setDirectBgCutoutForUrl(localFastSource);
      }

      const composited = await compositeDirectBackground(cutout, {
        color: nextColor,
        backgroundImageUrl: nextBgImg || undefined,
        size: 960,
      });
      setDirectBgPreviewUrl(composited);
      setDirectBgApproved(false);
    } catch (err: any) {
      showToast(`Background preview failed: ${err?.message || 'Error'}`);
    } finally {
      setDirectBgBusy(false);
    }
  };

  const handleDirectBgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type && !ALLOWED_DIRECT_MIME.has(file.type.toLowerCase())) {
      showToast('Unsupported background format. Use JPG, PNG, WebP, or AVIF.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const bgUrl = String(reader.result || '');
      if (bgUrl) void applyDirectBackgroundChoice({ bgImgDataUrl: bgUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleApproveDirectBackground = async () => {
    if (!directBgPreviewUrl) return;
    setDirectBgBusy(true);
    try {
      const res = await api.uploadImage(directBgPreviewUrl);
      const orig = directBgOriginalUrl || form.coverImageUrl;
      setForm((f) => {
        const rest = f.galleryImages.filter((u) => u !== res.url && u !== orig);
        const preservedOrig = orig ? [orig] : [];
        // Replace cover with approved customized photo while keeping untouched original safely in gallery
        const nextGallery = [res.url, ...preservedOrig, ...rest];
        return {
          ...f,
          coverImageUrl: res.url,
          cutoutImageUrl: null,
          galleryImages: nextGallery,
        };
      });
      setStudioDataUrl(res.url);
      setDirectBgApproved(true);
      showToast('Custom background approved & applied! Untouched original kept in gallery.');
    } catch (err: any) {
      showToast(`Failed to apply background: ${err?.message || 'Error'}`);
    } finally {
      setDirectBgBusy(false);
    }
  };

  const handleRevertDirectBackground = () => {
    const orig = directBgOriginalUrl;
    if (orig) {
      setForm((f) => {
        const nextGallery = [orig, ...f.galleryImages.filter((u) => u !== orig)];
        return {
          ...f,
          coverImageUrl: orig,
          galleryImages: nextGallery,
        };
      });
      setStudioDataUrl(orig);
    }
    resetDirectBackgroundState();
    showToast('Reverted to original untouched jewellery image.');
  };

  const handleRemoveGalleryImage = (idx: number) => {
    const removedUrl = form.galleryImages[idx];
    const nextGallery = form.galleryImages.filter((_, i) => i !== idx);
    const nextCover =
      idx === 0 || form.coverImageUrl === removedUrl ? nextGallery[0] || '' : form.coverImageUrl;
    syncGalleryState(nextGallery, { coverImageUrl: nextCover });
    if (nextGallery.length === 0) {
      setOriginalPreview(null);
      setCutoutDataUrl(null);
      setStudioDataUrl(null);
      setAiOriginalUploadedUrl(null);
      setAiTargetSlotUrl(null);
      setAiApproved(false);
      setDirectLocalPreviewUrl(null);
      setDirectBgOriginalUrl(null);
      resetDirectBackgroundState();
    } else if (idx === 0) {
      setStudioDataUrl(nextGallery[0]);
      setDirectLocalPreviewUrl(null);
      setDirectBgOriginalUrl(nextGallery[0]);
      resetDirectBackgroundState();
    }
  };

  const toggleCollectionTag = (tag: CollectionTag) => {
    setForm((f) => {
      const exists = f.collections.includes(tag);
      return {
        ...f,
        collections: exists ? f.collections.filter((c) => c !== tag) : [...f.collections, tag],
      };
    });
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.coverImageUrl) {
      showToast('Please upload a jewelry photo first.');
      return;
    }
    setSavingItem(true);
    try {
      const matchedCat =
        categories.find((c) => c.id === form.categoryId) ||
        categories.find(
          (c) =>
            c.name.toLowerCase() === form.category.toLowerCase() &&
            (form.metalPurity === '999_SILVER' ? c.metalGroup === 'SILVER' : c.metalGroup === 'GOLD')
        ) ||
        categories.find((c) => c.name.toLowerCase() === form.category.toLowerCase());

      const payload: JewelryItemInput = {
        sku: form.sku,
        name: form.name,
        category: matchedCat ? matchedCat.name : form.category,
        categoryId: matchedCat?.id,
        metalPurity: form.metalPurity,
        audience: form.audience,
        occasion: form.occasion,
        collections: form.collections,
        grossWeight: grossNum,
        stoneWeight: stoneNum,
        netWeight,
        wastagePercent: wastageNum,
        makingChargesType: form.makingChargesType,
        makingCharges: makingNum,
        stoneCharges: stoneChargeNum,
        gstApplicable: form.gstApplicable,
        discountType: form.discountType,
        discountValue: discountNum,
        useLiveRate: true,
        customRatePerGram: 0,
        description: form.description,
        availability: form.availability,
        coverImageUrl: form.coverImageUrl,
        cutoutImageUrl: form.cutoutImageUrl,
        galleryImages: form.galleryImages,
        featured: form.featured,
      };
      if (editingId) {
        const updated = await api.updateItem(editingId, payload);
        onItemsUpdated?.(items.map((it) => (it.id === editingId ? updated : it)));
        showToast('Item updated and synced live!');
      } else {
        const created = await api.createItem(payload);
        onItemsUpdated?.([created, ...items]);
        showToast('Published live! Form reset to Nil for your next item.');
      }
      void onDataChanged();
      setEditingId(null);
      setForm(createEmptyFormState());
      setOriginalPreview(null);
      setCutoutDataUrl(null);
      setStudioDataUrl(null);
      setAiOriginalUploadedUrl(null);
      setAiTargetSlotUrl(null);
      setAiApproved(false);
      setUsedAiSeg(null);
      setAudiencePrompted(false);
      setDirectLocalPreviewUrl(null);
      setDirectBgOriginalUrl(null);
      resetDirectBackgroundState();
    } catch (err: any) {
      showToast(`Save failed: ${err?.message}`);
    } finally {
      setSavingItem(false);
    }
  };

  const startEditItem = (item: JewelryItem) => {
    const matchedCat =
      categories.find((c) => c.id === item.categoryId) ||
      categories.find(
        (c) =>
          c.name.toLowerCase() === item.category.toLowerCase() &&
          (item.metalPurity === '999_SILVER' ? c.metalGroup === 'SILVER' : c.metalGroup === 'GOLD')
      ) ||
      categories.find((c) => c.name.toLowerCase() === item.category.toLowerCase());
    const initialGallery = Array.from(
      new Set([item.coverImageUrl, ...(item.galleryImages || [])].filter(Boolean))
    );
    setEditingId(item.id);
    setForm({
      sku: item.sku,
      name: item.name,
      category: matchedCat ? matchedCat.name : item.category,
      categoryId: matchedCat?.id || item.categoryId,
      metalPurity: item.metalPurity,
      audience: item.audience || 'Women',
      occasion: item.occasion || 'None',
      collections: Array.isArray(item.collections) ? item.collections : [],
      grossWeightStr: item.grossWeight ? String(item.grossWeight) : '',
      stoneWeightStr: item.stoneWeight ? String(item.stoneWeight) : '',
      wastagePercentStr: item.wastagePercent ? String(item.wastagePercent) : '',
      makingChargesType: item.makingChargesType || 'flat',
      makingChargesStr: item.makingCharges ? String(item.makingCharges) : '',
      stoneChargesStr: item.stoneCharges ? String(item.stoneCharges) : '',
      gstApplicable: Boolean(item.gstApplicable),
      discountType: item.discountType || 'none',
      discountValueStr: item.discountValue ? String(item.discountValue) : '',
      description: item.description,
      availability: item.availability,
      coverImageUrl: initialGallery[0] || item.coverImageUrl,
      cutoutImageUrl: item.cutoutImageUrl,
      galleryImages: initialGallery,
      featured: item.featured,
    });
    setStudioDataUrl(initialGallery[0] || item.coverImageUrl);
    setOriginalPreview(null);
    setCutoutDataUrl(null);
    setAiOriginalUploadedUrl(null);
    setAiTargetSlotUrl(null);
    setAiApproved(false);
    setUsedAiSeg(null);
    setDirectLocalPreviewUrl(null);
    setDirectBgOriginalUrl(initialGallery[0] || item.coverImageUrl || null);
    resetDirectBackgroundState();
    setActiveTab('post');
  };

  const handleDeleteItem = async (id: number) => {
    setDeletingId(id);
    try {
      await api.deleteItem(id);
      onItemsUpdated?.(items.filter((it) => it.id !== id));
      void onDataChanged();
      showToast('Item deleted from catalog.');
    } catch (err: any) {
      showToast(`Delete failed: ${err?.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      const payload = Object.entries(rateEdits).map(([purityKey, strVal]) => ({
        purityKey,
        ratePerGram: Number(strVal),
      }));
      if (payload.some((p) => !Number.isFinite(p.ratePerGram) || p.ratePerGram <= 0)) {
        showToast('Please enter valid metal rates above Nil before saving.');
        setSavingRates(false);
        return;
      }
      const nextRates = await api.updateRates(payload);
      onRatesUpdated?.(nextRates);
      void onDataChanged();
      showToast("Today's rates updated & all posted items recalculated automatically!");
    } catch (err: any) {
      showToast(`Rate update failed: ${err?.message}`);
    } finally {
      setSavingRates(false);
    }
  };

  const handleDeleteInquiry = async (id: number) => {
    setDeletingInquiryId(id);
    try {
      await api.deleteInquiry(id);
      setInquiries((prev) => prev.filter((inq) => inq.id !== id));
      showToast('Visit request deleted.');
    } catch (err: any) {
      showToast(`Delete visit failed: ${err?.message}`);
    } finally {
      setDeletingInquiryId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const footerPhoneClean = (settingsEdit.footerPhone ?? '').trim();
    if (footerPhoneClean) {
      const digits = footerPhoneClean.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) {
        showToast('Please enter a valid contact phone number (10-13 digits).');
        return;
      }
    }
    setSavingSettings(true);
    try {
      const savedSettings = await api.updateSettings(settingsEdit);
      onSettingsUpdated?.(savedSettings);
      void onDataChanged();
      showToast('Showroom, precision & footer settings saved live!');
    } catch (err: any) {
      showToast(`Settings update failed: ${err?.message}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const persistVisualsState = async (nextVisuals: StorefrontVisuals, msg: string) => {
    setSavingVisuals(true);
    try {
      const saved = await api.updateVisuals({
        goldCircles: nextVisuals.goldCircles,
        silverCircles: nextVisuals.silverCircles,
        audienceImages: nextVisuals.audienceImages,
        occasionImages: nextVisuals.occasionImages,
        heroSlides: nextVisuals.heroSlides,
      });
      setVisualsEdit(saved);
      onVisualsUpdated?.(saved);
      void onDataChanged();
      showToast(msg);
    } catch (err: any) {
      showToast(`Visual update failed: ${err?.message}`);
    } finally {
      setSavingVisuals(false);
    }
  };

  const handleCirclePhotoUpload = async (
    group: 'goldCircles' | 'silverCircles' | 'audienceImages' | 'occasionImages',
    key: string,
    file?: File
  ) => {
    if (!file) return;
    const lockId = `${group}:${key}`;
    setUploadingVisualKey(lockId);
    try {
      const blob = await prepareDirectJewelryBlob(file, 1000);
      const uploaded = await api.uploadImageFile(blob);
      const next: StorefrontVisuals = {
        ...visualsEdit,
        [group]: {
          ...visualsEdit[group],
          [key]: uploaded.url,
        },
      };
      setVisualsEdit(next);
      await persistVisualsState(next, `Updated "${key}" image live on customer page!`);
    } catch (err: any) {
      showToast(`Upload failed for ${key}: ${err?.message}`);
    } finally {
      setUploadingVisualKey(null);
    }
  };

  const handleHeroImageUpload = async (slideIdx: number, file?: File) => {
    if (!file) return;
    const lockId = `hero:${slideIdx}`;
    setUploadingVisualKey(lockId);
    try {
      const blob = await prepareDirectJewelryBlob(file, 960);
      const uploaded = await api.uploadImageFile(blob);
      const nextSlides = visualsEdit.heroSlides.map((s, idx) =>
        idx === slideIdx ? { ...s, image: uploaded.url } : s
      );
      const next: StorefrontVisuals = { ...visualsEdit, heroSlides: nextSlides };
      setVisualsEdit(next);
      await persistVisualsState(next, `Hero slide #${slideIdx + 1} photo updated live!`);
    } catch (err: any) {
      showToast(`Hero photo upload failed: ${err?.message}`);
    } finally {
      setUploadingVisualKey(null);
    }
  };

  const handleUpdateHeroSlideField = <K extends keyof HeroSlideConfig>(
    slideIdx: number,
    field: K,
    value: HeroSlideConfig[K]
  ) => {
    setVisualsEdit((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.map((s, idx) =>
        idx === slideIdx ? { ...s, [field]: value } : s
      ),
    }));
  };

  const handleAddHeroSlide = () => {
    const newSlide: HeroSlideConfig = {
      id: `slide-${Date.now()}`,
      eyebrow: 'Featured Showroom Showcase',
      title: 'New Heritage Collection',
      subtitle: 'Handcrafted BIS 916 KDM gold & 999 silver ornaments at Raza Jewel, Tadipatri.',
      image: '/images/kasu-haram.svg',
      category: 'Necklaces',
      badge: 'New Showcase',
    };
    setVisualsEdit((prev) => ({
      ...prev,
      heroSlides: [...prev.heroSlides, newSlide],
    }));
  };

  const handleDeleteHeroSlide = async (slideIdx: number) => {
    if (visualsEdit.heroSlides.length <= 1) {
      showToast('At least one hero banner slide must remain.');
      return;
    }
    const nextSlides = visualsEdit.heroSlides.filter((_, idx) => idx !== slideIdx);
    const next = { ...visualsEdit, heroSlides: nextSlides };
    setVisualsEdit(next);
    await persistVisualsState(next, 'Hero slide removed.');
  };

  const selectedInvCat = categories.find((c) => c.id === invCategory || c.name === invCategory);

  const filteredInventory = items.filter((item) => {
    const itemMetalGroup = item.metalPurity === '999_SILVER' ? 'SILVER' : 'GOLD';
    const matchCat =
      invCategory === 'All' ||
      item.categoryId === invCategory ||
      (selectedInvCat
        ? item.categoryId === selectedInvCat.id ||
          (!item.categoryId &&
            item.category.trim().toLowerCase() === selectedInvCat.name.trim().toLowerCase() &&
            itemMetalGroup === selectedInvCat.metalGroup)
        : item.category === invCategory);
    const matchAud = invAudience === 'All' || (item.audience || 'Women') === invAudience;
    const matchCol =
      invCollection === 'All' ||
      (Array.isArray(item.collections) && item.collections.includes(invCollection as CollectionTag));
    const q = invSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchCat && matchAud && matchCol && matchSearch;
  });

  const goldCategoriesList = categories.filter((c) => c.metalGroup === 'GOLD');
  const silverCategoriesList = categories.filter((c) => c.metalGroup === 'SILVER');

  const formDynamicCategories =
    form.metalPurity === '999_SILVER'
      ? silverCategoriesList
      : form.metalPurity === 'NONE'
        ? categories
        : goldCategoriesList;

  const hasSelectedFormCategory = formDynamicCategories.some(
    (c) => c.id === form.categoryId || c.name === form.category
  );

  const handlePurityChange = (nextPurity: MetalPurity) => {
    const nextList = nextPurity === '999_SILVER' ? silverCategoriesList : goldCategoriesList;
    const stillValid =
      nextPurity === 'NONE' ||
      nextList.some((c) => c.id === form.categoryId || c.name === form.category);
    const fallbackCat = nextList[0];
    setForm((prev) => ({
      ...prev,
      metalPurity: nextPurity,
      category: stillValid ? prev.category : fallbackCat?.name || prev.category,
      categoryId: stillValid ? prev.categoryId : fallbackCat?.id,
    }));
  };

  const countItemsInCategory = (cat: DynamicCategory) =>
    items.filter(
      (i) =>
        i.categoryId === cat.id ||
        (!i.categoryId &&
          i.category.trim().toLowerCase() === cat.name.trim().toLowerCase() &&
          (i.metalPurity === '999_SILVER' ? 'SILVER' : 'GOLD') === cat.metalGroup)
    ).length;

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (clean.length < 2) {
      showToast('Please enter a valid category name (at least 2 characters).');
      return;
    }
    setCreatingCat(true);
    try {
      const created = await api.createCategory({ name: clean, metalGroup: newCatGroup });
      setNewCatName('');
      onCategoriesUpdated?.([...categories, created]);
      void onDataChanged();
      showToast(`Added "${clean}" under ${newCatGroup === 'GOLD' ? 'Gold' : 'Silver'} Jewellery!`);
    } catch (err: any) {
      showToast(err?.message || 'Unable to create category.');
    } finally {
      setCreatingCat(false);
    }
  };

  const handleSaveRenameCategory = async (cat: DynamicCategory) => {
    const clean = editingCatName.trim();
    if (clean.length < 2) {
      showToast('Category name must be at least 2 characters.');
      return;
    }
    setSavingCat(true);
    try {
      const updated = await api.updateCategory(cat.id, { name: clean, metalGroup: cat.metalGroup });
      setEditingCatId(null);
      setEditingCatName('');
      onCategoriesUpdated?.(categories.map((c) => (c.id === cat.id ? updated : c)));
      const nextItems = items.map((item) => {
        const belongsById = item.categoryId === cat.id;
        const belongsByLegacy =
          !item.categoryId &&
          item.category.trim().toLowerCase() === cat.name.trim().toLowerCase() &&
          (item.metalPurity === '999_SILVER' ? 'SILVER' : 'GOLD') === cat.metalGroup;
        if (!belongsById && !belongsByLegacy) return item;
        return { ...item, categoryId: cat.id, category: updated.name };
      });
      onItemsUpdated?.(nextItems);
      if (form.categoryId === cat.id || form.category.toLowerCase() === cat.name.toLowerCase()) {
        setForm((prev) => ({ ...prev, categoryId: cat.id, category: updated.name }));
      }
      void onDataChanged();
      showToast(`Renamed category to "${clean}" & synced all products!`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to rename category.');
    } finally {
      setSavingCat(false);
    }
  };

  const promptDeleteCategory = (cat: DynamicCategory) => {
    const linkedCount = countItemsInCategory(cat);
    const firstAlternative =
      categories.find((c) => c.id !== cat.id && c.metalGroup === cat.metalGroup) ||
      categories.find((c) => c.id !== cat.id);
    setReassignTargetId(firstAlternative?.id || '');
    setDeleteCatTarget({ cat, linkedCount });
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCatTarget) return;
    setDeletingCat(true);
    try {
      await api.deleteCategory(
        deleteCatTarget.cat.id,
        deleteCatTarget.linkedCount > 0 ? reassignTargetId : undefined
      );
      const deletedCat = deleteCatTarget.cat;
      const targetCat = categories.find((c) => c.id === reassignTargetId);
      setDeleteCatTarget(null);
      const remainingCategories = categories.filter((c) => c.id !== deletedCat.id);
      onCategoriesUpdated?.(remainingCategories);
      if (targetCat) {
        const reassignedItems = items.map((item) => {
          const belongsById = item.categoryId === deletedCat.id;
          const belongsByLegacy =
            !item.categoryId &&
            item.category.trim().toLowerCase() === deletedCat.name.trim().toLowerCase() &&
            (item.metalPurity === '999_SILVER' ? 'SILVER' : 'GOLD') === deletedCat.metalGroup;
          if (!belongsById && !belongsByLegacy) return item;
          return { ...item, categoryId: targetCat.id, category: targetCat.name };
        });
        onItemsUpdated?.(reassignedItems);
      }
      if (invCategory === deletedCat.id) setInvCategory('All');
      void onDataChanged();
      showToast(
        deleteCatTarget.linkedCount > 0
          ? `Reassigned ${deleteCatTarget.linkedCount} items & deleted "${deletedCat.name}".`
          : `Deleted category "${deletedCat.name}".`
      );
    } catch (err: any) {
      showToast(err?.message || 'Unable to delete category.');
    } finally {
      setDeletingCat(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#EAD5B8] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#942134]" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip bg-gradient-to-br from-[#9B2438] via-[#8E1F32] to-[#7A1828] flex flex-col items-center justify-center p-3.5 sm:p-4 pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))]">
        <div className="w-full max-w-md mb-4 flex flex-wrap items-center justify-between gap-2 text-[#EFE0C6] text-xs px-1">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider sm:tracking-widest text-[10px] bg-[#7A1828]/80 border border-[#E7C882]/60 px-2.5 sm:px-3 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5 text-[#EBC97D] shrink-0" />
            Dedicated Admin Portal • /admin
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#F2E2C9] font-semibold hover:text-[#EBC97D] underline underline-offset-4 cursor-pointer shrink-0"
          >
            ← Back to Storefront
          </button>
        </div>

        <div className="w-full max-w-md bg-[#EAD5B8] rounded-3xl p-5 sm:p-8 shadow-2xl border-2 border-[#C99D46] space-y-5 sm:space-y-6 text-[#5E1623]">
          <div className="flex items-center gap-3 pb-4 border-b border-[#C89B42]/40">
            <RazaCrestLogo className="w-12 h-12 shrink-0 shadow-md" />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#831B2C] leading-tight">
                {settings.shopName}
              </h1>
              <p className="text-xs font-semibold text-[#942134]">
                Private Jeweller Sign-In (Separate From Customers)
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/55 p-3 flex items-start gap-2.5 text-[11px] text-[#831B2C] leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#942134] shrink-0 mt-0.5" />
            <span>
              Restricted to authorized <strong>{settings.shopName}</strong> owners &amp; staff.
              Customer accounts and Google Sign-In cannot post items or edit daily gold/silver rates.
            </span>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#831B2C] mb-1.5">
                Jeweller Admin ID / Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="Enter admin username"
                className="w-full px-4 py-3 rounded-xl bg-[#EFE0C6] border border-[#C89B42] text-sm text-[#521621] placeholder:text-[#7A544E]/70 focus:outline-none focus:border-[#942134] focus:ring-2 focus:ring-[#942134]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#831B2C] mb-1.5">
                Admin Password
              </label>
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter private admin password"
                  className="w-full pl-4 pr-11 py-3 rounded-xl bg-[#EFE0C6] border border-[#C89B42] text-sm text-[#521621] placeholder:text-[#7A544E]/70 focus:outline-none focus:border-[#942134] focus:ring-2 focus:ring-[#942134]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#942134] hover:text-[#731624] p-1"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-medium">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3.5 rounded-full bg-[#942134] text-[#F5E8D5] font-bold text-sm hover:bg-[#831B2C] transition cursor-pointer shadow-lg border border-[#C89B42]/50 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying Credentials...
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4 text-[#EBC97D]" />
                  Sign In to Admin Studio
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#DFC39D] pb-16 text-[#5E1623]">
      {/* Calm Light Red Velvet & Gold Admin Header */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#8E1F32] via-[#982235] to-[#831B2C] text-[#F2E2C9] border-b-2 border-[#E7C882] shadow-md pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] min-h-14 py-2 sm:py-0 sm:h-16 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#EBC97D] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-display text-[15px] min-[390px]:text-base sm:text-xl font-bold leading-snug sm:leading-none break-words">
                {settings.shopName} — Admin Studio
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#EBC97D]/85 leading-snug mt-0.5 truncate">
                Live Rates, Discounts &amp; Photo Studio
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {loggedInUsername && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#942134] border border-[#C89B42]/45 text-[11px] font-semibold text-[#EBC97D]">
                <UserCheck className="w-3.5 h-3.5" />
                {loggedInUsername}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 sm:px-4 py-1.5 rounded-full bg-gradient-to-r from-[#C89B42] to-[#EBC97D] text-[#521621] text-[11px] sm:text-xs font-bold hover:brightness-105 transition cursor-pointer whitespace-nowrap"
            >
              View Live Storefront
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#942134] border border-[#C89B42]/50 hover:bg-[#872036] text-[#F5E8D5] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Lock & Sign Out of Admin"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>

        {/* Admin Tabs */}
        <div
          ref={adminTabsDrag.scrollRef}
          {...adminTabsDrag.dragHandlers}
          className="max-w-7xl mx-auto px-3 sm:px-6 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] flex gap-1.5 overflow-x-auto no-scrollbar pb-2.5 lg:cursor-grab active:lg:cursor-grabbing select-none"
        >
          {(
            [
              { id: 'post', label: editingId ? 'Edit Item' : 'Post New Jewelry', icon: Plus },
              { id: 'rates', label: "Today's Metal Rates", icon: TrendingUp },
              { id: 'inventory', label: `Manage Catalog (${items.length})`, icon: Edit3 },
              { id: 'categories', label: `Manage Categories (${categories.length})`, icon: FolderTree },
              { id: 'customers', label: 'Customers & Reminders', icon: UserCheck },
              { id: 'visuals', label: 'Home Page Photos', icon: ImageIcon },
              { id: 'inquiries', label: 'Showroom & Visits', icon: Users },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#F5E8D5] text-[#831B2C] shadow-xs'
                  : 'bg-[#942134]/60 text-[#F5E8D5] hover:bg-[#942134]'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Toast Banner */}
      {toast && (
        <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 z-50 bg-[#831B2C] text-[#F5E8D5] px-4 py-3 rounded-2xl shadow-2xl border-2 border-[#C89B42] flex items-center gap-2 text-xs sm:text-sm max-w-full sm:max-w-md">
          <CheckCircle2 className="w-4 h-4 text-[#EBC97D] shrink-0" />
          <span className="break-words">{toast}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-3 sm:px-6 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-5 sm:pt-6">
        {/* TAB 1: POST / EDIT ITEM */}
        {activeTab === 'post' && (
          <form onSubmit={handleSaveItem} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Photo Uploader (Direct Clear Upload OR AI Studio Cleaner) */}
            <div className="lg:col-span-5 space-y-4 min-w-0">
              <div className="bg-[#F5E8D5] rounded-3xl p-4 sm:p-5 border-2 border-[#C89B42]/70 shadow-md space-y-4">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C] flex items-center gap-2">
                    <Wand2 className="w-5 h-5 text-[#942134] shrink-0" />
                    <span>Jewellery Photo Studio</span>
                  </h2>
                  <p className="text-xs text-[#6E3A37] mt-0.5">
                    Choose <strong>Direct Upload</strong> for already-clean photos, or <strong>AI Cleaner</strong> for noisy backgrounds.
                  </p>
                </div>

                {/* Upload Mode Selector */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60">
                  <button
                    type="button"
                    onClick={() => setUploadMode('direct')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      uploadMode === 'direct'
                        ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                        : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Direct Clear Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('ai')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      uploadMode === 'ai'
                        ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                        : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                    }`}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    AI Studio Cleaner
                  </button>
                </div>

                {/* Top Background Colour Options for Direct Clear Upload (Always Present at the Top!) */}
                {uploadMode === 'direct' && (
                  <div className="p-3.5 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#831B2C]">
                        Studio Background Colour Options
                      </span>
                      {(directBgActiveMode === 'custom' || directBgPreviewUrl) && (
                        <button
                          type="button"
                          onClick={handleRevertDirectBackground}
                          className="text-[10px] font-bold text-[#942134] hover:underline cursor-pointer"
                        >
                          Reset to Original
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRevertDirectBackground}
                        className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                          directBgActiveMode === 'original'
                            ? 'bg-[#942134] text-[#F5E8D5] border-[#942134]'
                            : 'bg-[#F5E8D5] text-[#521621] border-[#C89B42]/60'
                        }`}
                      >
                        Original
                      </button>
                      {DIRECT_BG_PRESETS.map((preset) => {
                        const active =
                          directBgActiveMode === 'custom' &&
                          !directBgCustomImgUrl &&
                          directBgColor.toLowerCase() === preset.color.toLowerCase();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={directBgBusy}
                            onClick={() =>
                              applyDirectBackgroundChoice({
                                color: preset.color,
                                bgImgDataUrl: null,
                              })
                            }
                            title={preset.label}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50 ${
                              active
                                ? 'bg-[#942134] text-[#F5E8D5] border-[#942134]'
                                : 'bg-[#F5E8D5] text-[#521621] border-[#C89B42]/60 hover:bg-[#EFE0C6]'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: preset.color }}
                            />
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F5E8D5] border border-[#C89B42]/60 text-[11px] font-semibold text-[#521621] cursor-pointer">
                        <span>Custom Colour</span>
                        <input
                          type="color"
                          value={directBgColor}
                          disabled={directBgBusy}
                          onChange={(e) =>
                            applyDirectBackgroundChoice({
                              color: e.target.value,
                              bgImgDataUrl: null,
                            })
                          }
                          className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono-num text-[10px] uppercase">{directBgColor}</span>
                      </label>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5E8D5] hover:bg-[#EFE0C6] border border-[#C89B42]/60 text-[11px] font-bold text-[#831B2C] cursor-pointer transition">
                        <ImagePlus className="w-3.5 h-3.5 text-[#942134]" />
                        Custom BG Image
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={directBgBusy}
                          onChange={handleDirectBgImageUpload}
                          className="hidden"
                        />
                      </label>

                      {directBgBusy && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#942134]">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Applying...
                        </span>
                      )}
                    </div>

                    {directBgNote && (
                      <div className="p-2 rounded-xl bg-amber-100 border border-amber-300 text-[11px] text-amber-900">
                        {directBgNote}
                      </div>
                    )}
                  </div>
                )}

                {/* AI Studio Backdrop Chooser */}
                {uploadMode === 'ai' && (
                  <div className="space-y-3 p-3.5 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#831B2C]">AI Studio Backdrop</div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          aiWarmStatus === 'ready'
                            ? 'bg-emerald-800/15 text-emerald-900 border border-emerald-700/40'
                            : aiWarmStatus === 'loading'
                              ? 'bg-[#C89B42]/25 text-[#831B2C] border border-[#C89B42]'
                              : 'bg-[#F5E8D5] text-[#6E3A37] border border-[#C89B42]/50'
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        {aiWarmStatus === 'ready'
                          ? 'AI Fast Engine Ready'
                          : aiWarmStatus === 'loading'
                            ? 'Warming AI Engine...'
                            : 'Fast Mode (isnet_quint8)'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {STUDIO_BACKDROPS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleRecomposite(b.id, enhanceLuster)}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition ${
                            backdrop === b.id
                              ? 'border-[#942134] bg-[#942134] text-[#F5E8D5]'
                              : 'border-[#C89B42]/50 bg-[#F5E8D5] text-[#521621]'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: b.swatch }}
                          />
                          {b.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#831B2C]">Studio Framing</div>
                      <div className="inline-flex rounded-lg bg-[#F5E8D5] border border-[#C89B42]/50 p-0.5">
                        {(
                          [
                            { id: 'standard', label: 'Standard Fit' },
                            { id: 'closeup', label: 'Bold Close-Up' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleRecomposite(backdrop, enhanceLuster, opt.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                              studioFraming === opt.id
                                ? 'bg-[#942134] text-[#F5E8D5]'
                                : 'text-[#521621] hover:bg-[#EAD5B8]/60'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-semibold text-[#831B2C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enhanceLuster}
                        onChange={(e) => handleRecomposite(backdrop, e.target.checked, studioFraming)}
                        className="accent-[#942134] w-4 h-4"
                      />
                      Auto Studio Spotlight &amp; Luster
                    </label>
                  </div>
                )}

                {/* Cover Upload Area */}
                <div className="space-y-2.5">
                  <label className="block border-2 border-dashed border-[#942134]/60 rounded-2xl p-5 text-center bg-[#EFE0C6] hover:bg-[#EAD5B8] transition cursor-pointer">
                    <ImagePlus className="w-8 h-8 text-[#942134] mx-auto mb-2" />
                    <div className="text-sm font-bold text-[#831B2C]">
                      {aiStatus
                        ? aiStatus
                        : uploadMode === 'direct'
                          ? 'Upload 1 or Multiple Clear Photos Directly'
                          : 'Upload Photo(s) for AI Studio Preview'}
                    </div>
                    <div className="text-[11px] text-[#6E3A37] mt-1">
                      {aiStatus ? (
                        <span className="inline-flex items-center gap-1.5 text-[#942134] font-semibold">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Processing ({(aiElapsedMs / 1000).toFixed(1)}s)...
                        </span>
                      ) : uploadMode === 'direct' ? (
                        'Instant preview • Non-blocking fast multi-upload • Retains high clarity'
                      ) : (
                        'Keeps original untouched • Removes background quickly & preserves exact jewellery'
                      )}
                    </div>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={handleCoverUpload}
                      disabled={Boolean(aiStatus)}
                      className="hidden"
                    />
                  </label>

                  {aiStatus && uploadMode === 'ai' && (
                    <button
                      type="button"
                      onClick={handleCancelAiCleaning}
                      className="w-full py-2 rounded-full bg-red-100 hover:bg-red-700 hover:text-white text-red-900 border border-red-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel AI Cleaning
                    </button>
                  )}

                  {/* Per-File Direct Clear Upload Queue */}
                  {uploadQueue.length > 0 && (
                    <div className="p-3 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#831B2C]">
                        <span>
                          Upload Queue ({uploadQueue.filter((t) => t.status === 'done').length}/
                          {uploadQueue.length} done)
                        </span>
                        {uploadQueue.some((t) => t.status === 'done' || t.status === 'cancelled') && (
                          <button
                            type="button"
                            onClick={() =>
                              setUploadQueue((q) => {
                                q.forEach((t) => {
                                  if ((t.status === 'done' || t.status === 'cancelled') && t.previewUrl) {
                                    URL.revokeObjectURL(t.previewUrl);
                                  }
                                });
                                return q.filter((t) => t.status !== 'done' && t.status !== 'cancelled');
                              })
                            }
                            className="text-[10px] underline hover:text-[#521621] cursor-pointer"
                          >
                            Clear Finished
                          </button>
                        )}
                      </div>

                      <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                        {uploadQueue.map((task) => (
                          <div
                            key={task.id}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-[#F5E8D5] border border-[#C89B42]/50 text-xs"
                          >
                            <img
                              src={task.previewUrl}
                              alt={task.file.name}
                              className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[#EAD5B8]"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#521621] truncate text-[11px]">
                                  {task.file.name}
                                </span>
                                <span
                                  className={`text-[10px] font-bold shrink-0 ${
                                    task.status === 'done'
                                      ? 'text-emerald-800'
                                      : task.status === 'error'
                                        ? 'text-red-700'
                                        : task.status === 'cancelled'
                                          ? 'text-[#7A544E]'
                                          : 'text-[#942134]'
                                  }`}
                                >
                                  {task.status === 'done'
                                    ? 'Uploaded'
                                    : task.status === 'error'
                                      ? 'Failed'
                                      : task.status === 'cancelled'
                                        ? 'Cancelled'
                                        : task.status === 'preparing'
                                          ? 'Optimizing...'
                                          : task.status === 'uploading'
                                            ? `${task.progress}%`
                                            : 'Queued'}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#EAD5B8] overflow-hidden">
                                <div
                                  className={`h-full transition-all ${
                                    task.status === 'error'
                                      ? 'bg-red-600'
                                      : task.status === 'done'
                                        ? 'bg-emerald-700'
                                        : 'bg-[#942134]'
                                  }`}
                                  style={{ width: `${task.status === 'error' ? 100 : task.progress}%` }}
                                />
                              </div>
                              {task.error && task.status === 'error' && (
                                <div className="text-[10px] text-red-700 truncate">{task.error}</div>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {(task.status === 'queued' ||
                                task.status === 'preparing' ||
                                task.status === 'uploading') && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelUploadTask(task.id)}
                                  title="Cancel upload"
                                  className="px-2 py-1 rounded-full bg-[#EAD5B8] hover:bg-red-700 hover:text-white text-[#831B2C] text-[10px] font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                              {(task.status === 'error' || task.status === 'cancelled') && (
                                <button
                                  type="button"
                                  onClick={() => handleRetryUploadTask(task.id)}
                                  title="Retry this image only"
                                  className="px-2 py-1 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-2.5 h-2.5" />
                                  Retry
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveUploadTask(task.id)}
                                title="Remove from queue"
                                className="p-1 rounded-full text-[#6E3A37] hover:bg-[#EAD5B8] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Preview & AI Studio Comparison Approval */}
                {(studioDataUrl || directLocalPreviewUrl || form.coverImageUrl) && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#831B2C]">
                      <span>
                        {originalPreview ? 'Compare: Original vs. AI Studio Preview' : 'Primary Cover Preview'}
                      </span>
                      {originalPreview && usedAiSeg !== null && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {aiDurationMs !== null && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono-num font-bold bg-[#EAD5B8] text-[#831B2C] border border-[#C89B42]/60">
                              {aiDurationMs < 1000
                                ? `${aiDurationMs} ms`
                                : `${(aiDurationMs / 1000).toFixed(1)}s`}
                              {aiCleaningMode === 'instant' ? ' • Instant' : ' • Deep AI'}
                            </span>
                          )}
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              aiApproved
                                ? 'bg-emerald-800 text-[#F5E8D5]'
                                : 'bg-[#C89B42]/30 text-[#521621] border border-[#C89B42]'
                            }`}
                          >
                            {aiApproved
                              ? 'AI Enhanced • Approved'
                              : usedAiSeg
                                ? 'BG Removed • Pending Approval'
                                : 'Border Cleanup • Pending Approval'}
                          </span>
                          {aiCleaningMode === 'instant' && originalPreview && (
                            <button
                              type="button"
                              disabled={Boolean(aiStatus)}
                              onClick={() => handleCleanExistingPhoto(originalPreview, true)}
                              className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#942134] text-[#F5E8D5] hover:bg-[#831B2C] cursor-pointer transition disabled:opacity-50"
                            >
                              Deep Neural Refine
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div
                      className={`grid gap-2.5 mx-auto ${
                        originalPreview || directBgPreviewUrl
                          ? 'grid-cols-2 max-w-[380px]'
                          : 'grid-cols-1 max-w-[235px] sm:max-w-[260px]'
                      }`}
                    >
                      {(originalPreview || (uploadMode === 'direct' && directBgPreviewUrl && directBgOriginalUrl)) && (
                        <div className="space-y-1">
                          <div
                            className={`aspect-square rounded-xl overflow-hidden border-2 bg-[#EAD5B8] ${
                              !(originalPreview ? aiApproved : directBgApproved)
                                ? 'border-[#942134] ring-2 ring-[#C89B42]/60'
                                : 'border-[#C89B42]/50'
                            }`}
                          >
                            <img
                              src={originalPreview || directBgOriginalUrl || ''}
                              alt="Original untouched"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="text-[10px] text-center font-semibold text-[#521621]">
                            Original (Untouched){' '}
                            {!(originalPreview ? aiApproved : directBgApproved) ? '• Active' : ''}
                          </div>
                        </div>
                      )}
                      <div className="space-y-1">
                        <div
                          className={`aspect-square rounded-xl overflow-hidden border-2 bg-[#EAD5B8] ${
                            (originalPreview && aiApproved) || (directBgPreviewUrl && directBgApproved)
                              ? 'border-emerald-700 ring-2 ring-emerald-500/40'
                              : 'border-[#C89B42]'
                          }`}
                        >
                          <img
                            src={(() => {
                              if (originalPreview) {
                                return studioDataUrl || form.coverImageUrl;
                              }
                              if (directBgPreviewUrl && uploadMode === 'direct') {
                                return directBgPreviewUrl;
                              }
                              const remoteTarget = form.coverImageUrl || studioDataUrl || '';
                              // Prefer instantaneous in-memory blob preview whenever available so zero wait/flicker happens
                              const localMatch = uploadQueue.find((t) => t.uploadedUrl === remoteTarget);
                              return localMatch?.previewUrl || directLocalPreviewUrl || remoteTarget;
                            })()}
                            alt="Uploaded preview"
                            onError={(e) => {
                              const curSrc = e.currentTarget.getAttribute('src') || '';
                              const localMatch = uploadQueue.find((t) => t.uploadedUrl === curSrc);
                              if (localMatch?.previewUrl && curSrc !== localMatch.previewUrl) {
                                e.currentTarget.src = localMatch.previewUrl;
                              }
                            }}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="text-[10px] text-center font-bold text-[#942134]">
                          {originalPreview
                            ? aiApproved
                              ? 'AI Studio Enhanced • Active'
                              : 'AI Studio Preview (Design & Colour Unchanged)'
                            : directBgPreviewUrl && uploadMode === 'direct'
                              ? directBgApproved
                                ? 'Custom Background • Applied'
                                : 'Background Preview (Pending Approval)'
                              : 'Primary Cover Preview'}
                        </div>
                      </div>
                    </div>

                    {/* Approve / Refine Buttons for Direct Upload Custom Background */}
                    {uploadMode === 'direct' && !originalPreview && directBgPreviewUrl && (
                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 pt-1 max-w-[380px] mx-auto">
                        <button
                          type="button"
                          disabled={directBgBusy}
                          onClick={handleApproveDirectBackground}
                          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            directBgApproved
                              ? 'bg-emerald-800 text-[#F5E8D5]'
                              : 'bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5]'
                          } disabled:opacity-50`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {directBgApproved ? 'Approved & Saved' : 'Approve Background'}
                        </button>
                        <button
                          type="button"
                          disabled={directBgBusy}
                          onClick={() => applyDirectBackgroundChoice({ forceNeural: true })}
                          className="py-2 px-3 rounded-xl text-xs font-bold bg-[#F5E8D5] border border-[#C89B42]/70 text-[#831B2C] hover:bg-[#EFE0C6] cursor-pointer transition"
                        >
                          Refine Edges (AI)
                        </button>
                      </div>
                    )}

                    {originalPreview && studioDataUrl && (
                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          disabled={applyingAi}
                          onClick={handleApproveAiEnhanced}
                          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            aiApproved
                              ? 'bg-emerald-800 text-[#F5E8D5] shadow-sm'
                              : 'bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] shadow-sm'
                          } disabled:opacity-60`}
                        >
                          {applyingAi ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          {aiApproved ? 'Approved & Applied' : 'Approve Enhanced Image'}
                        </button>
                        <button
                          type="button"
                          onClick={handleUseOriginalUntouched}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            !aiApproved
                              ? 'bg-[#EAD5B8] border-[#942134] text-[#831B2C]'
                              : 'bg-[#F5E8D5] border-[#C89B42]/70 text-[#521621] hover:bg-[#EAD5B8]'
                          }`}
                        >
                          Keep Original Untouched
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Collection Audience Prompt (Men's / Women's / Kids' Jewelry) */}
                <div
                  className={`rounded-2xl p-3.5 border transition ${
                    audiencePrompted
                      ? 'bg-[#942134]/10 border-[#942134] ring-2 ring-[#C89B42]'
                      : 'bg-[#EAD5B8] border-[#C89B42]/60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#831B2C]">
                      Assign Collection (Men / Women / Kids) *
                    </span>
                    {audiencePrompted && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#942134] text-[#F5E8D5]">
                        Choose Section
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {AUDIENCE_OPTIONS.map((aud) => (
                      <button
                        key={aud.key}
                        type="button"
                        onClick={() => {
                          setForm({ ...form, audience: aud.key as AudienceType });
                          setAudiencePrompted(false);
                        }}
                        className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                          form.audience === aud.key
                            ? 'bg-[#942134] text-[#F5E8D5] border-[#942134] shadow-xs'
                            : 'bg-[#F5E8D5] text-[#521621] border-[#C89B42]/50 hover:bg-[#EFE0C6]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{aud.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gallery Photos Manager (Multiple, Preview, Cover Select, Reorder, Replace, Remove) */}
                <div className="pt-2 border-t border-[#C89B42]/40 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#831B2C]">
                      Product Images ({form.galleryImages.length})
                    </span>
                    <label className="text-xs font-bold text-[#942134] hover:underline cursor-pointer inline-flex items-center gap-1">
                      {uploadingGallery ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      Add More Photos
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleGalleryUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {form.galleryImages.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {form.galleryImages.map((url, idx) => {
                        const isCover = idx === 0;
                        const isReplacing = replacingGalleryIdx === idx;
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className={`rounded-xl overflow-hidden border bg-[#EFE0C6] flex flex-col ${
                              isCover ? 'border-[#942134] ring-1 ring-[#C89B42]' : 'border-[#C89B42]/70'
                            }`}
                          >
                            <div className="relative aspect-square bg-[#EAD5B8]">
                              <img
                                src={url}
                                alt={`Product preview ${idx + 1}`}
                                onError={(e) => {
                                  const localMatch = uploadQueue.find((t) => t.uploadedUrl === url);
                                  if (localMatch?.previewUrl && e.currentTarget.src !== localMatch.previewUrl) {
                                    e.currentTarget.src = localMatch.previewUrl;
                                  }
                                }}
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-xs ${
                                  isCover
                                    ? 'bg-[#942134] text-[#F5E8D5]'
                                    : 'bg-black/65 text-[#F5E8D5]'
                                }`}
                              >
                                {isCover ? 'Cover' : `#${idx + 1}`}
                              </span>
                              <button
                                type="button"
                                title="Remove image"
                                onClick={() => handleRemoveGalleryImage(idx)}
                                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 hover:bg-[#942134] text-[#F2E2C9] flex items-center justify-center cursor-pointer transition"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="p-1.5 flex flex-wrap items-center justify-between gap-1 bg-[#F5E8D5] border-t border-[#C89B42]/40">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveGalleryImage(idx, -1)}
                                  title="Move left"
                                  className="p-1 rounded bg-[#EAD5B8] text-[#521621] disabled:opacity-35 hover:bg-[#C89B42]/40 cursor-pointer"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === form.galleryImages.length - 1}
                                  onClick={() => handleMoveGalleryImage(idx, 1)}
                                  title="Move right"
                                  className="p-1 rounded bg-[#EAD5B8] text-[#521621] disabled:opacity-35 hover:bg-[#C89B42]/40 cursor-pointer"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                {!isCover && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetPrimaryImage(idx)}
                                    title="Set as Primary Cover"
                                    className="px-1.5 py-0.5 rounded bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] text-[#831B2C] text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer transition"
                                  >
                                    <Star className="w-2.5 h-2.5" />
                                    Cover
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={Boolean(aiStatus)}
                                  onClick={() => handleCleanExistingPhoto(url)}
                                  title="Remove noisy background with AI Studio Cleaner"
                                  className="px-1.5 py-0.5 rounded bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] text-[#831B2C] text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer transition disabled:opacity-40"
                                >
                                  <Wand2 className="w-2.5 h-2.5" />
                                  Clean
                                </button>
                                <label
                                  title="Replace this image"
                                  className="px-1.5 py-0.5 rounded bg-[#EAD5B8] hover:bg-[#C89B42]/40 text-[#521621] text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                  {isReplacing ? (
                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="w-2.5 h-2.5" />
                                  )}
                                  Replace
                                  <input
                                    type="file"
                                    accept="image/*"
                                    disabled={isReplacing}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      handleReplaceGalleryImage(idx, f);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Item Details, Nil Inputs, Making %/₹, Discounts & Auto-Calculator */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-[#F5E8D5] rounded-3xl p-4 sm:p-6 border-2 border-[#C89B42]/70 shadow-md space-y-5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C]">
                    {editingId ? 'Edit Jewelry Details' : 'Jewelry Specifications & Auto-Pricing'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(createEmptyFormState());
                      setStudioDataUrl(null);
                      setOriginalPreview(null);
                      setCutoutDataUrl(null);
                      setDirectLocalPreviewUrl(null);
                      setDirectBgOriginalUrl(null);
                      resetDirectBackgroundState();
                    }}
                    className="text-xs text-[#942134] font-bold hover:underline cursor-pointer"
                  >
                    {editingId ? 'Cancel Edit' : 'Reset Form to Nil'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#831B2C] mb-1">
                      Jewelry Item Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Bridal Lakshmi Kasu Haram"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm focus:outline-none focus:border-[#942134]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#7A2332] mb-1">
                      Metal &amp; Purity *
                    </label>
                    <select
                      value={form.metalPurity}
                      onChange={(e) => handlePurityChange(e.target.value as MetalPurity)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EAD5B8] border border-[#C99D46]/70 text-sm focus:outline-none focus:border-[#8E1F32]"
                    >
                      {METAL_PURITIES.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                      <option value="NONE">None (Show Weights Only)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#7A2332] mb-1">
                      Category * (
                      {form.metalPurity === '999_SILVER'
                        ? 'Silver Edit'
                        : form.metalPurity === 'NONE'
                          ? 'All Categories'
                          : 'Gold Edit'}
                      )
                    </label>
                    <select
                      value={
                        formDynamicCategories.find(
                          (c) => c.id === form.categoryId || c.name === form.category
                        )?.id || form.category
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = formDynamicCategories.find(
                          (c) => c.id === val || c.name === val
                        );
                        setForm({
                          ...form,
                          category: matched ? matched.name : val,
                          categoryId: matched?.id,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EAD5B8] border border-[#C99D46]/70 text-sm focus:outline-none focus:border-[#8E1F32]"
                    >
                      {form.metalPurity === 'NONE' ? (
                        <>
                          <optgroup label="Gold Jewellery Categories">
                            {goldCategoriesList.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Silver Jewellery Categories">
                            {silverCategoriesList.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </optgroup>
                        </>
                      ) : (
                        <optgroup
                          label={
                            form.metalPurity === '999_SILVER'
                              ? 'Silver Jewellery Categories'
                              : 'Gold Jewellery Categories'
                          }
                        >
                          {formDynamicCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!hasSelectedFormCategory && form.category && (
                        <option value={form.category}>{form.category}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#7A2332] mb-1">
                      Occasion (Optional)
                    </label>
                    <select
                      value={form.occasion}
                      onChange={(e) =>
                        setForm({ ...form, occasion: e.target.value as OccasionType })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EAD5B8] border border-[#C99D46]/70 text-sm focus:outline-none focus:border-[#8E1F32]"
                    >
                      <option value="None">None (Normal Category Posting)</option>
                      {OCCASION_OPTIONS.map((occ) => (
                        <option key={occ.key} value={occ.key}>
                          {occ.key}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#831B2C] mb-1">
                      Item Code / SKU (Auto if empty)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., RJ-NCK-104"
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num focus:outline-none focus:border-[#942134]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#831B2C] mb-1">
                      Showroom Availability
                    </label>
                    <select
                      value={form.availability}
                      onChange={(e) =>
                        setForm({ ...form, availability: e.target.value as AvailabilityStatus })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm focus:outline-none focus:border-[#942134]"
                    >
                      <option value="In Stock">In Stock</option>
                      <option value="Made to Order">Made to Order</option>
                      <option value="Reserved">Reserved</option>
                    </select>
                  </div>
                </div>

                {/* Storefront Showcase Collections */}
                <div className="bg-[#EAD5B8] rounded-2xl p-4 border border-[#C89B42]/60 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#831B2C]">
                    Feature in Storefront Collections (Optional)
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {COLLECTION_TAGS.map((tag) => {
                      const active = form.collections.includes(tag.key);
                      return (
                        <button
                          key={tag.key}
                          type="button"
                          onClick={() => toggleCollectionTag(tag.key)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-[#942134] text-[#F5E8D5] border-[#942134] shadow-2xs'
                              : 'bg-[#F5E8D5] text-[#831B2C] border-[#C89B42]/60 hover:bg-[#EFE0C6]'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Weights, Making Charges (% or ₹), Discounts & Auto-Calculation */}
                <div className="bg-[#EAD5B8] rounded-2xl p-4 border border-[#C89B42] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#831B2C]">
                      Weights, Making &amp; Auto-Rate Calculator
                    </span>
                    <span className="text-xs font-bold text-[#942134] bg-[#F5E8D5] px-2.5 py-1 rounded-full border border-[#C89B42]/60">
                      {hasMetalPurity(form.metalPurity)
                        ? `Auto-Tracks Live Rate: ${formatINR(livePurityRate)}/g`
                        : 'Metal & Purity: None (Weights Only Mode)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#831B2C] mb-1">
                        Gross Weight (g)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="Nil"
                        value={form.grossWeightStr}
                        onChange={(e) => setForm({ ...form, grossWeightStr: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#831B2C] mb-1">
                        Stone Weight (g)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Nil"
                        value={form.stoneWeightStr}
                        onChange={(e) => setForm({ ...form, stoneWeightStr: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#942134] mb-1">
                        Net Weight (Auto)
                      </label>
                      <div className="px-3 py-2 rounded-xl bg-[#942134] border border-[#C89B42] text-sm font-mono-num font-bold text-[#F5E8D5]">
                        {form.grossWeightStr === '' ? 'Nil' : formatWeight(netWeight)}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#831B2C] mb-1">
                        Wastage (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Nil"
                        value={form.wastagePercentStr}
                        onChange={(e) => setForm({ ...form, wastagePercentStr: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  {/* Making Charges (% or ₹) + Stone Charges + GST (Unchecked by default!) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#831B2C]">
                          Making Charges
                        </label>
                        <div className="flex rounded-lg overflow-hidden border border-[#C89B42]/70 text-[10px] font-bold">
                          <button
                            type="button"
                            onClick={() => setForm({ ...form, makingChargesType: 'flat' })}
                            className={`px-2 py-0.5 ${
                              form.makingChargesType === 'flat'
                                ? 'bg-[#942134] text-[#F5E8D5]'
                                : 'bg-[#EFE0C6] text-[#831B2C]'
                            }`}
                          >
                            ₹
                          </button>
                          <button
                            type="button"
                            onClick={() => setForm({ ...form, makingChargesType: 'percent' })}
                            className={`px-2 py-0.5 ${
                              form.makingChargesType === 'percent'
                                ? 'bg-[#942134] text-[#F5E8D5]'
                                : 'bg-[#EFE0C6] text-[#831B2C]'
                            }`}
                          >
                            %
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Nil"
                        value={form.makingChargesStr}
                        onChange={(e) => setForm({ ...form, makingChargesStr: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#831B2C] mb-1">
                        Stone / Kemp Charges (₹)
                      </label>
                      <input
                        type="number"
                        step="50"
                        min="0"
                        placeholder="Nil"
                        value={form.stoneChargesStr}
                        onChange={(e) => setForm({ ...form, stoneChargesStr: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                      />
                    </div>

                    <div className="flex items-end pb-1.5">
                      <label className="flex items-center gap-2 text-xs font-bold text-[#831B2C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.gstApplicable}
                          onChange={(e) =>
                            setForm({ ...form, gstApplicable: e.target.checked })
                          }
                          className="accent-[#942134] w-4 h-4"
                        />
                        Add 3% GST (Optional)
                      </label>
                    </div>
                  </div>

                  {/* Discount / Offer Price Section */}
                  <div className="p-3 rounded-xl bg-[#F5E8D5] border border-[#C89B42]/60 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="flex items-center gap-1 text-[11px] font-bold text-[#942134] mb-1">
                        <Tag className="w-3.5 h-3.5" /> Discount / Offer Price
                      </label>
                      <select
                        value={form.discountType}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            discountType: e.target.value as DiscountType,
                            discountValueStr:
                              e.target.value === 'none' ? '' : form.discountValueStr,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs font-semibold"
                      >
                        <option value="none">No Discount</option>
                        <option value="percent">Discount Percentage (%)</option>
                        <option value="flat">Flat Discount (₹)</option>
                      </select>
                    </div>

                    {form.discountType !== 'none' && (
                      <div>
                        <label className="block text-[11px] font-bold text-[#831B2C] mb-1">
                          {form.discountType === 'percent' ? 'Discount (%)' : 'Discount Amount (₹)'}
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="Nil"
                          value={form.discountValueStr}
                          onChange={(e) =>
                            setForm({ ...form, discountValueStr: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                        />
                      </div>
                    )}
                  </div>

                  {/* Live Calculated Summary Strip */}
                  <div className="pt-3 border-t border-[#C89B42]/50 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <div className="text-[#6E3A37]">Metal Value</div>
                      <div className="font-mono-num font-bold text-[#521621]">
                        {pricePreview.metalValue > 0 ? formatINR(pricePreview.metalValue) : 'Nil'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6E3A37]">
                        Making ({form.makingChargesType === 'percent' ? `${makingNum}%` : '₹'})
                      </div>
                      <div className="font-mono-num font-bold text-[#521621]">
                        {pricePreview.makingChargesAmount > 0
                          ? formatINR(pricePreview.makingChargesAmount)
                          : 'Nil'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6E3A37]">
                        {pricePreview.hasDiscount ? 'Main Price (Cut)' : 'GST (3%)'}
                      </div>
                      <div className="font-mono-num font-bold text-[#521621]">
                        {pricePreview.hasDiscount ? (
                          <span className="line-through opacity-70">
                            {formatINR(pricePreview.originalTotal)}
                          </span>
                        ) : pricePreview.gstAmount > 0 ? (
                          formatINR(pricePreview.gstAmount)
                        ) : (
                          'Nil'
                        )}
                      </div>
                    </div>
                    <div className="bg-[#942134] text-[#F5E8D5] rounded-xl px-3 py-1.5 border border-[#C89B42]">
                      <div className="text-[10px] uppercase tracking-wider text-[#EBC97D]">
                        {pricePreview.hasDiscount ? 'Offered Price' : 'Auto Total'}
                      </div>
                      <div className="font-mono-num text-base font-bold">
                        {pricePreview.totalEstimate > 0
                          ? formatINR(pricePreview.totalEstimate)
                          : 'Nil'}
                      </div>
                    </div>
                  </div>
                  {!hasMetalPurity(form.metalPurity) && form.makingChargesType === 'percent' && (
                    <div className="text-[11px] font-semibold text-[#831B2C] bg-[#F5E8D5] border border-[#C89B42]/60 rounded-xl px-3 py-1.5">
                      Tip: With Metal &amp; Purity set to None, Metal Value is ₹0. Switch Making Charges to ₹ flat or select a Purity to include gold/silver rate pricing.
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#831B2C] mb-1">
                    Full Description &amp; Craftsmanship Details
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Describe craftsmanship, stone details, occasion, clasp type, hallmark purity..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm focus:outline-none focus:border-[#942134]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-bold text-[#831B2C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="accent-[#942134] w-4 h-4"
                  />
                  Mark as Signature Featured Piece on Storefront
                </label>

                <button
                  type="submit"
                  disabled={savingItem || Boolean(aiStatus)}
                  className="w-full py-3.5 rounded-full bg-[#942134] text-[#F5E8D5] font-bold text-sm hover:bg-[#831B2C] transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingItem ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 text-[#EBC97D]" />
                  )}
                  {editingId
                    ? 'Update Jewelry Item Live'
                    : 'Publish Jewelry Item to Customer Site'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: TODAY'S METAL RATES EDITOR (Shows Nil when cleared!) */}
        {activeTab === 'rates' && (
          <div className="max-w-2xl mx-auto bg-[#F5E8D5] rounded-3xl p-4 sm:p-8 border-2 border-[#C89B42] shadow-md space-y-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#831B2C]">
                Today&apos;s Gold &amp; Silver Rates
              </h2>
              <p className="text-xs sm:text-sm text-[#6E3A37] mt-1">
                Updating these rates immediately updates the top rate bar and automatically recalculates the price of every posted item (from today &amp; previous days!).
              </p>
            </div>

            <form onSubmit={handleSaveRates} className="space-y-4">
              {rates.map((r) => {
                const strVal = rateEdits[r.purityKey] ?? '';
                const numVal = Number(strVal) || 0;
                return (
                  <div
                    key={r.purityKey}
                    className="p-4 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-display text-xl font-bold text-[#521621]">
                        {r.label}
                      </div>
                      <div className="text-xs text-[#942134] font-mono-num font-semibold">
                        10 grams = {numVal > 0 ? formatINR(numVal * 10) : 'Nil'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-[#831B2C]">₹</span>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        placeholder="Nil"
                        value={strVal}
                        onChange={(e) =>
                          setRateEdits({
                            ...rateEdits,
                            [r.purityKey]: e.target.value,
                          })
                        }
                        className="w-28 min-[360px]:w-36 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42] font-mono-num text-sm sm:text-base font-bold text-[#831B2C] focus:outline-none focus:border-[#942134]"
                      />
                      <span className="text-xs text-[#6E3A37] font-medium">/ gram</span>
                    </div>
                  </div>
                );
              })}

              <button
                type="submit"
                disabled={savingRates}
                className="w-full py-3.5 rounded-full bg-[#942134] text-[#F5E8D5] font-bold text-sm hover:bg-[#831B2C] transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingRates ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 text-[#EBC97D]" />
                )}
                Publish Today&apos;s Live Metal Rates
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: MANAGE CATALOG */}
        {activeTab === 'inventory' && (
          <div className="space-y-5">
            <div className="bg-[#F5E8D5] rounded-2xl p-4 border border-[#C89B42] flex flex-col lg:flex-row gap-3 justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#942134] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Search posted items by name or SKU..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <select
                  value={invCollection}
                  onChange={(e) => setInvCollection(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs sm:text-sm"
                >
                  <option value="All">All Collections</option>
                  {COLLECTION_TAGS.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  value={invAudience}
                  onChange={(e) => setInvAudience(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                >
                  <option value="All">All Audiences</option>
                  {AUDIENCE_OPTIONS.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <select
                  value={invCategory}
                  onChange={(e) => setInvCategory(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#EAD5B8] border border-[#C99D46]/70 text-sm"
                >
                  <option value="All">All Categories ({items.length})</option>
                  <optgroup label="Gold Jewellery Categories">
                    {goldCategoriesList.map((c) => (
                      <option key={`inv-${c.id}`} value={c.id}>
                        {c.name} ({countItemsInCategory(c)})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Silver Jewellery Categories">
                    {silverCategoriesList.map((c) => (
                      <option key={`inv-${c.id}`} value={c.id}>
                        {c.name} ({countItemsInCategory(c)})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredInventory.map((item) => {
                const rate = getRateForPurity(rates, item.metalPurity);
                const price = calculatePriceBreakdown({
                  grossWeight: item.grossWeight,
                  stoneWeight: item.stoneWeight,
                  netWeight: item.netWeight,
                  wastagePercent: item.wastagePercent,
                  makingChargesType: item.makingChargesType,
                  makingCharges: item.makingCharges,
                  stoneCharges: item.stoneCharges,
                  gstApplicable: item.gstApplicable,
                  discountType: item.discountType,
                  discountValue: item.discountValue,
                  ratePerGram: rate,
                });

                return (
                  <div
                    key={item.id}
                    className="bg-[#F5E8D5] rounded-2xl p-3.5 sm:p-4 border border-[#C89B42]/70 shadow-xs flex flex-col min-[360px]:flex-row gap-3 sm:gap-3.5"
                  >
                    <img
                      src={item.coverImageUrl}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.src = '/images/kasu-haram.svg';
                      }}
                      className="w-20 h-20 rounded-xl object-cover bg-[#EAD5B8] shrink-0"
                    />
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-[10px] font-mono-num text-[#942134] font-bold uppercase">
                          {item.sku} •{' '}
                          {hasMetalPurity(item.metalPurity)
                            ? getPurityShortLabel(item.metalPurity)
                            : 'Weights Only'}{' '}
                          • {item.audience || 'Women'}
                        </div>
                        <h3 className="font-display font-bold text-lg text-[#521621] truncate">
                          {item.name}
                        </h3>
                        <div className="text-xs text-[#6E3A37]">
                          {item.category} • Net {formatWeight(item.netWeight)} •{' '}
                          <strong className="text-[#942134] font-mono-num">
                            {formatINR(price.totalEstimate)}
                          </strong>
                          {price.hasDiscount && (
                            <span className="ml-1 text-[10px] text-emerald-800 font-bold">
                              ({price.discountLabel})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2">
                        <button
                          type="button"
                          onClick={() => startEditItem(item)}
                          className="px-3 py-1 rounded-full bg-[#EAD5B8] text-[#831B2C] text-xs font-bold hover:bg-[#942134] hover:text-[#F5E8D5] transition inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const url = `${resolveShareOrigin(settings.websiteUrl)}/share/${item.id}`;
                            try {
                              await navigator.clipboard?.writeText(url);
                              showToast(`Copied product share link for "${item.name}"!`);
                            } catch {
                              showToast(url);
                            }
                          }}
                          className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-700 hover:text-white transition inline-flex items-center gap-1 cursor-pointer"
                          title="Copy clickable product link"
                        >
                          <Copy className="w-3 h-3" /> Copy Link
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `${resolveShareOrigin(settings.websiteUrl)}/share/${item.id}\n\n${item.name} (${item.sku}) • Net Wt: ${formatWeight(item.netWeight)}`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-full bg-emerald-800 text-[#F2E2C9] text-xs font-bold hover:bg-emerald-900 transition inline-flex items-center gap-1"
                          title="Share product on WhatsApp"
                        >
                          <Share2 className="w-3 h-3" /> Share
                        </a>
                        <a
                          href={`${resolveShareOrigin(settings.websiteUrl)}/share/${item.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 text-blue-700 hover:text-blue-900 inline-flex items-center"
                          title="Open public product page"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDeleteItem(item.id)}
                          className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold hover:bg-red-700 hover:text-[#F2E2C9] transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === item.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: HOME PAGE PHOTOS & BANNERS */}
        {activeTab === 'visuals' && (
          <div className="space-y-6">
            <div className="bg-[#F5E8D5] rounded-3xl p-5 sm:p-6 border-2 border-[#C89B42] shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#831B2C] flex items-center gap-2">
                  <ImageIcon className="w-6 h-6 text-[#942134]" />
                  Home Page Circles &amp; Scrolling Banner Photos
                </h2>
                <p className="text-xs sm:text-sm text-[#6E3A37] mt-1">
                  Upload custom pictures directly for the 6 Gold circles, 6 Silver circles, Women/Men/Kids circles, Occasion circles, and the Hero Scrolling Images. Circle uploads apply immediately!
                </p>
              </div>
              <button
                type="button"
                disabled={savingVisuals}
                onClick={() =>
                  persistVisualsState(visualsEdit, 'All home page photos & banner texts saved!')
                }
                className="px-5 py-2.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-xs font-bold shadow-md flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
              >
                {savingVisuals ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 text-[#EBC97D]" />
                )}
                Save Banner Texts &amp; All Photos
              </button>
            </div>

            {/* 1. Gold Edit (6 Circles) */}
            <div className="bg-[#F5E8D5] rounded-3xl p-5 sm:p-6 border-2 border-[#C89B42]/70 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#831B2C]">
                    The Gold Edit Circles (6)
                  </h3>
                  <p className="text-xs text-[#6E3A37]">
                    Appears right on top above the scrolling hero images.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {GOLD_EDIT_CATEGORIES.map((c) => {
                  const currentUrl =
                    visualsEdit.goldCircles[c.label] ||
                    DEFAULT_STOREFRONT_VISUALS.goldCircles[c.label];
                  const isBusy = uploadingVisualKey === `goldCircles:${c.label}`;
                  return (
                    <div
                      key={`v-gold-${c.label}`}
                      className="bg-[#EAD5B8] rounded-2xl p-3 border border-[#C89B42]/60 flex flex-col items-center text-center gap-2"
                    >
                      <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-br from-[#C89B42] to-[#EBC97D] shadow">
                        <img
                          src={currentUrl}
                          alt={c.label}
                          onError={(e) => {
                            e.currentTarget.src =
                              DEFAULT_STOREFRONT_VISUALS.goldCircles[c.label] || '/images/kasu-haram.svg';
                          }}
                          className="w-full h-full object-cover rounded-full bg-[#EFE0C6]"
                        />
                      </div>
                      <div className="font-display text-sm font-bold text-[#521621]">
                        {c.label}
                      </div>
                      <label className="w-full py-1.5 px-2 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-[11px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 transition">
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3 h-3 text-[#EBC97D]" />
                        )}
                        {isBusy ? 'Uploading...' : 'Upload'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleCirclePhotoUpload('goldCircles', c.label, f);
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const def = DEFAULT_STOREFRONT_VISUALS.goldCircles[c.label];
                          const next = {
                            ...visualsEdit,
                            goldCircles: { ...visualsEdit.goldCircles, [c.label]: def },
                          };
                          setVisualsEdit(next);
                          persistVisualsState(next, `Reset ${c.label} to default image.`);
                        }}
                        className="text-[10px] text-[#7A1828] hover:underline"
                      >
                        Reset Default
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Silver Edit (6 Circles) */}
            <div className="bg-[#F5E8D5] rounded-3xl p-5 sm:p-6 border-2 border-[#C89B42]/70 shadow-sm space-y-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#831B2C]">
                  The Silver Edit Circles (6)
                </h3>
                <p className="text-xs text-[#6E3A37]">
                  Fancy Payal, Payal, Toe Rings, Chains, Pooja Sets &amp; Deepam.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {SILVER_EDIT_CATEGORIES.map((c) => {
                  const currentUrl =
                    visualsEdit.silverCircles[c.label] ||
                    DEFAULT_STOREFRONT_VISUALS.silverCircles[c.label];
                  const isBusy = uploadingVisualKey === `silverCircles:${c.label}`;
                  return (
                    <div
                      key={`v-silver-${c.label}`}
                      className="bg-[#EAD5B8] rounded-2xl p-3 border border-[#C89B42]/60 flex flex-col items-center text-center gap-2"
                    >
                      <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-br from-[#C89B42] to-[#EBC97D] shadow">
                        <img
                          src={currentUrl}
                          alt={c.label}
                          onError={(e) => {
                            e.currentTarget.src =
                              DEFAULT_STOREFRONT_VISUALS.silverCircles[c.label] || '/images/silver-payal.svg';
                          }}
                          className="w-full h-full object-cover rounded-full bg-[#EFE0C6]"
                        />
                      </div>
                      <div className="font-display text-sm font-bold text-[#521621]">
                        {c.label}
                      </div>
                      <label className="w-full py-1.5 px-2 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-[11px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 transition">
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3 h-3 text-[#EBC97D]" />
                        )}
                        {isBusy ? 'Uploading...' : 'Upload'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleCirclePhotoUpload('silverCircles', c.label, f);
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const def = DEFAULT_STOREFRONT_VISUALS.silverCircles[c.label];
                          const next = {
                            ...visualsEdit,
                            silverCircles: { ...visualsEdit.silverCircles, [c.label]: def },
                          };
                          setVisualsEdit(next);
                          persistVisualsState(next, `Reset ${c.label} to default image.`);
                        }}
                        className="text-[10px] text-[#7A1828] hover:underline"
                      >
                        Reset Default
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Women / Men / Kids & Occasion Circles */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-[#F5E8D5] rounded-3xl p-5 border-2 border-[#C89B42]/70 shadow-sm space-y-4">
                <h3 className="font-display text-xl font-bold text-[#831B2C]">
                  Women, Men &amp; Kids Circles
                </h3>
                <div className="space-y-3">
                  {(['Women', 'Men', 'Kids'] as const).map((aud) => {
                    const currentUrl =
                      visualsEdit.audienceImages[aud] ||
                      DEFAULT_STOREFRONT_VISUALS.audienceImages[aud];
                    const isBusy = uploadingVisualKey === `audienceImages:${aud}`;
                    return (
                      <div
                        key={`v-aud-${aud}`}
                        className="p-3 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={currentUrl}
                            alt={aud}
                            className="w-14 h-14 rounded-full object-cover border-2 border-[#C89B42] bg-[#EFE0C6]"
                          />
                          <div>
                            <div className="font-display text-base font-bold text-[#521621]">
                              {aud}&apos;s Jewelry
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const def = DEFAULT_STOREFRONT_VISUALS.audienceImages[aud];
                                const next = {
                                  ...visualsEdit,
                                  audienceImages: { ...visualsEdit.audienceImages, [aud]: def },
                                };
                                setVisualsEdit(next);
                                persistVisualsState(next, `Reset ${aud} circle image.`);
                              }}
                              className="text-[10px] text-[#7A1828] hover:underline"
                            >
                              Reset Default
                            </button>
                          </div>
                        </div>
                        <label className="px-3.5 py-1.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0">
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5 text-[#EBC97D]" />
                          )}
                          {isBusy ? 'Saving...' : 'Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isBusy}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              handleCirclePhotoUpload('audienceImages', aud, f);
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 bg-[#F5E8D5] rounded-3xl p-5 border-2 border-[#C89B42]/70 shadow-sm space-y-4">
                <h3 className="font-display text-xl font-bold text-[#831B2C]">
                  Shop by Occasion Circles (6)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {OCCASION_OPTIONS.map((occ) => {
                    const currentUrl =
                      visualsEdit.occasionImages[occ.key] ||
                      DEFAULT_STOREFRONT_VISUALS.occasionImages[occ.key];
                    const isBusy = uploadingVisualKey === `occasionImages:${occ.key}`;
                    return (
                      <div
                        key={`v-occ-${occ.key}`}
                        className="p-3 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={currentUrl}
                            alt={occ.key}
                            className="w-12 h-12 rounded-full object-cover border-2 border-[#C89B42] bg-[#EFE0C6] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-display text-sm font-bold text-[#521621] truncate">
                              {occ.key}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const def = DEFAULT_STOREFRONT_VISUALS.occasionImages[occ.key];
                                const next = {
                                  ...visualsEdit,
                                  occasionImages: {
                                    ...visualsEdit.occasionImages,
                                    [occ.key]: def,
                                  },
                                };
                                setVisualsEdit(next);
                                persistVisualsState(next, `Reset ${occ.key} image.`);
                              }}
                              className="text-[10px] text-[#7A1828] hover:underline"
                            >
                              Reset Default
                            </button>
                          </div>
                        </div>
                        <label className="w-full py-1.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-[11px] font-bold cursor-pointer inline-flex items-center justify-center gap-1">
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3 h-3 text-[#EBC97D]" />
                          )}
                          {isBusy ? 'Saving...' : 'Upload Circle Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isBusy}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              handleCirclePhotoUpload('occasionImages', occ.key, f);
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4. Disappearing & Scrolling Hero Showcase Slides */}
            <div className="bg-[#F5E8D5] rounded-3xl p-5 sm:p-6 border-2 border-[#C89B42]/70 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C]">
                    Scrolling &amp; Disappearing Hero Banner Slides ({visualsEdit.heroSlides.length})
                  </h3>
                  <p className="text-xs text-[#6E3A37]">
                    Upload hero banner photos and customize the heading &amp; description text shown to customers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddHeroSlide}
                  className="px-4 py-2 rounded-full bg-[#C89B42] hover:bg-[#EBC97D] text-[#521621] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Hero Slide
                </button>
              </div>

              <div className="space-y-4">
                {visualsEdit.heroSlides.map((slide, sIdx) => {
                  const isBusy = uploadingVisualKey === `hero:${sIdx}`;
                  return (
                    <div
                      key={slide.id}
                      className="rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/70 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                    >
                      <div className="lg:col-span-3 flex flex-col items-center gap-2">
                        <div className="w-full aspect-square max-w-[180px] rounded-2xl overflow-hidden border-2 border-[#C89B42] bg-[#EFE0C6]">
                          <img
                            src={slide.image}
                            alt={slide.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <label className="w-full max-w-[180px] py-2 px-3 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5">
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5 text-[#EBC97D]" />
                          )}
                          {isBusy ? 'Uploading...' : `Upload Slide #${sIdx + 1}`}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isBusy}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              handleHeroImageUpload(sIdx, f);
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="lg:col-span-9 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#942134]">
                            Slide #{sIdx + 1}
                          </span>
                          {visualsEdit.heroSlides.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteHeroSlide(sIdx)}
                              className="px-2.5 py-1 rounded-full bg-red-100 text-red-800 hover:bg-red-700 hover:text-[#F2E2C9] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Remove Slide
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#521621] mb-1">
                              Top Eyebrow Tag
                            </label>
                            <input
                              type="text"
                              value={slide.eyebrow}
                              onChange={(e) =>
                                handleUpdateHeroSlideField(sIdx, 'eyebrow', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#521621] mb-1">
                              Image Corner Badge
                            </label>
                            <input
                              type="text"
                              value={slide.badge}
                              onChange={(e) =>
                                handleUpdateHeroSlideField(sIdx, 'badge', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#521621] mb-1">
                              Main Headline
                            </label>
                            <input
                              type="text"
                              value={slide.title}
                              onChange={(e) =>
                                handleUpdateHeroSlideField(sIdx, 'title', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#521621] mb-1">
                              Button Opens Category
                            </label>
                            <select
                              value={slide.category}
                              onChange={(e) =>
                                handleUpdateHeroSlideField(
                                  sIdx,
                                  'category',
                                  e.target.value as JewelryCategory | 'All'
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs"
                            >
                              <option value="All">All Jewellery</option>
                              {Array.from(new Set(categories.map((c) => c.name))).map((cName) => (
                                <option key={`hero-cat-${sIdx}-${cName}`} value={cName}>
                                  {cName}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#521621] mb-1">
                            Description / Subtitle
                          </label>
                          <textarea
                            rows={2}
                            value={slide.subtitle}
                            onChange={(e) =>
                              handleUpdateHeroSlideField(sIdx, 'subtitle', e.target.value)
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingVisuals}
                  onClick={() =>
                    persistVisualsState(visualsEdit, 'Hero slides & descriptions saved live!')
                  }
                  className="px-6 py-2.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F2E2C9] text-xs font-bold shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4 text-[#EBC97D]" />
                  Save Hero Slide Changes Live
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DYNAMIC CATEGORY MANAGEMENT (Gold & Silver) */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            {/* Add New Category Card */}
            <form
              onSubmit={handleCreateCategory}
              className="bg-[#F5E8D5] rounded-3xl p-5 sm:p-6 border-2 border-[#C89B42]/70 shadow-md space-y-4"
            >
              <div>
                <h2 className="font-display text-2xl font-bold text-[#831B2C] flex items-center gap-2">
                  <FolderTree className="w-5 h-5 text-[#942134]" />
                  Manage Categories (Database Synced)
                </h2>
                <p className="text-xs text-[#6E3A37] mt-0.5">
                  Add, rename, or safely delete Gold and Silver categories. Changes automatically update search suggestions, category pages, navigation menus, and Post Jewellery dropdowns.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-[#7A2332] mb-1">
                    New Category Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g., Fancy Coils, Antique Bangles, Anklets..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm focus:outline-none focus:border-[#942134]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-bold text-[#7A2332] mb-1">
                    Jewellery Type *
                  </label>
                  <select
                    value={newCatGroup}
                    onChange={(e) => setNewCatGroup(e.target.value as 'GOLD' | 'SILVER')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EAD5B8] border border-[#C99D46]/70 text-sm focus:outline-none focus:border-[#8E1F32]"
                  >
                    <option value="GOLD">Gold Jewellery</option>
                    <option value="SILVER">Silver Jewellery</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={creatingCat}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    {creatingCat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 text-[#EBC97D]" />}
                    Add Category
                  </button>
                </div>
              </div>
            </form>

            {/* Separated Gold & Silver Category Lists */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {(
                [
                  { title: 'Gold Jewellery Categories', group: 'GOLD' as const, list: goldCategoriesList },
                  { title: 'Silver Jewellery Categories', group: 'SILVER' as const, list: silverCategoriesList },
                ] as const
              ).map(({ title, group, list }) => (
                <div
                  key={group}
                  className="bg-[#F5E8D5] rounded-3xl p-5 border-2 border-[#C89B42]/70 shadow-md space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[#C89B42]/40 pb-3">
                    <h3 className="font-display text-xl font-bold text-[#831B2C] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#C89B42]" />
                      {title}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAD5B8] text-[#7A1828] text-xs font-bold">
                      {list.length} categories
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                    {list.map((cat) => {
                      const count = countItemsInCategory(cat);
                      const isEditing = editingCatId === cat.id;
                      return (
                        <div
                          key={cat.id}
                          className="p-3 rounded-2xl bg-[#EFE0C6] border border-[#C89B42]/50 flex flex-wrap items-center justify-between gap-2"
                        >
                          {isEditing ? (
                            <div className="flex flex-wrap sm:flex-nowrap flex-1 items-center gap-2 min-w-0 w-full">
                              <input
                                type="text"
                                value={editingCatName}
                                onChange={(e) => setEditingCatName(e.target.value)}
                                className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-[#F5E8D5] border border-[#942134] text-sm font-semibold"
                                autoFocus
                              />
                              <button
                                type="button"
                                disabled={savingCat}
                                onClick={() => handleSaveRenameCategory(cat)}
                                className="px-3 py-1.5 rounded-full bg-[#942134] text-[#F5E8D5] text-xs font-bold cursor-pointer disabled:opacity-60"
                              >
                                {savingCat ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatId(null);
                                  setEditingCatName('');
                                }}
                                className="p-1.5 rounded-full bg-[#EAD5B8] text-[#521621] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-sm text-[#521621] truncate">
                                  {cat.name}
                                </div>
                                <div className="text-[11px] text-[#6E3A37]">
                                  {count} {count === 1 ? 'product' : 'products'} linked
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(cat.id);
                                    setEditingCatName(cat.name);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#EAD5B8] text-[#831B2C] hover:bg-[#942134] hover:text-[#F5E8D5] text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => promptDeleteCategory(cat)}
                                  className="px-2.5 py-1 rounded-full bg-red-100 text-red-800 hover:bg-red-700 hover:text-[#F2E2C9] text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" /> Delete
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Safe Delete Confirmation & Reassignment Dialog */}
            {deleteCatTarget && (
              <div className="fixed inset-0 z-50 bg-[#5C1623]/75 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="w-full max-w-md bg-[#F5E8D5] rounded-3xl border-2 border-[#C89B42] shadow-2xl p-6 space-y-4 text-[#521621]">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#831B2C]">
                        Delete Category &ldquo;{deleteCatTarget.cat.name}&rdquo;?
                      </h3>
                      {deleteCatTarget.linkedCount > 0 ? (
                        <p className="text-xs text-[#6E3A37] mt-1">
                          Warning: <strong>{deleteCatTarget.linkedCount}</strong> existing product(s) belong to this category. None of your products or images will be deleted — choose a category below to reassign them safely first:
                        </p>
                      ) : (
                        <p className="text-xs text-[#6E3A37] mt-1">
                          No products are currently assigned to this category. Confirm to remove it from {deleteCatTarget.cat.metalGroup === 'GOLD' ? 'Gold' : 'Silver'} Jewellery.
                        </p>
                      )}
                    </div>
                  </div>

                  {deleteCatTarget.linkedCount > 0 && (
                    <div>
                      <label className="block text-xs font-bold text-[#7A2332] mb-1">
                        Move {deleteCatTarget.linkedCount} product(s) to:
                      </label>
                      <select
                        value={reassignTargetId}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#EAD5B8] border border-[#C99D46]/70 text-sm"
                      >
                        {categories
                          .filter((c) => c.id !== deleteCatTarget.cat.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              [{c.metalGroup === 'GOLD' ? 'Gold' : 'Silver'}] {c.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setDeleteCatTarget(null)}
                      className="px-4 py-2 rounded-full bg-[#EAD5B8] text-[#521621] text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deletingCat || (deleteCatTarget.linkedCount > 0 && !reassignTargetId)}
                      onClick={confirmDeleteCategory}
                      className="px-4 py-2 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {deletingCat && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {deleteCatTarget.linkedCount > 0 ? 'Reassign & Delete' : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4B: CUSTOMER MANAGEMENT & REMINDERS */}
        {activeTab === 'customers' && (
          <AdminCustomersPanel
            items={items}
            settings={settings}
            onSettingsUpdated={onSettingsUpdated}
            onInspectItem={(item) => startEditItem(item)}
            onToast={showToast}
          />
        )}

        {/* TAB 5: SHOWROOM SETTINGS & VISIT INQUIRIES (With Delete Visit!) */}
        {activeTab === 'inquiries' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-[#F5E8D5] rounded-3xl p-6 border-2 border-[#C89B42]/70 shadow-md space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#831B2C] flex items-center gap-2">
                <Store className="w-5 h-5 text-[#942134]" />
                Tadipatri Showroom Settings
              </h2>
              <form onSubmit={handleSaveSettings} className="space-y-3">
                <input
                  type="text"
                  value={settingsEdit.shopName}
                  onChange={(e) => setSettingsEdit({ ...settingsEdit, shopName: e.target.value })}
                  placeholder="Shop Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
                <input
                  type="text"
                  value={settingsEdit.tagline}
                  onChange={(e) => setSettingsEdit({ ...settingsEdit, tagline: e.target.value })}
                  placeholder="Tagline"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
                <input
                  type="text"
                  value={settingsEdit.addressLine1}
                  onChange={(e) =>
                    setSettingsEdit({ ...settingsEdit, addressLine1: e.target.value })
                  }
                  placeholder="Address Line 1"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
                <input
                  type="text"
                  value={settingsEdit.addressLine2}
                  onChange={(e) =>
                    setSettingsEdit({ ...settingsEdit, addressLine2: e.target.value })
                  }
                  placeholder="Bazar / Landmark"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
                <input
                  type="text"
                  value={settingsEdit.cityStatePin}
                  onChange={(e) =>
                    setSettingsEdit({ ...settingsEdit, cityStatePin: e.target.value })
                  }
                  placeholder="City, State, PIN"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={settingsEdit.phone}
                    onChange={(e) => setSettingsEdit({ ...settingsEdit, phone: e.target.value })}
                    placeholder="Phone"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                  />
                  <input
                    type="text"
                    value={settingsEdit.whatsapp}
                    onChange={(e) =>
                      setSettingsEdit({ ...settingsEdit, whatsapp: e.target.value })
                    }
                    placeholder="WhatsApp (with 91...)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                  />
                </div>
                <input
                  type="text"
                  value={settingsEdit.openingHours}
                  onChange={(e) =>
                    setSettingsEdit({ ...settingsEdit, openingHours: e.target.value })
                  }
                  placeholder="Opening Hours"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                />
                <div>
                  <input
                    type="url"
                    value={settingsEdit.websiteUrl || ''}
                    onChange={(e) =>
                      setSettingsEdit({ ...settingsEdit, websiteUrl: e.target.value })
                    }
                    placeholder="Live Website URL for Blue WhatsApp Links (e.g. https://razajewellers.netlify.app)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                  />
                  <p className="text-[10px] text-[#6E3A37] mt-1">
                    Optional when running locally: lets WhatsApp shares generate clickable blue HTTPS links right away.
                  </p>
                </div>

                {/* Global Weight Decimal Precision */}
                <div className="p-3.5 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#831B2C]">
                      Product Weight Decimal Precision (Display Only)
                    </label>
                    <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full bg-[#F5E8D5] text-[#942134] border border-[#C89B42]/50">
                      Sample 22.45678 → {(22.45678).toFixed(settingsEdit.weightPrecision ?? 3)} g
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([2, 3, 4] as WeightPrecision[]).map((p) => {
                      const active = (settingsEdit.weightPrecision ?? 3) === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() =>
                            setSettingsEdit({ ...settingsEdit, weightPrecision: p })
                          }
                          className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-[#942134] text-[#F5E8D5] border-[#942134] shadow-xs'
                              : 'bg-[#F5E8D5] text-[#521621] border-[#C89B42]/60 hover:bg-[#EFE0C6]'
                          }`}
                        >
                          {p} Decimals{p === 3 ? ' (Default)' : ''}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-[#6E3A37]">
                    Applies across product cards, details, catalogue &amp; search without changing stored DB values or pricing math.
                  </p>
                </div>

                {/* Editable Footer Credit & Contact Number */}
                <div className="p-3.5 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-2.5">
                  <div className="text-xs font-bold text-[#831B2C]">
                    Footer Developer Credit &amp; Contact Number
                  </div>
                  <input
                    type="text"
                    value={settingsEdit.footerCreditText ?? 'Designed & Developed by Fayaj'}
                    onChange={(e) =>
                      setSettingsEdit({ ...settingsEdit, footerCreditText: e.target.value })
                    }
                    placeholder="Designed & Developed by Fayaj"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                  />
                  <input
                    type="tel"
                    value={settingsEdit.footerPhone ?? settingsEdit.phone}
                    onChange={(e) =>
                      setSettingsEdit({ ...settingsEdit, footerPhone: e.target.value })
                    }
                    placeholder="Footer Contact Number (e.g. +91 98765 43210)"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm font-mono-num"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full py-3 rounded-full bg-[#942134] text-[#F5E8D5] font-bold text-sm hover:bg-[#831B2C] transition cursor-pointer"
                >
                  {savingSettings ? 'Saving...' : 'Save Showroom Details'}
                </button>
              </form>

              <div className="pt-5 mt-5 border-t border-[#C89B42]/45 space-y-3">
                <h3 className="font-display text-xl font-bold text-[#831B2C] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#942134]" />
                  Admin Login &amp; Password Security
                </h3>
                <p className="text-xs text-[#6E3A37]">
                  Set your private Admin Username &amp; Password so only you can access the `/admin` portal.
                </p>
                <form onSubmit={handleUpdateCredentials} className="space-y-2.5">
                  <input
                    type="password"
                    required
                    value={secCurrentPassword}
                    onChange={(e) => setSecCurrentPassword(e.target.value)}
                    placeholder="Current Password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={secNewUsername}
                    onChange={(e) => setSecNewUsername(e.target.value)}
                    placeholder="New Admin Username (min 3 chars)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      required
                      value={secNewPassword}
                      onChange={(e) => setSecNewPassword(e.target.value)}
                      placeholder="New Password (min 6 chars)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                    />
                    <input
                      type="password"
                      required
                      value={secConfirmPassword}
                      onChange={(e) => setSecConfirmPassword(e.target.value)}
                      placeholder="Confirm New Password"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingCreds}
                    className="w-full py-2.5 rounded-full bg-[#831B2C] text-[#EBC97D] border border-[#C89B42]/60 font-bold text-xs hover:bg-[#731624] transition cursor-pointer disabled:opacity-60"
                  >
                    {savingCreds ? 'Updating Login Credentials...' : 'Update Private Admin Credentials'}
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#F5E8D5] rounded-3xl p-6 border-2 border-[#C89B42]/70 shadow-md space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#831B2C] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#942134]" />
                Customer Showroom Visit Requests ({inquiries.length})
              </h2>
              {inquiries.length === 0 ? (
                <p className="text-sm text-[#6E3A37] py-8 text-center">
                  No showroom visit requests yet. Customers can submit requests from their Favourites shortlist.
                </p>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {inquiries.map((inq) => {
                    const matchedLikedItems = inq.itemSkus
                      .map((sku) =>
                        items.find(
                          (it) => it.sku.toUpperCase() === String(sku || '').trim().toUpperCase()
                        )
                      )
                      .filter((x): x is JewelryItem => Boolean(x));

                    const rawDigits = String(inq.phone || '').replace(/\D/g, '');
                    const waPhone =
                      rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
                    const origin =
                      typeof window !== 'undefined' ? window.location.origin : '';
                    const adminWaText = encodeURIComponent(
                      `Namaste ${inq.customerName}! Regarding your Raza Jewel shortlisted items:\n` +
                        (matchedLikedItems.length > 0
                          ? matchedLikedItems
                              .map(
                                (it, idx) =>
                                  `${idx + 1}. ${it.name} (${it.sku}) - ${formatWeight(
                                    it.netWeight
                                  )} | ${origin}/share/${it.id}`
                              )
                              .join('\n')
                          : inq.itemSkus.join(', '))
                    );

                    return (
                      <div
                        key={inq.id}
                        className="p-4 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-col min-[380px]:flex-row items-start justify-between gap-2.5 sm:gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-[#521621]">
                                {inq.customerName}
                              </span>
                              <span className="font-mono-num text-[#942134] font-bold">
                                {inq.phone}
                              </span>
                            </div>
                            {inq.preferredDate && (
                              <div className="text-[#831B2C]">
                                Preferred Visit: {inq.preferredDate}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${adminWaText}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F2E2C9] text-[11px] font-bold inline-flex items-center gap-1 transition"
                              >
                                <MessageCircle className="w-3 h-3" />
                                WhatsApp
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={deletingInquiryId === inq.id}
                              onClick={() => handleDeleteInquiry(inq.id)}
                              className="px-2.5 py-1.5 rounded-full bg-red-100 text-red-800 hover:bg-red-700 hover:text-[#F2E2C9] text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                            >
                              {deletingInquiryId === inq.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                              Delete
                            </button>
                          </div>
                        </div>

                        {matchedLikedItems.length > 0 ? (
                          <div className="space-y-1.5 pt-1 border-t border-[#C89B42]/35">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A1828]">
                              Customer Liked Items ({matchedLikedItems.length})
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {matchedLikedItems.map((liked) => (
                                <div
                                  key={`${inq.id}-${liked.id}`}
                                  onClick={() => startEditItem(liked)}
                                  className="flex items-center gap-2 p-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/50 cursor-pointer hover:border-[#942134] transition"
                                >
                                  <img
                                    src={liked.coverImageUrl}
                                    alt={liked.name}
                                    className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[#EAD5B8]"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold text-[11px] text-[#521621] truncate">
                                      {liked.name}
                                    </div>
                                    <div className="text-[10px] text-[#6E3A37] font-mono-num truncate">
                                      {liked.sku} • {formatWeight(liked.netWeight)} •{' '}
                                      {getPurityShortLabel(liked.metalPurity)}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          inq.itemSkus.length > 0 && (
                            <div className="text-[#6E3A37]">
                              Shortlisted Codes:{' '}
                              <span className="font-mono-num font-semibold">
                                {inq.itemSkus.join(', ')}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
