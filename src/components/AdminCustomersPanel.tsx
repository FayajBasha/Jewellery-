import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type {
  JewelryItem,
  RegisteredCustomer,
  ReminderCapabilities,
  ReminderSendResult,
  StoreSettings,
} from '../types/jewelry';
import { formatWeight, isValidIndianMobileInput, normalizeIndianMobileInput } from '../utils/pricing';

interface AdminCustomersPanelProps {
  items: JewelryItem[];
  settings: StoreSettings;
  onSettingsUpdated?: (settings: StoreSettings) => void;
  onInspectItem: (item: JewelryItem) => void;
  onToast: (message: string) => void;
}

export function AdminCustomersPanel({
  items,
  settings,
  onSettingsUpdated,
  onInspectItem,
  onToast,
}: AdminCustomersPanelProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [customers, setCustomers] = useState<RegisteredCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCustomer, setSelectedCustomer] = useState<RegisteredCustomer | null>(null);
  const [capabilities, setCapabilities] = useState<ReminderCapabilities | null>(null);

  // Editable Reminder Message Template (persisted in settings.reminderTemplate)
  const [templateInput, setTemplateInput] = useState(
    settings.reminderTemplate || 'Come and Visit Our Shop!'
  );
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Selected customer send workflow
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [messageDraft, setMessageDraft] = useState(
    settings.reminderTemplate || 'Come and Visit Our Shop!'
  );
  const [confirmReady, setConfirmReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<ReminderSendResult | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (settings.reminderTemplate) {
      setTemplateInput(settings.reminderTemplate);
    }
  }, [settings.reminderTemplate]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dir, caps] = await Promise.all([
        api.getCustomers({ q: debouncedSearch, page, pageSize: 12 }),
        api.getReminderCapabilities().catch(() => null),
      ]);
      setCustomers(dir.customers);
      setTotal(dir.total);
      setTotalPages(dir.totalPages);
      if (caps) setCapabilities(caps);
      setSelectedCustomer((prev) => {
        if (!prev) return dir.customers[0] || null;
        return dir.customers.find((c) => c.id === prev.id) || dir.customers[0] || null;
      });
    } catch (err: any) {
      setError(err?.message || 'Could not load customer directory.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const handleSelectCustomer = (customer: RegisteredCustomer) => {
    setSelectedCustomer(customer);
    setSendResult(null);
    setConfirmReady(false);
    setMessageDraft(templateInput || 'Come and Visit Our Shop!');
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = templateInput.trim();
    if (!clean) {
      onToast('Reminder message cannot be empty.');
      return;
    }
    setSavingTemplate(true);
    try {
      const updated = await api.updateSettings({
        ...settings,
        reminderTemplate: clean,
      });
      onSettingsUpdated?.(updated);
      setMessageDraft(clean);
      onToast('Reminder template saved!');
    } catch (err: any) {
      onToast(`Failed to save template: ${err?.message || 'Error'}`);
    } finally {
      setSavingTemplate(false);
    }
  };

  const selectedPhone10 = selectedCustomer?.phone
    ? normalizeIndianMobileInput(selectedCustomer.phone)
    : '';
  const hasValidMobile = Boolean(selectedPhone10 && isValidIndianMobileInput(selectedPhone10));

  const handleConfirmAndSend = async () => {
    if (!selectedCustomer || !hasValidMobile || !messageDraft.trim()) return;
    setSending(true);
    setSendResult(null);
    try {
      const res = await api.sendCustomerReminder({
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        toPhone: selectedPhone10,
        message: messageDraft.trim(),
        channel,
      });
      setSendResult(res);
      setConfirmReady(false);
      if (res.ok && res.status === 'sent') {
        onToast(`Reminder sent to ${selectedCustomer.name}!`);
      } else {
        onToast(res.error || 'Server reminder delivery failed.');
      }
    } catch (err: any) {
      const failed: ReminderSendResult = {
        ok: false,
        status: 'failed',
        channel,
        error: err?.message || 'Failed to send reminder.',
      };
      setSendResult(failed);
      onToast(failed.error!);
    } finally {
      setSending(false);
    }
  };

  const selectedFavorites = (selectedCustomer?.favoriteIds || [])
    .map((id) => items.find((it) => it.id === id))
    .filter((it): it is JewelryItem => Boolean(it));

  const providerReadyForChannel =
    channel === 'whatsapp'
      ? Boolean(capabilities?.whatsappCloudConfigured || capabilities?.twilioConfigured)
      : Boolean(capabilities?.twilioConfigured);

  return (
    <div className="space-y-6">
      {/* Editable Reminder Template Bar */}
      <div className="bg-[#F5E8D5] rounded-3xl p-4 sm:p-6 border-2 border-[#C89B42]/70 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#942134]" />
              Editable Customer Reminder Message
            </h2>
            <p className="text-xs text-[#6E3A37] mt-0.5">
              Customize your default showroom invitation template. Saved persistently for customer reminders.
            </p>
          </div>
          <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[#EAD5B8] border border-[#C89B42]/60 text-[#831B2C]">
            Default: Come and Visit Our Shop!
          </span>
        </div>

        <form onSubmit={handleSaveTemplate} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={templateInput}
            onChange={(e) => setTemplateInput(e.target.value)}
            placeholder="Come and Visit Our Shop!"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm text-[#521621] focus:outline-none focus:border-[#942134]"
          />
          <button
            type="submit"
            disabled={savingTemplate}
            className="px-5 py-2.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60 shrink-0"
          >
            {savingTemplate ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5 text-[#EBC97D]" />
            )}
            Save Template
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Searchable Paginated Customer List */}
        <div className="lg:col-span-7 bg-[#F5E8D5] rounded-3xl p-4 sm:p-6 border-2 border-[#C89B42]/70 shadow-md space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#831B2C] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#942134]" />
                Registered Customers ({total})
              </h3>
              <p className="text-[11px] text-[#6E3A37]">
                Search by name, mobile number, or email address. Protected by Admin authentication.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadCustomers()}
              disabled={loading}
              className="px-3 py-1.5 rounded-full bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] text-[#831B2C] border border-[#C89B42]/60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#942134] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name, 10-digit mobile, or email..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-sm text-[#521621] focus:outline-none focus:border-[#942134]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-medium">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#831B2C] font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading customers...
            </div>
          ) : customers.length === 0 ? (
            <div className="py-10 text-center text-xs sm:text-sm text-[#6E3A37] bg-[#EAD5B8]/60 rounded-2xl border border-[#C89B42]/40">
              {debouncedSearch
                ? 'No registered customers match your search.'
                : 'No registered customers recorded yet. Customers appear here automatically as they sign in with Mobile or Email.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {customers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCustomer(c)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-[#942134] text-[#F5E8D5] border-[#C89B42] shadow-md'
                        : 'bg-[#EAD5B8] text-[#521621] border-[#C89B42]/60 hover:border-[#942134]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm truncate">{c.name}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            isSelected
                              ? 'bg-[#C89B42] text-[#521621]'
                              : 'bg-[#F5E8D5] text-[#831B2C] border border-[#C89B42]/50'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] opacity-90">
                        {c.phone && (
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Phone className="w-3 h-3 shrink-0" />
                            +91 {c.phone}
                          </span>
                        )}
                        {c.email && (
                          <span className="inline-flex items-center gap-1 truncate max-w-full">
                            <Mail className="w-3 h-3 shrink-0" />
                            <span className="truncate">{c.email}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] opacity-75">
                        Registered: {new Date(c.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          isSelected
                            ? 'bg-[#831B2C] text-[#EBC97D] border border-[#C89B42]/50'
                            : 'bg-[#F5E8D5] text-[#942134] border border-[#C89B42]/50'
                        }`}
                      >
                        <Heart className="w-3 h-3 fill-current" />
                        {c.favoriteCount} Favourites
                      </span>
                    </div>
                  </button>
                );
              })}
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

        {/* Right: Selected Customer Favourites & Reminder Dispatch */}
        <div className="lg:col-span-5 bg-[#F5E8D5] rounded-3xl p-4 sm:p-6 border-2 border-[#C89B42]/70 shadow-md space-y-5 min-w-0">
          {!selectedCustomer ? (
            <div className="py-16 text-center text-xs sm:text-sm text-[#6E3A37]">
              Select a customer on the left to inspect their shortlisted favourites and send a visit reminder.
            </div>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-[#EAD5B8] border border-[#C89B42]/60 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-xl font-bold text-[#831B2C] truncate">
                    {selectedCustomer.name}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-800 text-[#F5E8D5] shrink-0">
                    <UserCheck className="w-3 h-3" />
                    {selectedCustomer.status}
                  </span>
                </div>
                {selectedCustomer.phone && (
                  <div className="text-xs font-mono-num font-bold text-[#942134]">
                    Mobile: +91 {selectedPhone10}
                  </div>
                )}
                {selectedCustomer.email && (
                  <div className="text-xs text-[#521621] break-all">
                    Email: {selectedCustomer.email}
                  </div>
                )}
                <div className="text-[10px] text-[#6E3A37]">
                  Joined {new Date(selectedCustomer.createdAt).toLocaleString('en-IN')}
                </div>
              </div>

              {/* Customer's Favourites */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#831B2C] flex items-center justify-between">
                  <span>Favourite Jewellery ({selectedFavorites.length})</span>
                </div>
                {selectedFavorites.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/45 text-xs text-[#6E3A37]">
                    This customer has not added any items to favourites yet.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedFavorites.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/55"
                      >
                        <img
                          src={item.coverImageUrl}
                          alt={item.name}
                          onError={(e) => {
                            e.currentTarget.src = '/images/kasu-haram.svg';
                          }}
                          className="w-11 h-11 rounded-lg object-cover bg-[#EAD5B8] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#521621] truncate">
                            {item.name}
                          </div>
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

              {/* Send Reminder Section */}
              <div className="pt-4 border-t border-[#C89B42]/45 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#831B2C]">
                  Send Showroom Visit Reminder
                </div>

                {!hasValidMobile ? (
                  <div className="p-3 rounded-xl bg-[#EAD5B8] border border-[#C89B42] text-xs text-[#831B2C] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#942134] shrink-0 mt-0.5" />
                    <span>
                      This customer registered with email only and has no valid 10-digit Indian mobile number for WhatsApp or SMS reminders.
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EAD5B8] border border-[#C89B42]/50">
                      <button
                        type="button"
                        onClick={() => {
                          setChannel('whatsapp');
                          setSendResult(null);
                          setConfirmReady(false);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          channel === 'whatsapp'
                            ? 'bg-[#942134] text-[#F5E8D5]'
                            : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChannel('sms');
                          setSendResult(null);
                          setConfirmReady(false);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          channel === 'sms'
                            ? 'bg-[#942134] text-[#F5E8D5]'
                            : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        SMS
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#831B2C] mb-1">
                        Message Preview (To: +91 {selectedPhone10})
                      </label>
                      <textarea
                        rows={3}
                        value={messageDraft}
                        onChange={(e) => {
                          setMessageDraft(e.target.value);
                          setConfirmReady(false);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/70 text-xs sm:text-sm text-[#521621] focus:outline-none focus:border-[#942134]"
                      />
                    </div>

                    {!providerReadyForChannel && (
                      <div className="p-2.5 rounded-xl bg-[#EAD5B8] border border-[#C89B42] text-[11px] text-[#6E3A37]">
                        Server {channel === 'whatsapp' ? 'WhatsApp Cloud / Twilio' : 'Twilio SMS'} credentials are not configured yet. Automated send will report unconfigured honestly, or use the direct app button below.
                      </div>
                    )}

                    {!confirmReady ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReady(true)}
                        disabled={!messageDraft.trim() || sending}
                        className="w-full py-2.5 rounded-full bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5 text-[#EBC97D]" />
                        Review &amp; Confirm Server Send
                      </button>
                    ) : (
                      <div className="p-3 rounded-2xl bg-[#EAD5B8] border-2 border-[#942134] space-y-2.5">
                        <div className="text-xs font-bold text-[#831B2C]">
                          Confirm sending via {channel.toUpperCase()} API to +91 {selectedPhone10}?
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={handleConfirmAndSend}
                            disabled={sending}
                            className="py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            {sending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            {sending ? 'Sending...' : 'Confirm & Send'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReady(false)}
                            disabled={sending}
                            className="py-2 rounded-full bg-[#F5E8D5] border border-[#C89B42] text-[#521621] text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    <a
                      href={
                        channel === 'whatsapp'
                          ? `https://wa.me/91${selectedPhone10}?text=${encodeURIComponent(messageDraft.trim())}`
                          : `sms:+91${selectedPhone10}?body=${encodeURIComponent(messageDraft.trim())}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-[#F5E8D5] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Open {channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} App (Manual Send) ↗
                    </a>

                    {sendResult && (
                      <div
                        className={`p-3 rounded-xl border text-xs ${
                          sendResult.ok && sendResult.status === 'sent'
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                            : 'bg-red-100 border-red-300 text-red-900'
                        }`}
                      >
                        <div className="font-bold">
                          {sendResult.ok && sendResult.status === 'sent'
                            ? `Sent via ${sendResult.provider} (${sendResult.messageId || 'Confirmed'})`
                            : `Not Sent (${sendResult.status})`}
                        </div>
                        {sendResult.error && <div className="mt-1">{sendResult.error}</div>}
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
