import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Heart,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import type {
  CustomerDirectoryResponse,
  JewelryItem,
  RegisteredCustomer,
  ReminderCapabilities,
  ReminderSendResult,
  StoreSettings,
} from '../types/jewelry';
import {
  formatWeight,
  isValidIndianMobileInput,
  normalizeIndianMobileInput,
  resolveShareOrigin,
} from '../utils/pricing';

interface AdminCustomersPanelProps {
  items: JewelryItem[];
  settings: StoreSettings;
  onSettingsUpdated?: (settings: StoreSettings) => void;
  onInspectItem: (item: JewelryItem) => void;
  onToast: (message: string) => void;
}

type DeliveryMethod = 'direct' | 'open_app';
type BatchRowStatus =
  | 'pending'
  | 'sending'
  | 'accepted'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'skipped'
  | 'handled';

interface BatchRecipientRow {
  customer: RegisteredCustomer;
  phone10: string;
  message: string;
  favoriteItems: JewelryItem[];
  status: BatchRowStatus;
  provider?: string;
  messageId?: string;
  error?: string;
}

const DEFAULT_STRUCTURED_TEMPLATE = `Hello [Customer Name],

We hope you are doing well!

Come and Visit Our Shop!

You recently added these jewellery items to your favourites:

[Favourite Products]

Visit our website to explore these beautiful collections.

Thank you,
RAZA JEWELLERS`;

// Lightweight client caches so switching tabs or revisiting pages is near-instant
const CACHE_TTL_MS = 45_000;
const directoryCache = new Map<string, { data: CustomerDirectoryResponse; ts: number }>();
const favoritesCache = new Map<string, number[]>();
let capsCache: { data: ReminderCapabilities; ts: number } | null = null;

function buildProductUrl(origin: string, itemId: number): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/share/${itemId}`;
}

function buildPersonalizedMessage(params: {
  customer: RegisteredCustomer;
  favoriteItems: JewelryItem[];
  template: string;
  origin: string;
  shopName: string;
}): string {
  const { customer, favoriteItems, template, origin, shopName } = params;
  const trimmedTemplate = template.trim();

  const productBlocks = favoriteItems.map(
    (it) => `${it.name}\n${buildProductUrl(origin, it.id)}`
  );
  const productsText = productBlocks.join('\n\n');

  // If admin intentionally left the message blank, send ONLY the favourite product links
  if (!trimmedTemplate) {
    return productsText;
  }

  let body = template
    .replace(/\[Customer Name\]|\{customerName\}/gi, customer.name || 'Valued Customer')
    .replace(/\[Shop Name\]|\{shopName\}/gi, shopName || 'RAZA JEWELLERS');

  const hasPlaceholder = /\[Favourite Products\]|\{FAVOURITE_PRODUCTS\}/i.test(body);

  if (favoriteItems.length === 0) {
    if (hasPlaceholder) {
      // Remove default favourite intro line + placeholder cleanly when customer has no favourites
      body = body
        .replace(/You recently added these jewellery items to your favourites:\s*\n*/gi, '')
        .replace(/\[Favourite Products\]|\{FAVOURITE_PRODUCTS\}\s*\n*/gi, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
    return body.trim();
  }

  if (hasPlaceholder) {
    return body
      .replace(/\[Favourite Products\]|\{FAVOURITE_PRODUCTS\}/gi, productsText)
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Custom non-blank message without placeholder: append the customer's favourite links below cleanly
  return `${body.trim()}\n\nYou recently added these jewellery items to your favourites:\n\n${productsText}`;
}

interface CustomerListCardProps {
  customer: RegisteredCustomer;
  isDetailActive: boolean;
  isChecked: boolean;
  isSelectionMode: boolean;
  isArchivedView: boolean;
  restoringSingle: boolean;
  onCardClick: (customer: RegisteredCustomer) => void;
  onLongPressEnter: (customer: RegisteredCustomer) => void;
  onQuickRestore?: (customer: RegisteredCustomer) => void;
}

const LONG_PRESS_MS = 440;
const SCROLL_MOVE_THRESHOLD_PX = 8;

const CustomerListCard = memo(function CustomerListCard({
  customer,
  isDetailActive,
  isChecked,
  isSelectionMode,
  isArchivedView,
  restoringSingle,
  onCardClick,
  onLongPressEnter,
  onQuickRestore,
}: CustomerListCardProps) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const [pressing, setPressing] = useState(false);

  const p10 = customer.phone ? normalizeIndianMobileInput(customer.phone) : '';
  const hasMob = Boolean(p10 && isValidIndianMobileInput(p10));
  const initial = (customer.name || 'C').trim().slice(0, 1).toUpperCase();

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
    setPressing(false);
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  // Cancel pending long press immediately if page begins scrolling on touch devices
  useEffect(() => {
    if (!pressing) return;
    const onScroll = () => clearTimer();
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [pressing, clearTimer]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary mouse button / touch / pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClickRef.current = false;
    startPosRef.current = { x: e.clientX, y: e.clientY };

    if (isSelectionMode) return;

    setPressing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      startPosRef.current = null;
      suppressClickRef.current = true;
      setPressing(false);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(18);
      }
      onLongPressEnter(customer);
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPosRef.current || timerRef.current === null) return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;
    if (Math.hypot(dx, dy) > SCROLL_MOVE_THRESHOLD_PX) {
      // User is scrolling/swiping — cancel long-press immediately
      clearTimer();
    }
  };

  const handleClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onCardClick(customer);
  };

  const highlighted = isSelectionMode ? isChecked : isDetailActive;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelectionMode ? isChecked : isDetailActive}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearTimer}
      onPointerCancel={clearTimer}
      onPointerLeave={clearTimer}
      onContextMenu={(e) => {
        // Prevent browser long-press context sheet from interfering with Gmail selection
        e.preventDefault();
      }}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCardClick(customer);
        }
      }}
      style={{ WebkitTouchCallout: 'none' }}
      className={`group select-none touch-pan-y p-3.5 sm:p-4 rounded-2xl border transition-all duration-150 cursor-pointer flex items-start gap-3 ${
        pressing ? 'scale-[0.985]' : 'scale-100'
      } ${
        highlighted
          ? 'bg-[#942134] text-[#F5E8D5] border-[#C89B42] ring-2 ring-[#C89B42]/70 shadow-md'
          : 'bg-[#EAD5B8] text-[#521621] border-[#C89B42]/60 hover:border-[#942134] hover:bg-[#EFE0C6]'
      }`}
    >
      {/* Gmail-style Avatar / Selection Checkbox Pill */}
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-sm transition-transform duration-150 ${
          isSelectionMode
            ? isChecked
              ? 'bg-[#C89B42] text-[#521621] scale-105 shadow-xs'
              : highlighted
                ? 'border-2 border-[#EBC97D] bg-[#831B2C]'
                : 'border-2 border-[#942134]/60 bg-[#F5E8D5] text-[#831B2C]'
            : highlighted
              ? 'bg-[#C89B42] text-[#521621]'
              : 'bg-[#942134] text-[#F5E8D5]'
        }`}
      >
        {isSelectionMode ? (
          isChecked ? (
            <Check className="w-5 h-5 stroke-[2.75]" />
          ) : (
            <span className="w-3.5 h-3.5 rounded-full border border-current opacity-60" />
          )
        ) : (
          initial
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="font-bold text-sm sm:text-[15px] truncate">{customer.name}</span>
            {!hasMob && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  highlighted
                    ? 'bg-amber-300 text-[#521621]'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}
              >
                No Mobile
              </span>
            )}
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
              highlighted
                ? 'bg-[#831B2C] text-[#EBC97D] border border-[#C89B42]/50'
                : 'bg-[#F5E8D5] text-[#942134] border border-[#C89B42]/50'
            }`}
          >
            <Heart className="w-2.5 h-2.5 fill-current" />
            {customer.favoriteCount}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs opacity-90">
          {hasMob && (
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Phone className="w-3 h-3 shrink-0" />
              +91 {p10}
            </span>
          )}
          {customer.email && (
            <span className="inline-flex items-center gap-1 truncate max-w-full">
              <Mail className="w-3 h-3 shrink-0" />
              <span className="truncate">{customer.email}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] opacity-75">
          <span>
            Joined {new Date(customer.createdAt).toLocaleDateString('en-IN')}
            {isArchivedView && customer.archivedAt
              ? ` • Archived ${new Date(customer.archivedAt).toLocaleDateString('en-IN')}`
              : ''}
          </span>
          <div className="flex items-center gap-2">
            {isArchivedView && !isSelectionMode && onQuickRestore && (
              <button
                type="button"
                disabled={restoringSingle}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickRestore(customer);
                }}
                className="px-2.5 py-0.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F5E8D5] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
              >
                <ArchiveRestore className="w-3 h-3" />
                Restore
              </button>
            )}
            {!isSelectionMode && (
              <span className="font-semibold">Tap to view • Hold to select</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export function AdminCustomersPanel({
  items,
  settings,
  onSettingsUpdated,
  onInspectItem,
  onToast,
}: AdminCustomersPanelProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [customerView, setCustomerView] = useState<'active' | 'archived'>('active');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [archivedCount, setArchivedCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [customers, setCustomers] = useState<RegisteredCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const fetchAbortRef = useRef<AbortController | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  // Detail section ref for smooth mobile jump when inspecting a tapped customer
  const detailPanelRef = useRef<HTMLDivElement | null>(null);

  // Selected customer & lazy-loaded favourites
  const [selectedCustomer, setSelectedCustomer] = useState<RegisteredCustomer | null>(null);
  const [selectedFavIds, setSelectedFavIds] = useState<number[]>([]);
  const [loadingSelectedFavs, setLoadingSelectedFavs] = useState(false);

  // Multi-select / Gmail Selection Mode (keyed by customer ID so selection persists across pages)
  const [bulkSelection, setBulkSelection] = useState<Record<string, RegisteredCustomer>>({});
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectingAllEligible, setSelectingAllEligible] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archivingBusy, setArchivingBusy] = useState(false);

  // Provider capabilities
  const [capabilities, setCapabilities] = useState<ReminderCapabilities | null>(
    () => capsCache?.data || null
  );

  // Editable Reminder Message Template (allows blank "" for links-only mode)
  const initialTemplate =
    typeof settings.reminderTemplate === 'string'
      ? settings.reminderTemplate === 'Come and Visit Our Shop!'
        ? DEFAULT_STRUCTURED_TEMPLATE
        : settings.reminderTemplate
      : DEFAULT_STRUCTURED_TEMPLATE;
  const [templateInput, setTemplateInput] = useState<string>(initialTemplate);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Messaging mode & channels (default 'open_app', persisted to latest admin choice)
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(() => {
    try {
      const saved = localStorage.getItem('raza_admin_delivery_method');
      return saved === 'direct' ? 'direct' : 'open_app';
    } catch {
      return 'open_app';
    }
  });
  const selectDeliveryMethod = useCallback((method: DeliveryMethod) => {
    setDeliveryMethod(method);
    setConfirmReady(false);
    try {
      localStorage.setItem('raza_admin_delivery_method', method);
    } catch {
      // ignore storage errors
    }
  }, []);
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [previewCustomerId, setPreviewCustomerId] = useState<string>('');
  const [preparingBatch, setPreparingBatch] = useState(false);
  const [confirmReady, setConfirmReady] = useState(false);
  const [sendingBatch, setSendingBatch] = useState(false);
  const [batchRows, setBatchRows] = useState<BatchRecipientRow[]>([]);
  const batchAbortRef = useRef(false);

  // Single message quick override when targeting 1 customer
  const [singleOverrideText, setSingleOverrideText] = useState<string | null>(null);

  const shareOrigin = useMemo(
    () => resolveShareOrigin(settings.websiteUrl),
    [settings.websiteUrl]
  );
  const isLocalShareOrigin =
    shareOrigin.includes('localhost') || shareOrigin.includes('127.0.0.1');

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 220);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (typeof settings.reminderTemplate === 'string') {
      setTemplateInput(
        settings.reminderTemplate === 'Come and Visit Our Shop!'
          ? DEFAULT_STRUCTURED_TEMPLATE
          : settings.reminderTemplate
      );
    }
  }, [settings.reminderTemplate]);

  const itemById = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);

  const filterActiveUniqueIds = useCallback(
    (ids: number[]) => {
      const seen = new Set<number>();
      const out: number[] = [];
      for (const rawId of ids) {
        const id = Number(rawId);
        if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
        if (itemById.size > 0 && !itemById.has(id)) continue;
        seen.add(id);
        out.push(id);
      }
      return out;
    },
    [itemById]
  );

  const loadCustomerFavorites = useCallback(
    async (customer: RegisteredCustomer | null) => {
      if (!customer) {
        setSelectedFavIds([]);
        return;
      }
      const applyResolved = (rawIds: number[]) => {
        const cleanIds = filterActiveUniqueIds(rawIds);
        favoritesCache.set(customer.id, cleanIds);
        setSelectedFavIds(cleanIds);
        if (customer.favoriteCount !== cleanIds.length) {
          setCustomers((prev) =>
            prev.map((c) => (c.id === customer.id ? { ...c, favoriteCount: cleanIds.length } : c))
          );
          setSelectedCustomer((prev) =>
            prev && prev.id === customer.id ? { ...prev, favoriteCount: cleanIds.length } : prev
          );
        }
      };

      if (Array.isArray(customer.favoriteIds)) {
        applyResolved(customer.favoriteIds);
        return;
      }
      const cached = favoritesCache.get(customer.id);
      if (cached) {
        applyResolved(cached);
        return;
      }
      setLoadingSelectedFavs(true);
      try {
        const ids = await api.getUserFavorites(customer.id);
        applyResolved(ids);
      } catch {
        setSelectedFavIds([]);
      } finally {
        setLoadingSelectedFavs(false);
      }
    },
    [filterActiveUniqueIds]
  );

  const loadCustomers = useCallback(
    async (forceFresh = false) => {
      const cacheKey = `${customerView}|${debouncedSearch}|${page}|15`;
      const cached = !forceFresh ? directoryCache.get(cacheKey) : undefined;
      if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
        setCustomers(cached.data.customers);
        setTotal(cached.data.total);
        if (typeof cached.data.activeCount === 'number') setActiveCount(cached.data.activeCount);
        if (typeof cached.data.archivedCount === 'number') setArchivedCount(cached.data.archivedCount);
        setTotalPages(cached.data.totalPages);
        setLoading(false);
        setSelectedCustomer((prev) => {
          const next =
            (prev && cached.data.customers.find((c) => c.id === prev.id)) ||
            cached.data.customers[0] ||
            null;
          void loadCustomerFavorites(next);
          return next;
        });
        return;
      }

      fetchAbortRef.current?.abort();
      const ctrl = new AbortController();
      fetchAbortRef.current = ctrl;

      if (customers.length === 0) setLoading(true);
      else setRefreshing(true);
      setError('');

      try {
        const capsNeeded = !capsCache || forceFresh || Date.now() - capsCache.ts > CACHE_TTL_MS;
        const [dir, caps] = await Promise.all([
          api.getCustomers({
            q: debouncedSearch,
            view: customerView,
            page,
            pageSize: 15,
            signal: ctrl.signal,
          }),
          capsNeeded ? api.getReminderCapabilities().catch(() => null) : Promise.resolve(null),
        ]);

        if (ctrl.signal.aborted) return;

        directoryCache.set(cacheKey, { data: dir, ts: Date.now() });
        setCustomers(dir.customers);
        setTotal(dir.total);
        if (typeof dir.activeCount === 'number') setActiveCount(dir.activeCount);
        if (typeof dir.archivedCount === 'number') setArchivedCount(dir.archivedCount);
        setTotalPages(dir.totalPages);
        if (caps) {
          capsCache = { data: caps, ts: Date.now() };
          setCapabilities(caps);
        }
        setSelectedCustomer((prev) => {
          const next =
            (prev && dir.customers.find((c) => c.id === prev.id)) || dir.customers[0] || null;
          void loadCustomerFavorites(next);
          return next;
        });
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Could not load customer directory.');
      } finally {
        if (!ctrl.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [customerView, debouncedSearch, page, customers.length, loadCustomerFavorites]
  );

  useEffect(() => {
    void loadCustomers(false);
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, [loadCustomers]);

  const scrollToDetailPanelMobile = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, []);

  const handleSelectCustomer = useCallback(
    (customer: RegisteredCustomer) => {
      setSelectedCustomer(customer);
      setSingleOverrideText(null);
      setConfirmReady(false);
      setBatchRows([]);
      void loadCustomerFavorites(customer);
      scrollToDetailPanelMobile();
    },
    [loadCustomerFavorites, scrollToDetailPanelMobile]
  );

  const toggleBulkCustomer = useCallback((customer: RegisteredCustomer) => {
    setBatchRows([]);
    setConfirmReady(false);
    setBulkSelection((prev) => {
      const next = { ...prev };
      if (next[customer.id]) delete next[customer.id];
      else next[customer.id] = customer;
      if (Object.keys(next).length === 0) {
        setSelectionMode(false);
      } else {
        setSelectionMode(true);
      }
      return next;
    });
  }, []);

  const handleEnterLongPressSelection = useCallback((customer: RegisteredCustomer) => {
    setBatchRows([]);
    setConfirmReady(false);
    setSelectionMode(true);
    setBulkSelection((prev) => ({ ...prev, [customer.id]: customer }));
  }, []);

  const handleCardClick = useCallback(
    (customer: RegisteredCustomer) => {
      if (selectionMode) {
        toggleBulkCustomer(customer);
      } else {
        handleSelectCustomer(customer);
      }
    },
    [selectionMode, toggleBulkCustomer, handleSelectCustomer]
  );

  const handleSelectPageCustomers = useCallback(() => {
    setBatchRows([]);
    setConfirmReady(false);
    setSelectionMode(true);
    setBulkSelection((prev) => {
      const next = { ...prev };
      for (const c of customers) next[c.id] = c;
      return next;
    });
  }, [customers]);

  const handleSelectAllEligible = async () => {
    setSelectingAllEligible(true);
    setBatchRows([]);
    setConfirmReady(false);
    try {
      const res = await api.getCustomers({
        q: debouncedSearch,
        eligibleOnly: true,
        all: true,
      });
      if (res.customers.length === 0) {
        onToast('No customers with a valid 10-digit Indian mobile match the current filter.');
        return;
      }
      setSelectionMode(true);
      setBulkSelection((prev) => {
        const next = { ...prev };
        for (const c of res.customers) next[c.id] = c;
        return next;
      });
      onToast(`Selected all ${res.customers.length} mobile-eligible customer(s).`);
    } catch (err: any) {
      onToast(`Failed to select eligible customers: ${err?.message || 'Error'}`);
    } finally {
      setSelectingAllEligible(false);
    }
  };

  const handleClearBulkSelection = useCallback(() => {
    setBulkSelection({});
    setSelectionMode(false);
    setArchiveConfirmOpen(false);
    setBatchRows([]);
    setConfirmReady(false);
  }, []);

  const handleSwitchCustomerView = useCallback(
    (nextView: 'active' | 'archived') => {
      if (nextView === customerView) return;
      setCustomerView(nextView);
      setPage(1);
      handleClearBulkSelection();
    },
    [customerView, handleClearBulkSelection]
  );

  const handleArchiveOrRestore = useCallback(
    async (action: 'archive' | 'restore', targetIds: string[]) => {
      if (targetIds.length === 0) return;
      setArchivingBusy(true);
      try {
        const res = await api.updateCustomerArchiveStatus(action, targetIds);
        directoryCache.clear();
        setActiveCount(res.activeCount);
        setArchivedCount(res.archivedCount);
        setArchiveConfirmOpen(false);
        handleClearBulkSelection();
        await loadCustomers(true);
        onToast(
          action === 'archive'
            ? `Removed ${res.updatedCount} customer(s) from Registered Customers (data & favourites preserved in Archived).`
            : `Restored ${res.updatedCount} customer(s) to Registered Customers.`
        );
      } catch (err: any) {
        onToast(err?.message || `Failed to ${action} customer(s).`);
      } finally {
        setArchivingBusy(false);
      }
    },
    [handleClearBulkSelection, loadCustomers, onToast]
  );

  // Allow wheel / touchpad scrolling inside the customer list to seamlessly hand off to the parent page at top/bottom
  const handleCustomerListWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const el = e.currentTarget;
    if (el.scrollHeight <= el.clientHeight + 1) return;
    const atTop = el.scrollTop <= 1;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
      window.scrollBy({ top: e.deltaY, left: 0, behavior: 'auto' });
    }
  }, []);

  // Support Esc key to exit Gmail selection mode quickly on desktop/laptop
  useEffect(() => {
    if (!selectionMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClearBulkSelection();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectionMode, handleClearBulkSelection]);

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTemplate(true);
    try {
      const updated = await api.updateSettings({
        ...settings,
        reminderTemplate: templateInput.trim(),
      });
      onSettingsUpdated?.(updated);
      setSingleOverrideText(null);
      setConfirmReady(false);
      setBatchRows([]);
      onToast(
        templateInput.trim()
          ? 'Reminder template saved persistently!'
          : 'Blank template saved — customers will receive product links only.'
      );
    } catch (err: any) {
      onToast(`Failed to save template: ${err?.message || 'Error'}`);
    } finally {
      setSavingTemplate(false);
    }
  };

  // Active target audience: Bulk selection if >= 1 selected via checkboxes, otherwise selected single customer
  const bulkList = useMemo(() => Object.values(bulkSelection), [bulkSelection]);
  const isBulkMode = bulkList.length > 0;
  const targetCustomers = useMemo(
    () => (isBulkMode ? bulkList : selectedCustomer ? [selectedCustomer] : []),
    [isBulkMode, bulkList, selectedCustomer]
  );

  // Deduplicate by normalized mobile while counting eligible vs skipped
  const audienceBreakdown = useMemo(() => {
    const seenPhones = new Set<string>();
    const eligible: Array<{ customer: RegisteredCustomer; phone10: string }> = [];
    const skipped: Array<{ customer: RegisteredCustomer; reason: string }> = [];

    for (const c of targetCustomers) {
      const p10 = c.phone ? normalizeIndianMobileInput(c.phone) : '';
      if (!p10 || !isValidIndianMobileInput(p10)) {
        skipped.push({ customer: c, reason: 'No valid 10-digit Indian mobile number' });
        continue;
      }
      if (seenPhones.has(p10)) {
        skipped.push({ customer: c, reason: 'Duplicate mobile number in selection' });
        continue;
      }
      seenPhones.add(p10);
      eligible.push({ customer: c, phone10: p10 });
    }
    return { eligible, skipped };
  }, [targetCustomers]);

  const selectedFavorites = useMemo(() => {
    const seen = new Set<number>();
    const out: JewelryItem[] = [];
    for (const rawId of selectedFavIds) {
      const id = Number(rawId);
      if (seen.has(id)) continue;
      const match = itemById.get(id);
      if (match) {
        seen.add(id);
        out.push(match);
      }
    }
    return out;
  }, [selectedFavIds, itemById]);

  const previewTarget = useMemo(() => {
    if (!isBulkMode) return selectedCustomer;
    return (
      bulkList.find((c) => c.id === previewCustomerId) ||
      audienceBreakdown.eligible[0]?.customer ||
      bulkList[0] ||
      null
    );
  }, [isBulkMode, selectedCustomer, bulkList, previewCustomerId, audienceBreakdown.eligible]);

  const [previewTargetFavIds, setPreviewTargetFavIds] = useState<number[]>([]);
  useEffect(() => {
    if (!previewTarget) {
      setPreviewTargetFavIds([]);
      return;
    }
    if (!isBulkMode && previewTarget.id === selectedCustomer?.id) {
      setPreviewTargetFavIds(selectedFavIds);
      return;
    }
    const cached = favoritesCache.get(previewTarget.id);
    if (cached) {
      setPreviewTargetFavIds(cached);
      return;
    }
    let cancelled = false;
    api
      .getFavoritesBatch([previewTarget.id])
      .then((map) => {
        if (cancelled) return;
        const ids = map[previewTarget.id] || [];
        favoritesCache.set(previewTarget.id, ids);
        setPreviewTargetFavIds(ids);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [previewTarget, isBulkMode, selectedCustomer?.id, selectedFavIds]);

  const previewTargetItems = useMemo(() => {
    const seen = new Set<number>();
    const out: JewelryItem[] = [];
    for (const rawId of previewTargetFavIds) {
      const id = Number(rawId);
      if (seen.has(id)) continue;
      const match = itemById.get(id);
      if (match) {
        seen.add(id);
        out.push(match);
      }
    }
    return out;
  }, [previewTargetFavIds, itemById]);

  const computedPreviewMessage = useMemo(() => {
    if (!previewTarget) return '';
    return buildPersonalizedMessage({
      customer: previewTarget,
      favoriteItems: previewTargetItems,
      template: templateInput,
      origin: shareOrigin,
      shopName: settings.shopName,
    });
  }, [previewTarget, previewTargetItems, templateInput, shareOrigin, settings.shopName]);

  const activeSingleMessage = !isBulkMode && singleOverrideText !== null ? singleOverrideText : computedPreviewMessage;

  const prepareRecipientRows = useCallback(async (): Promise<BatchRecipientRow[]> => {
    setPreparingBatch(true);
    try {
      const missingIds = audienceBreakdown.eligible
        .map((e) => e.customer.id)
        .filter((id) => !favoritesCache.has(id));

      for (let i = 0; i < missingIds.length; i += 50) {
        const chunk = missingIds.slice(i, i + 50);
        const batchMap = await api.getFavoritesBatch(chunk);
        for (const id of chunk) {
          favoritesCache.set(id, batchMap[id] || []);
        }
      }

      const rows: BatchRecipientRow[] = [];
      for (const { customer, phone10 } of audienceBreakdown.eligible) {
        const favIds = favoritesCache.get(customer.id) || [];
        const favItems = favIds
          .map((id) => items.find((it) => it.id === id))
          .filter((it): it is JewelryItem => Boolean(it));

        const message =
          !isBulkMode && singleOverrideText !== null
            ? singleOverrideText.trim()
            : buildPersonalizedMessage({
                customer,
                favoriteItems: favItems,
                template: templateInput,
                origin: shareOrigin,
                shopName: settings.shopName,
              });

        if (!message) {
          rows.push({
            customer,
            phone10,
            message: '',
            favoriteItems: favItems,
            status: 'skipped',
            error: 'Skipped: template is blank and customer has no active favourites.',
          });
        } else {
          rows.push({
            customer,
            phone10,
            message,
            favoriteItems: favItems,
            status: 'pending',
          });
        }
      }

      for (const s of audienceBreakdown.skipped) {
        rows.push({
          customer: s.customer,
          phone10: '',
          message: '',
          favoriteItems: [],
          status: 'skipped',
          error: s.reason,
        });
      }

      setBatchRows(rows);
      return rows;
    } finally {
      setPreparingBatch(false);
    }
  }, [
    audienceBreakdown,
    items,
    isBulkMode,
    singleOverrideText,
    templateInput,
    shareOrigin,
    settings.shopName,
  ]);

  const handleOpenPreviewConfirm = async () => {
    const rows = await prepareRecipientRows();
    const runnableCount = rows.filter((r) => r.status === 'pending').length;
    if (runnableCount === 0) {
      onToast('No eligible recipients with a sendable message.');
      return;
    }
    setConfirmReady(true);
  };

  const executeDirectSendRows = async (rowsToSend: BatchRecipientRow[], retryOnlyFailed = false) => {
    setSendingBatch(true);
    setConfirmReady(false);
    batchAbortRef.current = false;

    const targetIndices = rowsToSend
      .map((r, idx) => ({ r, idx }))
      .filter(({ r }) => (retryOnlyFailed ? r.status === 'failed' : r.status === 'pending'))
      .map(({ idx }) => idx);

    for (let step = 0; step < targetIndices.length; step++) {
      if (batchAbortRef.current) break;
      const idx = targetIndices[step];
      const row = rowsToSend[idx];

      setBatchRows((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, status: 'sending', error: undefined } : item))
      );

      try {
        const res = await api.sendCustomerReminder({
          customerId: row.customer.id,
          customerName: row.customer.name,
          toPhone: row.phone10,
          message: row.message,
          channel,
        });

        setBatchRows((prev) =>
          prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  status: res.ok ? (res.status as BatchRowStatus) : 'failed',
                  provider: res.provider,
                  messageId: res.messageId,
                  error: res.ok ? undefined : res.error || `Status: ${res.status}`,
                }
              : item
          )
        );
      } catch (err: any) {
        const errMsg = err?.message || 'Network or provider error';
        setBatchRows((prev) =>
          prev.map((item, i) =>
            i === idx ? { ...item, status: 'failed', error: errMsg } : item
          )
        );
      }

      // Gentle batch rate-limit pacing between recipients
      if (step < targetIndices.length - 1 && !batchAbortRef.current) {
        await new Promise((r) => setTimeout(r, 280));
      }
    }

    setSendingBatch(false);
  };

  const handleConfirmDirectSend = async () => {
    const activeRows = batchRows.length > 0 ? batchRows : await prepareRecipientRows();
    await executeDirectSendRows(activeRows, false);
  };

  const handleRetryFailedOnly = async () => {
    await executeDirectSendRows(batchRows, true);
  };

  const handlePrepareOpenAppQueue = async () => {
    selectDeliveryMethod('open_app');
    await prepareRecipientRows();
  };

  const handleOpenManualAppForRow = (idx: number, appType: 'whatsapp' | 'sms') => {
    const row = batchRows[idx];
    if (!row || !row.phone10 || !row.message) return;
    const url =
      appType === 'whatsapp'
        ? `https://wa.me/91${row.phone10}?text=${encodeURIComponent(row.message)}`
        : `sms:+91${row.phone10}?body=${encodeURIComponent(row.message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setBatchRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, status: 'handled' } : r))
    );
  };

  const handleSkipManualRow = (idx: number) => {
    setBatchRows((prev) =>
      prev.map((r, i) =>
        i === idx ? { ...r, status: 'skipped', error: 'Skipped manually by admin' } : r
      )
    );
  };

  const handleRefreshDeliveryStatus = async (idx: number) => {
    const row = batchRows[idx];
    if (!row?.messageId || !row?.provider) return;
    try {
      const updated = await api.checkReminderStatus(row.messageId, row.provider);
      if (updated.status) {
        setBatchRows((prev) =>
          prev.map((r, i) =>
            i === idx
              ? {
                  ...r,
                  status: updated.status as BatchRowStatus,
                  error: updated.error || r.error,
                }
              : r
          )
        );
      }
    } catch {
      onToast('Could not refresh delivery status.');
    }
  };

  const providerReadyForChannel =
    channel === 'whatsapp'
      ? Boolean(capabilities?.whatsappCloudConfigured || capabilities?.twilioConfigured)
      : Boolean(capabilities?.twilioConfigured);

  const batchSummary = useMemo(() => {
    const counts = { acceptedOrSent: 0, deliveredOrRead: 0, handled: 0, failed: 0, pending: 0, skipped: 0 };
    for (const r of batchRows) {
      if (r.status === 'delivered' || r.status === 'read') counts.deliveredOrRead++;
      else if (r.status === 'accepted' || r.status === 'sent') counts.acceptedOrSent++;
      else if (r.status === 'handled') counts.handled++;
      else if (r.status === 'failed') counts.failed++;
      else if (r.status === 'skipped') counts.skipped++;
      else counts.pending++;
    }
    return counts;
  }, [batchRows]);

  return (
    <div className="space-y-5">
      {/* Editable Reminder Template Builder */}
      <div className="bg-[#F5E8D5] rounded-3xl p-4 sm:p-5 border-2 border-[#C89B42]/70 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#942134]" />
              Personalized Reminder Template
            </h2>
            <p className="text-xs text-[#6E3A37] mt-0.5">
              Customize greeting &amp; shop text. Use <code className="px-1 rounded bg-[#EAD5B8]">[Customer Name]</code> &amp; <code className="px-1 rounded bg-[#EAD5B8]">[Favourite Products]</code> — or leave blank to send <strong>product links only</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTemplateInput(DEFAULT_STRUCTURED_TEMPLATE);
              setSingleOverrideText(null);
            }}
            className="px-3 py-1 rounded-full bg-[#EAD5B8] hover:bg-[#DFC39D] border border-[#C89B42]/60 text-[#831B2C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Default
          </button>
        </div>

        <form onSubmit={handleSaveTemplate} className="space-y-2.5">
          <textarea
            rows={5}
            value={templateInput}
            onChange={(e) => {
              setTemplateInput(e.target.value);
              setSingleOverrideText(null);
            }}
            placeholder="Leave empty to send ONLY the customer's favourite product names & URLs..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs sm:text-sm text-[#521621] focus:outline-none focus:border-[#942134] leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#6E3A37]">
              {templateInput.trim()
                ? 'Active mode: Personalized template + customer favourite links.'
                : 'Links-only mode: No intro/closing text will be sent — only favourite product links.'}
            </span>
            <button
              type="submit"
              disabled={savingTemplate}
              className="px-5 py-2 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
            >
              {savingTemplate ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[#EBC97D]" />
              )}
              Save Template
            </button>
          </div>
        </form>
      </div>

      {/* Main Split Workspace: Scrollable Directory (Left) + Selected/Bulk Messaging Studio (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Fast Cached & Scrollable Registered Customers */}
        <div className="lg:col-span-6 bg-[#F5E8D5] rounded-3xl p-4 sm:p-5 border-2 border-[#C89B42]/70 shadow-md space-y-3 min-w-0">
          {/* Fixed Top Header, View Switcher, Search & Selection Controls */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#942134]" />
                {customerView === 'archived'
                  ? `Archived Customers (${total})`
                  : `Registered Customers (${total})`}
              </h3>
              <p className="text-[11px] text-[#6E3A37]">
                {selectionMode
                  ? 'Selection Mode active — tap customers to select or deselect.'
                  : customerView === 'archived'
                    ? 'Archived customer records & favourites are preserved. Tap Restore anytime.'
                    : 'Tap a customer to view details & favourites. Press & hold any card to select multiple.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-full bg-[#EAD5B8] p-0.5 border border-[#C89B42]/60 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => handleSwitchCustomerView('active')}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                    customerView === 'active'
                      ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                      : 'text-[#831B2C] hover:bg-[#EFE0C6]'
                  }`}
                >
                  Active{activeCount > 0 ? ` (${activeCount})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchCustomerView('archived')}
                  className={`px-2.5 py-1 rounded-full inline-flex items-center gap-1 transition cursor-pointer ${
                    customerView === 'archived'
                      ? 'bg-[#831B2C] text-[#EBC97D] shadow-xs'
                      : 'text-[#6E3A37] hover:bg-[#EFE0C6]'
                  }`}
                >
                  <Archive className="w-3 h-3" />
                  Archived{archivedCount > 0 ? ` (${archivedCount})` : ''}
                </button>
              </div>
              <button
                type="button"
                onClick={() => void loadCustomers(true)}
                disabled={loading || refreshing}
                className="px-3 py-1.5 rounded-full bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] text-[#831B2C] border border-[#C89B42]/60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading || refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#942134] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, 10-digit mobile, or email..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm text-[#521621] focus:outline-none focus:border-[#942134]"
            />
          </div>

          {/* Gmail-Style Selection Mode Toolbar / Quick Bulk Entry */}
          {selectionMode ? (
            <div className="p-3 rounded-2xl bg-[#831B2C] text-[#F5E8D5] border-2 border-[#C89B42] shadow-md space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearBulkSelection}
                    aria-label="Exit selection mode"
                    className="w-8 h-8 rounded-full bg-[#942134] hover:bg-[#C89B42] hover:text-[#521621] flex items-center justify-center cursor-pointer transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <span className="font-bold text-sm">
                    {bulkList.length} Selected
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSelectPageCustomers}
                    disabled={customers.length === 0}
                    className="px-2.5 py-1 rounded-full bg-[#942134] hover:bg-[#731624] border border-[#C89B42]/50 font-bold cursor-pointer transition"
                  >
                    Select Page ({customers.length})
                  </button>
                  {customerView === 'active' && (
                    <button
                      type="button"
                      onClick={handleSelectAllEligible}
                      disabled={selectingAllEligible}
                      className="px-2.5 py-1 rounded-full bg-[#C89B42] text-[#521621] font-bold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-60"
                    >
                      {selectingAllEligible && <Loader2 className="w-3 h-3 animate-spin" />}
                      Select All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearBulkSelection}
                    className="px-2.5 py-1 rounded-full bg-[#F5E8D5]/15 hover:bg-[#F5E8D5]/25 font-bold cursor-pointer transition"
                  >
                    Deselect All
                  </button>
                  {customerView === 'active' ? (
                    <button
                      type="button"
                      onClick={() => setArchiveConfirmOpen(true)}
                      disabled={bulkList.length === 0 || archivingBusy}
                      className="px-2.5 py-1 rounded-full bg-red-700 hover:bg-red-800 text-white border border-red-400/50 font-bold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void handleArchiveOrRestore(
                          'restore',
                          bulkList.map((c) => c.id)
                        )
                      }
                      disabled={bulkList.length === 0 || archivingBusy}
                      className="px-2.5 py-1 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-300/50 font-bold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                    >
                      {archivingBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <ArchiveRestore className="w-3 h-3" />
                      )}
                      Restore ({bulkList.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EBC97D]/25 text-[11px]">
                <span className="text-[#EBC97D]">
                  Eligible (+91 mobile): <strong>{audienceBreakdown.eligible.length}</strong>
                  {audienceBreakdown.skipped.length > 0 && (
                    <> • Will skip: {audienceBreakdown.skipped.length}</>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="lg:hidden px-3 py-1 rounded-full bg-gradient-to-r from-[#C89B42] to-[#EBC97D] text-[#521621] font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <span>Message ({audienceBreakdown.eligible.length})</span>
                  <ArrowDown className="w-3 h-3" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 text-[11px]">
              <span className="text-[#6E3A37] font-medium">
                Press &amp; hold any customer card to multi-select, or:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectPageCustomers}
                  disabled={customers.length === 0}
                  className="px-2.5 py-1 rounded-full bg-[#F5E8D5] hover:bg-[#942134] hover:text-[#F5E8D5] text-[#831B2C] font-bold border border-[#C89B42]/60 cursor-pointer transition disabled:opacity-40"
                >
                  Select Page
                </button>
                {customerView === 'active' && (
                  <button
                    type="button"
                    onClick={handleSelectAllEligible}
                    disabled={selectingAllEligible}
                    className="px-2.5 py-1 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] font-bold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                  >
                    {selectingAllEligible && <Loader2 className="w-3 h-3 animate-spin" />}
                    Select All
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Confirmation Prompt for Soft-Removing Selected Customer(s) */}
          {archiveConfirmOpen && selectionMode && customerView === 'active' && (
            <div className="p-3.5 rounded-2xl bg-[#EFE0C6] border-2 border-red-700/70 shadow-sm space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-bold text-[#831B2C]">
                    Remove {bulkList.length} selected customer{bulkList.length === 1 ? '' : 's'} from Registered Customers?
                  </div>
                  <div className="text-[11px] text-[#521621] font-medium">
                    {bulkList
                      .slice(0, 3)
                      .map((c) => c.name)
                      .join(', ')}
                    {bulkList.length > 3 ? ` + ${bulkList.length - 3} more` : ''}
                  </div>
                  <p className="text-[10px] text-[#6E3A37]">
                    Their favourites, registration date, and contact details are preserved safely and can be restored anytime from <strong>Archived</strong>.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={archivingBusy}
                  onClick={() => setArchiveConfirmOpen(false)}
                  className="px-3.5 py-1.5 rounded-full bg-[#F5E8D5] border border-[#C89B42] text-[#521621] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={archivingBusy}
                  onClick={() =>
                    void handleArchiveOrRestore(
                      'archive',
                      bulkList.map((c) => c.id)
                    )
                  }
                  className="px-4 py-1.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {archivingBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  Confirm Remove
                </button>
              </div>
            </div>
          )}

          {/* Selected Removable Pills */}
          {isBulkMode && (
            <div className="flex flex-wrap gap-1.5 p-1 max-h-20 overflow-y-auto overscroll-y-auto">
              {bulkList.map((c) => {
                const validMob = Boolean(c.phone && isValidIndianMobileInput(c.phone));
                return (
                  <span
                    key={c.id}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      validMob
                        ? 'bg-[#EAD5B8] text-[#521621] border-[#C89B42]'
                        : 'bg-amber-100 text-amber-900 border-amber-400'
                    }`}
                  >
                    <span className="truncate max-w-[120px]">{c.name}</span>
                    {!validMob && <span>(No Mobile)</span>}
                    <button
                      type="button"
                      onClick={() => toggleBulkCustomer(c)}
                      aria-label={`Remove ${c.name} from selection`}
                      className="hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Designated Scrollable Customer Cards Container (~3-4 cards visible, natural parent scroll handoff at top/bottom) */}
          {loading ? (
            <div className="space-y-2.5 max-h-[340px] sm:max-h-[380px] lg:max-h-[410px] overflow-y-auto overscroll-y-auto pr-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 rounded-2xl bg-[#EAD5B8]/70 animate-pulse border border-[#C89B42]/40"
                />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <div className="py-10 text-center text-xs sm:text-sm text-[#6E3A37] bg-[#EAD5B8]/60 rounded-2xl border border-[#C89B42]/40">
              {debouncedSearch
                ? `No ${customerView === 'archived' ? 'archived' : 'registered'} customers match your search.`
                : customerView === 'archived'
                  ? 'No archived customers. Long-press any customer card in Active view to soft-remove & archive.'
                  : 'No registered customers yet. Customers appear automatically as they sign in.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div
                ref={listScrollRef}
                onWheel={handleCustomerListWheel}
                data-testid="registered-customers-scroll-list"
                className="space-y-2.5 max-h-[340px] sm:max-h-[380px] lg:max-h-[410px] overflow-y-auto overscroll-y-auto pr-1.5 pb-0.5"
              >
                {customers.map((c) => (
                  <CustomerListCard
                    key={c.id}
                    customer={c}
                    isDetailActive={selectedCustomer?.id === c.id}
                    isChecked={Boolean(bulkSelection[c.id])}
                    isSelectionMode={selectionMode}
                    isArchivedView={customerView === 'archived'}
                    restoringSingle={archivingBusy}
                    onCardClick={handleCardClick}
                    onLongPressEnter={handleEnterLongPressSelection}
                    onQuickRestore={(cust) => void handleArchiveOrRestore('restore', [cust.id])}
                  />
                ))}
              </div>
              {customers.length > 3 && (
                <div className="text-[10px] text-[#6E3A37]/80 text-center font-medium pt-0.5">
                  Showing {customers.length} customer{customers.length === 1 ? '' : 's'} • Scroll inside list or continue scrolling page
                </div>
              )}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-[#C89B42]/40 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-full bg-[#EAD5B8] border border-[#C89B42]/60 text-[#831B2C] font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="font-semibold text-[#6E3A37]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-full bg-[#EAD5B8] border border-[#C89B42]/60 text-[#831B2C] font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Selected Customer Shortlist + Direct / Open App Reminder Dispatch */}
        <div
          ref={detailPanelRef}
          id="customer-detail-panel"
          className="lg:col-span-6 lg:sticky lg:top-24 bg-[#F5E8D5] rounded-3xl p-4 sm:p-5 border-2 border-[#C89B42]/70 shadow-md space-y-4 min-w-0 scroll-mt-24"
        >
          {selectedCustomer && !isBulkMode && (
            <div className="space-y-3 pb-3 border-b border-[#C89B42]/45">
              <div className="p-3.5 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-xl font-bold text-[#831B2C] truncate">
                    {selectedCustomer.name}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#6E3A37]">
                    {selectedCustomer.phone
                      ? `+91 ${normalizeIndianMobileInput(selectedCustomer.phone)}`
                      : 'No mobile number'}{' '}
                    {selectedCustomer.email ? `• ${selectedCustomer.email}` : ''}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    selectedCustomer.status === 'archived'
                      ? 'bg-amber-800 text-[#F5E8D5]'
                      : 'bg-emerald-800 text-[#F5E8D5]'
                  }`}
                >
                  {selectedCustomer.status === 'archived' ? (
                    <Archive className="w-3 h-3" />
                  ) : (
                    <UserCheck className="w-3 h-3" />
                  )}
                  {selectedCustomer.status}
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#831B2C]">
                  Customer&apos;s Favourite Jewellery ({selectedFavorites.length})
                </div>
                {loadingSelectedFavs ? (
                  <div className="h-14 rounded-xl bg-[#EAD5B8]/70 animate-pulse" />
                ) : selectedFavorites.length === 0 ? (
                  <div className="p-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/45 text-xs text-[#6E3A37]">
                    No active shortlisted jewellery items yet — reminder will send general shop invitation.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedFavorites.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/55"
                      >
                        <img
                          src={item.coverImageUrl}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover bg-[#EAD5B8] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#521621] truncate">{item.name}</div>
                          <div className="text-[10px] font-mono-num text-[#6E3A37] truncate">
                            {item.sku} • {formatWeight(item.netWeight)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectItem(item)}
                          className="px-2.5 py-1 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Inspect
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {targetCustomers.length === 0 ? (
            <div className="py-12 text-center text-xs sm:text-sm text-[#6E3A37]">
              Select one or multiple customers from the list to compose and send personalized reminders.
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Target Audience Summary */}
              <div className="p-3 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#831B2C]">
                  <span>
                    {isBulkMode
                      ? `Bulk Messaging (${targetCustomers.length} Selected)`
                      : `Individual Reminder: ${selectedCustomer?.name}`}
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-[#F5E8D5]">
                      Eligible: {audienceBreakdown.eligible.length}
                    </span>
                    {audienceBreakdown.skipped.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-400">
                        Will Skip: {audienceBreakdown.skipped.length}
                      </span>
                    )}
                  </div>
                </div>
                {isLocalShareOrigin && (
                  <div className="text-[10px] text-amber-900 bg-amber-100 border border-amber-300 rounded-lg px-2.5 py-1">
                    Note: Share links currently use <code>{shareOrigin}</code>. Set your production <strong>Live Website URL</strong> under Showroom &amp; Visits Settings so customers never receive localhost URLs.
                  </div>
                )}
              </div>

              {/* Delivery Mode Tabs: Direct Send vs Open App (Clearly Separated) */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60">
                <button
                  type="button"
                  onClick={() => selectDeliveryMethod('direct')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    deliveryMethod === 'direct'
                      ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                      : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  Direct Send (API)
                </button>
                <button
                  type="button"
                  onClick={handlePrepareOpenAppQueue}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    deliveryMethod === 'open_app'
                      ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                      : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open App (Manual)
                </button>
              </div>

              {/* Channel Selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setChannel('whatsapp');
                    setConfirmReady(false);
                  }}
                  className={`py-1.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    channel === 'whatsapp'
                      ? 'bg-[#831B2C] text-[#F5E8D5] border-[#831B2C]'
                      : 'bg-[#EFE0C6] text-[#521621] border-[#C89B42]/60'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChannel('sms');
                    setConfirmReady(false);
                  }}
                  className={`py-1.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    channel === 'sms'
                      ? 'bg-[#831B2C] text-[#F5E8D5] border-[#831B2C]'
                      : 'bg-[#EFE0C6] text-[#521621] border-[#C89B42]/60'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  SMS
                </button>
              </div>

              {/* Message Preview Box */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-[#831B2C]">
                    Personalized Message Preview ({previewTarget?.name})
                  </label>
                  {isBulkMode && bulkList.length > 1 && (
                    <select
                      value={previewTarget?.id || ''}
                      onChange={(e) => setPreviewCustomerId(e.target.value)}
                      className="text-[11px] px-2 py-1 rounded-lg bg-[#EFE0C6] border border-[#C89B42] text-[#521621]"
                    >
                      {bulkList.map((c) => (
                        <option key={c.id} value={c.id}>
                          Preview: {c.name} ({c.favoriteCount} fav)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <textarea
                  rows={6}
                  readOnly={isBulkMode}
                  value={isBulkMode ? computedPreviewMessage : activeSingleMessage}
                  onChange={(e) => {
                    if (!isBulkMode) {
                      setSingleOverrideText(e.target.value);
                      setConfirmReady(false);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs text-[#521621] focus:outline-none focus:border-[#942134] leading-relaxed"
                />
                {isBulkMode && (
                  <div className="text-[10px] text-[#6E3A37]">
                    In bulk mode, each recipient automatically receives their own name &amp; their own shortlisted product links (never another customer&apos;s links).
                  </div>
                )}
              </div>

              {audienceBreakdown.eligible.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    None of the selected customers have a valid 10-digit Indian mobile number. Select customers with valid mobile numbers to send WhatsApp or SMS messages.
                  </span>
                </div>
              ) : deliveryMethod === 'direct' ? (
                <div className="space-y-3">
                  {!providerReadyForChannel && (
                    <div className="p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-[11px] text-amber-950 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" />
                      <span>
                        <strong>Direct Send requires server credentials:</strong> Configure{' '}
                        {channel === 'whatsapp'
                          ? 'WHATSAPP_CLOUD_TOKEN + WHATSAPP_PHONE_NUMBER_ID (or Twilio)'
                          : 'TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER'}{' '}
                        in server environment variables. No credentials are exposed in frontend code. Use <strong>Open App (Manual)</strong> to send manually right now.
                      </span>
                    </div>
                  )}

                  {!confirmReady ? (
                    <button
                      type="button"
                      disabled={preparingBatch || sendingBatch}
                      onClick={handleOpenPreviewConfirm}
                      className="w-full py-2.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
                    >
                      {preparingBatch ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5 text-[#EBC97D]" />
                      )}
                      {preparingBatch
                        ? 'Fetching Customer Favourites...'
                        : `Prepare & Confirm Direct Send (${audienceBreakdown.eligible.length})`}
                    </button>
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#EAD5B8] border-2 border-[#942134] space-y-2.5">
                      <div className="text-xs font-bold text-[#831B2C]">
                        Confirm Direct {channel.toUpperCase()} API Send to{' '}
                        {audienceBreakdown.eligible.length} eligible customer(s)
                        {audienceBreakdown.skipped.length > 0
                          ? ` (${audienceBreakdown.skipped.length} without valid mobile will be skipped)`
                          : ''}
                        ?
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmDirectSend}
                          disabled={sendingBatch}
                          className="py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Send Now
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReady(false)}
                          className="py-2 rounded-full bg-[#F5E8D5] border border-[#C89B42] text-[#521621] text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="p-2.5 rounded-xl bg-[#EAD5B8] border border-[#C89B42]/60 text-[11px] text-[#6E3A37]">
                    <strong>Manual App Mode:</strong> Opens one recipient at a time inside{' '}
                    {channel === 'whatsapp' ? 'WhatsApp' : 'your SMS app'} with their pre-filled message &amp; links. You review and tap Send inside the app.
                  </div>
                  {!isBulkMode && activeSingleMessage && (
                    <button
                      type="button"
                      onClick={() => {
                        const row = batchRows[0];
                        if (row) {
                          handleOpenManualAppForRow(0, channel);
                        } else {
                          const p10 = audienceBreakdown.eligible[0].phone10;
                          const url =
                            channel === 'whatsapp'
                              ? `https://wa.me/91${p10}?text=${encodeURIComponent(activeSingleMessage)}`
                              : `sms:+91${p10}?body=${encodeURIComponent(activeSingleMessage)}`;
                          window.open(url, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className="w-full py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Open {channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} App for {selectedCustomer?.name} ↗
                    </button>
                  )}
                </div>
              )}

              {/* Live Per-Recipient Batch Progress & Results */}
              {batchRows.length > 0 && (
                <div className="pt-3 border-t border-[#C89B42]/45 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#831B2C]">
                    <span>
                      {deliveryMethod === 'direct' ? 'Delivery Status' : 'Manual App Send Queue'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {batchSummary.deliveredOrRead > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-[#F5E8D5]">
                          Delivered: {batchSummary.deliveredOrRead}
                        </span>
                      )}
                      {batchSummary.acceptedOrSent > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-[#F5E8D5]">
                          Accepted/Sent: {batchSummary.acceptedOrSent}
                        </span>
                      )}
                      {batchSummary.handled > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-[#F5E8D5]">
                          Handled: {batchSummary.handled}
                        </span>
                      )}
                      {batchSummary.failed > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-700 text-white">
                          Failed: {batchSummary.failed}
                        </span>
                      )}
                      {batchSummary.skipped > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          Skipped: {batchSummary.skipped}
                        </span>
                      )}
                      {batchSummary.pending > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#EAD5B8] text-[#521621]">
                          Pending: {batchSummary.pending}
                        </span>
                      )}
                    </div>
                  </div>

                  {sendingBatch && (
                    <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#EAD5B8] text-xs font-semibold text-[#831B2C]">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Sending safely in background...
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          batchAbortRef.current = true;
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-900 text-[10px] font-bold cursor-pointer"
                      >
                        Stop Batch
                      </button>
                    </div>
                  )}

                  {batchSummary.failed > 0 && !sendingBatch && deliveryMethod === 'direct' && (
                    <button
                      type="button"
                      onClick={handleRetryFailedOnly}
                      className="w-full py-2 rounded-full bg-[#831B2C] hover:bg-[#731624] text-[#EBC97D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry Failed Only ({batchSummary.failed})
                    </button>
                  )}

                  <div className="space-y-2">
                    {batchRows.map((row, idx) => (
                      <div
                        key={row.customer.id}
                        className="p-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/55 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-[#521621] truncate block">
                              {row.customer.name}
                            </span>
                            <span className="text-[10px] font-mono-num text-[#6E3A37]">
                              {row.phone10 ? `+91 ${row.phone10}` : 'No mobile'} •{' '}
                              {row.favoriteItems.length} item(s)
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {deliveryMethod === 'open_app' && row.status === 'pending' && row.phone10 ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenManualAppForRow(idx, channel)}
                                  className="px-2.5 py-1 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F5E8D5] text-[10px] font-bold cursor-pointer"
                                >
                                  Open {channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} ↗
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSkipManualRow(idx)}
                                  className="px-2 py-1 rounded-full bg-[#EAD5B8] text-[#6E3A37] text-[10px] font-bold cursor-pointer"
                                >
                                  Skip
                                </button>
                              </>
                            ) : (
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                  row.status === 'delivered' ||
                                  row.status === 'read' ||
                                  row.status === 'handled'
                                    ? 'bg-emerald-800 text-[#F5E8D5]'
                                    : row.status === 'accepted' || row.status === 'sent'
                                      ? 'bg-emerald-700 text-[#F5E8D5]'
                                      : row.status === 'failed'
                                        ? 'bg-red-700 text-white'
                                        : row.status === 'skipped'
                                          ? 'bg-amber-100 text-amber-900'
                                          : row.status === 'sending'
                                            ? 'bg-[#942134] text-[#F5E8D5]'
                                            : 'bg-[#EAD5B8] text-[#6E3A37]'
                                }`}
                              >
                                {row.status === 'sending' && (
                                  <Clock className="w-2.5 h-2.5 inline mr-1 animate-spin" />
                                )}
                                {row.status}
                              </span>
                            )}
                            {row.provider === 'twilio' && row.messageId && (
                              <button
                                type="button"
                                onClick={() => handleRefreshDeliveryStatus(idx)}
                                title="Check provider status"
                                className="p-1 rounded-full bg-[#EAD5B8] text-[#831B2C] cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {row.messageId && (
                          <div className="text-[10px] font-mono-num text-emerald-900">
                            {row.provider} ID: {row.messageId}
                          </div>
                        )}
                        {row.error && (
                          <div className="text-[10px] text-red-800 break-words">{row.error}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
