import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  Heart,
  MapPin,
  MessageCircle,
  Printer,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { api } from '../services/api';
import type { CustomerUser, JewelryItem, StoreSettings } from '../types/jewelry';
import { formatWeight, getHallmarkShortLabel, hasMetalPurity, resolveShareOrigin } from '../utils/pricing';

interface FavoritesDrawerProps {
  open: boolean;
  onClose: () => void;
  favorites: JewelryItem[];
  settings: StoreSettings;
  customerUser: CustomerUser | null;
  onOpenAuth: () => void;
  onRemoveFavorite: (id: number) => void;
  onOpenItem: (item: JewelryItem) => void;
}

export function FavoritesDrawer({
  open,
  onClose,
  favorites,
  settings,
  customerUser,
  onOpenAuth,
  onRemoveFavorite,
  onOpenItem,
}: FavoritesDrawerProps) {
  const [customerName, setCustomerName] = useState(customerUser?.name || '');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const totalNetWeight = favorites.reduce((sum, x) => sum + (Number(x.netWeight) || 0), 0);

  const origin = resolveShareOrigin(settings.websiteUrl);

  const leadPreviewUrl = favorites.length > 0 ? `${origin}/share/${favorites[0].id}` : origin;

  const whatsappSummary = encodeURIComponent(
    `${leadPreviewUrl}\n\n` +
      `Namaste ${settings.shopName}! I would like to visit your Tadipatri Main Bazar showroom to inspect these shortlisted items:\n\n` +
      favorites
        .map((item, idx) => {
          const itemUrl = `${origin}/share/${item.id}`;
          const purityPart = hasMetalPurity(item.metalPurity)
            ? `${getHallmarkShortLabel(item.metalPurity)} | `
            : '';
          return (
            `${idx + 1}. ${item.name} (${item.sku})\n` +
            `   ${purityPart}Net Wt: ${formatWeight(item.netWeight)} | Gross Wt: ${formatWeight(
              item.grossWeight
            )} | Stone Wt: ${formatWeight(item.stoneWeight)}\n` +
            `   ${itemUrl}`
          );
        })
        .join('\n\n')
  );

  const handleBookVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim()) return;
    setSubmitting(true);
    try {
      await api.submitInquiry({
        customerName: customerName.trim(),
        phone: phone.trim(),
        preferredDate,
        itemSkus: favorites.map((f) => f.sku),
        notes: `Showroom shortlist (${favorites.length} items)`,
      });
      setSubmitted(true);
      setCustomerName('');
      setPhone('');
      setPreferredDate('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#5C1623]/70 backdrop-blur-xs">
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="w-full max-w-md bg-[#F5E8D5] h-full shadow-2xl border-l-2 border-[#C89B42] flex flex-col text-[#521621]"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 bg-[#942134] text-[#F2E2C9] border-b border-[#E7C882]/55 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Heart className="w-5 h-5 text-[#EBC97D] fill-[#EBC97D]/30" />
                <div>
                  <h2 className="font-display text-xl font-bold leading-none">
                    {customerUser ? `${customerUser.name.split(' ')[0]}'s Favourites` : 'Your Showroom Shortlist'}
                  </h2>
                  <p className="text-[11px] text-[#EAD5B8]/90 mt-0.5">
                    Save favourites &amp; visit Tadipatri Main Bazar
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shortlist"
                className="w-8 h-8 rounded-full bg-[#8B1E2E] hover:bg-[#E7C882] hover:text-[#5E1623] flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User Sync Banner */}
            <div className="px-4 py-2.5 bg-[#EAD5B8] border-b border-[#C89B42]/40 text-xs flex items-center justify-between gap-2">
              {customerUser ? (
                <div className="flex items-center gap-2 text-[#831B2C] font-medium truncate">
                  <UserCheck className="w-4 h-4 text-emerald-800 shrink-0" />
                  <span className="truncate">
                    Synced to {customerUser.phone ? `+91 ${customerUser.phone}` : customerUser.email}
                  </span>
                </div>
              ) : (
                <>
                  <span className="text-[#831B2C]">Sign in with Mobile or Email to save your list</span>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3 py-1 rounded-full bg-[#942134] text-[#F5E8D5] text-[11px] font-bold shrink-0"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>

            {/* Offline Notice */}
            <div className="px-4 py-2 bg-[#DFC39D]/55 border-b border-[#C89B42]/35 text-[11px] text-[#831B2C] flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#942134]" />
              <span>
                <strong>Offline Showroom:</strong> Show this saved list at{' '}
                <strong>{settings.addressLine2}</strong> to inspect &amp; purchase in person.
              </span>
            </div>

            {/* Items List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {favorites.length === 0 ? (
                <div className="text-center py-14 px-4">
                  <Heart className="w-10 h-10 text-[#942134]/40 mx-auto mb-3" />
                  <h3 className="font-display text-xl font-bold text-[#831B2C]">
                    No favourites saved yet
                  </h3>
                  <p className="text-xs text-[#6E3A37] mt-1">
                    Tap the heart icon on any ornament to save it to your personal shortlist.
                  </p>
                </div>
              ) : (
                favorites.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#EFE0C6] rounded-2xl p-3 border border-[#C89B42]/50 flex gap-3 items-center shadow-xs"
                  >
                    <img
                      src={item.coverImageUrl || '/images/kasu-haram.svg'}
                      alt={item.name}
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fb) {
                          e.currentTarget.dataset.fb = '1';
                          e.currentTarget.src = '/images/kasu-haram.svg';
                        }
                      }}
                      onClick={() => {
                        onClose();
                        onOpenItem(item);
                      }}
                      className="w-16 h-16 rounded-xl object-cover bg-[#EAD5B8] shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-mono-num text-[#942134] font-semibold uppercase">
                        {item.sku}
                        {hasMetalPurity(item.metalPurity)
                          ? ` • ${getHallmarkShortLabel(item.metalPurity)}`
                          : ''}
                      </div>
                      <h4
                        onClick={() => {
                          onClose();
                          onOpenItem(item);
                        }}
                        className="font-display font-bold text-base text-[#521621] truncate cursor-pointer hover:text-[#942134]"
                      >
                        {item.name}
                      </h4>
                      <div className="flex items-center justify-between text-xs mt-1">
                        <span className="font-mono-num font-bold text-[#521621]">
                          Net: {formatWeight(item.netWeight)}
                        </span>
                        <span className="text-[11px] font-semibold text-[#7A1828]">
                          {item.category}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFavorite(item.id)}
                      aria-label="Remove item"
                      className="p-2 text-[#942134] hover:text-red-700 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}

              {/* Quick Showroom Visit Booking */}
              {favorites.length > 0 && (
                <div className="bg-[#EAD5B8] rounded-2xl p-4 border border-[#C89B42]/60 space-y-3 mt-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#942134]">
                    <Calendar className="w-4 h-4" />
                    Reserve Items for Showroom Visit
                  </div>
                  {submitted ? (
                    <div className="p-3 rounded-xl bg-emerald-800 text-[#F5E8D5] text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Visit request received! Our Tadipatri showroom team will keep these pieces ready for you.
                    </div>
                  ) : (
                    <form onSubmit={handleBookVisit} className="space-y-2">
                      <input
                        type="text"
                        required
                        placeholder="Your Name"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/50 text-xs focus:outline-none focus:border-[#942134]"
                      />
                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                        <input
                          type="tel"
                          required
                          placeholder="Mobile Number"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/50 text-xs focus:outline-none focus:border-[#942134]"
                        />
                        <input
                          type="date"
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/50 text-xs focus:outline-none focus:border-[#942134]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 rounded-full bg-[#C89B42] text-[#521621] font-bold text-xs hover:brightness-105 transition cursor-pointer disabled:opacity-60"
                      >
                        {submitting ? 'Sending Request...' : 'Notify Showroom Before Visit'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* Footer Summary */}
            {favorites.length > 0 && (
              <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#EAD5B8] border-t border-[#C89B42] space-y-3">
                <div className="flex flex-wrap justify-between gap-2 text-xs sm:text-sm font-bold text-[#831B2C]">
                  <span>Total Shortlisted Net Weight ({favorites.length} items)</span>
                  <span className="font-mono-num shrink-0">{formatWeight(totalNetWeight)}</span>
                </div>
                <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2">
                  <a
                    href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}?text=${whatsappSummary}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-full bg-[#0F3D2E] text-[#F5E8D5] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#0B2E23] transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp List
                  </a>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="py-2.5 px-3 rounded-full bg-[#942134] text-[#F5E8D5] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#831B2C] transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print Visit Pass
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
