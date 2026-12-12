import { Check, Copy, Mail, MessageCircle, MessageSquare, Send, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { JewelryItem, StoreSettings } from '../types/jewelry';
import { getShareChannelUrls } from '../utils/share';

interface ProductCardShareBarProps {
  item: JewelryItem;
  settings?: Partial<StoreSettings>;
}

/**
 * Two-button quick share bar docked cleanly at the bottom edge of a product cover image frame:
 * 1) Share with Friends (native share on touch mobile or multi-app quick picker)
 * 2) Share with Owner (direct prefilled WhatsApp message to Raza Jewellers' configured number)
 */
export function ProductCardShareBar({ item, settings }: ProductCardShareBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const {
    shareLink,
    friendMessage,
    shortSummary,
    whatsappOwnerUrl,
    whatsappFriendUrl,
    telegramShareUrl,
    emailShareUrl,
    smsShareUrl,
  } = getShareChannelUrls(item, settings);

  const hasNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(shareLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  const triggerNativeShare = async () => {
    if (!hasNativeShare) return false;
    try {
      await navigator.share({
        title: `${item.name} — ${settings?.shopName || 'Raza Jewellers'}`,
        text: `${friendMessage}\n`,
        url: shareLink,
      });
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return true;
      }
      return false;
    }
  };

  const handleShareFriendsClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    if (isCoarsePointer && hasNativeShare) {
      const handled = await triggerNativeShare();
      if (handled) return;
    }
    setMenuOpen((prev) => !prev);
  };

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="relative z-20 px-1.5 py-1.5 sm:px-2.5 sm:py-2 bg-gradient-to-r from-[#E6C5BA] via-[#EAD5B8] to-[#E6C5BA] border-t border-[#C89B42]/50"
    >
      {/* Floating Quick-Share Popover for Friends & Family */}
      {menuOpen && (
        <div
          role="dialog"
          aria-label={`Share ${item.name} with friends`}
          className="absolute bottom-full left-1 right-1 sm:left-2 sm:right-2 mb-1.5 z-30 rounded-2xl bg-[#F5E8D5] border-2 border-[#C89B42] shadow-2xl p-2 sm:p-2.5 text-[#521621]"
        >
          <div className="flex items-center justify-between gap-1 pb-1.5 mb-1.5 border-b border-[#C89B42]/35">
            <span className="text-[10px] sm:text-[11px] font-bold text-[#831B2C] truncate">
              Share with Friends
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close share options"
              className="w-5 h-5 rounded-full bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
            <a
              href={whatsappFriendUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              className="py-1.5 px-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
            >
              <MessageCircle className="w-3 h-3 shrink-0" />
              <span className="truncate">WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className="py-1.5 px-2 rounded-xl bg-[#942134] hover:bg-[#7A1828] text-[#F5E8D5] text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#EBC97D] shrink-0" />
                  <span className="truncate">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#EBC97D] shrink-0" />
                  <span className="truncate">Copy Link</span>
                </>
              )}
            </button>

            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              className="py-1.5 px-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
            >
              <Send className="w-3 h-3 shrink-0" />
              <span className="truncate">Telegram</span>
            </a>

            <a
              href={emailShareUrl}
              onClick={() => setMenuOpen(false)}
              className="py-1.5 px-2 rounded-xl bg-[#EAD5B8] hover:bg-[#DFC39D] border border-[#C89B42]/60 text-[#521621] text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
            >
              <Mail className="w-3 h-3 text-[#942134] shrink-0" />
              <span className="truncate">Email</span>
            </a>

            <a
              href={smsShareUrl}
              onClick={() => setMenuOpen(false)}
              className="py-1.5 px-2 rounded-xl bg-[#EAD5B8] hover:bg-[#DFC39D] border border-[#C89B42]/60 text-[#521621] text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
            >
              <MessageSquare className="w-3 h-3 text-[#942134] shrink-0" />
              <span className="truncate">SMS</span>
            </a>

            {hasNativeShare ? (
              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  await triggerNativeShare();
                }}
                className="py-1.5 px-2 rounded-xl bg-[#E7C882] hover:brightness-95 text-[#521621] text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer"
              >
                <Share2 className="w-3 h-3 shrink-0" />
                <span className="truncate">More Apps</span>
              </button>
            ) : (
              <a
                href={shareLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="py-1.5 px-2 rounded-xl bg-[#E7C882]/70 hover:bg-[#E7C882] text-[#521621] text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
                title={shortSummary}
              >
                <Share2 className="w-3 h-3 shrink-0" />
                <span className="truncate">Open Link</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Side-by-Side Share Action Pills */}
      <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={handleShareFriendsClick}
          title="Share with Friends & Family"
          aria-label={`Share ${item.name} with Friends`}
          aria-expanded={menuOpen}
          className="min-h-[30px] sm:min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-full bg-[#F5E8D5] hover:bg-[#942134] text-[#831B2C] hover:text-[#F5E8D5] border border-[#C89B42]/75 text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 shadow-xs transition cursor-pointer min-w-0"
        >
          <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-current" />
          <span className="truncate min-[460px]:hidden">Friends</span>
          <span className="truncate hidden min-[460px]:inline">Share Friends</span>
        </button>

        <a
          href={whatsappOwnerUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(false);
          }}
          title="Share this exact design with Raza Jewellers on WhatsApp"
          aria-label={`Share ${item.name} with Owner on WhatsApp`}
          className="min-h-[30px] sm:min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-full bg-[#8E1F32] hover:bg-[#731624] text-[#F5E8D5] border border-[#E7C882]/65 text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 shadow-xs transition min-w-0"
        >
          <MessageCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-[#EBC97D]" />
          <span className="truncate min-[460px]:hidden">Owner</span>
          <span className="truncate hidden min-[460px]:inline">Share Owner</span>
        </a>
      </div>
    </div>
  );
}
