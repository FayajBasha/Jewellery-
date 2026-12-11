import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, LogOut, Mail, Phone, Shield, Sparkles, UserCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { CustomerUser } from '../types/jewelry';
import {
  isValidEmailInput,
  isValidIndianMobileInput,
  normalizeIndianMobileInput,
} from '../utils/pricing';

interface CustomerAuthModalProps {
  open: boolean;
  onClose: () => void;
  user: CustomerUser | null;
  onSignedIn: (user: CustomerUser) => void;
  onSignOut: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: any) => void;
          renderButton: (el: HTMLElement, cfg: any) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export function CustomerAuthModal({
  open,
  onClose,
  user,
  onSignedIn,
  onSignOut,
}: CustomerAuthModalProps) {
  const [name, setName] = useState('');
  const [contactMode, setContactMode] = useState<'mobile' | 'email'>('mobile');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const googleClientId = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
    ?.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!open || user || !googleClientId) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        auto_select: true,
        callback: async (response: { credential?: string }) => {
          if (!response?.credential) return;
          setLoading(true);
          setError('');
          try {
            const signedUser = await api.signInGoogle(response.credential);
            onSignedIn(signedUser);
            onClose();
          } catch (err: any) {
            setError(err?.message || 'Google sign-in failed');
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      const btnWidth = Math.min(320, Math.max(200, googleBtnRef.current.parentElement?.clientWidth || 280));
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        width: btnWidth,
      });
      window.google.accounts.id.prompt();
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [open, user, googleClientId, onSignedIn, onClose]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = normalizeIndianMobileInput(phone);

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!cleanEmail && !cleanPhone) {
      setError('Please enter your 10-digit Indian mobile number or email address.');
      return;
    }
    if (cleanPhone && !isValidIndianMobileInput(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).');
      return;
    }
    if (cleanEmail && !isValidEmailInput(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const signedUser = await api.signInProfile({
        name: cleanName,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        ...(cleanPhone ? { phone: cleanPhone } : {}),
      });
      onSignedIn(signedUser);
      setName('');
      setPhone('');
      setEmail('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#5C1623]/75 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-gradient-to-b from-[#F5E8D5] to-[#EAD5B8] border-2 border-[#C89B42] shadow-2xl text-[#521621]"
          >
            <div className="px-5 py-4 bg-[#831B2C] text-[#F5E8D5] flex items-center justify-between border-b border-[#C89B42]/40">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EBC97D]" />
                <span className="font-display text-xl font-bold">
                  {user ? 'Your Raza Jewel Account' : 'Sign In for Personal Favourites'}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[#942134] text-[#F5E8D5] hover:bg-[#872036] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {user ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#831B2C] text-[#F5E8D5] border border-[#C89B42]/50 flex items-center gap-3.5">
                    {user.picture ? (
                      <img
                        src={user.picture}
                        alt={user.name}
                        className="w-12 h-12 rounded-full border-2 border-[#EBC97D]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#C89B42] text-[#521621] font-bold text-lg flex items-center justify-center">
                        {user.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xl font-bold truncate">{user.name}</div>
                      {user.phone && (
                        <div className="text-xs text-[#EBC97D] font-mono-num truncate">+91 {user.phone}</div>
                      )}
                      {user.email && (
                        <div className="text-xs text-[#EBC97D]/95 truncate">{user.email}</div>
                      )}
                      <div className="inline-flex items-center gap-1 text-[10px] text-emerald-300 mt-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Favourites synced to your profile
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      onClose();
                    }}
                    className="w-full py-3 rounded-full bg-[#942134] text-[#F5E8D5] font-semibold text-sm hover:bg-[#831B2C] transition flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out / Switch Account
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-xs sm:text-sm text-[#831B2C] leading-relaxed">
                    Save &amp; access your shortlisted jewellery across visits using your <strong>Indian mobile number</strong> or <strong>email address</strong> — no password or OTP required.
                  </p>

                  {googleClientId && (
                    <div className="flex flex-col items-center gap-2 py-2">
                      <div ref={googleBtnRef} />
                      <div className="text-[11px] text-[#6E3A37]">or continue with mobile or email</div>
                    </div>
                  )}

                  <form onSubmit={handleProfileSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#831B2C] mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Ayesha / Ramesh"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/60 text-sm text-[#521621] focus:outline-none focus:border-[#942134]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EAD5B8] border border-[#C89B42]/50">
                      <button
                        type="button"
                        onClick={() => setContactMode('mobile')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          contactMode === 'mobile'
                            ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                            : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Mobile Number
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactMode('email')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          contactMode === 'email'
                            ? 'bg-[#942134] text-[#F5E8D5] shadow-xs'
                            : 'text-[#831B2C] hover:bg-[#F5E8D5]/70'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Email Address
                      </button>
                    </div>

                    {contactMode === 'mobile' ? (
                      <div>
                        <label className="block text-xs font-bold text-[#831B2C] mb-1">
                          10-Digit Indian Mobile Number {email.trim() ? '(Optional)' : '*'}
                        </label>
                        <div className="flex items-stretch rounded-xl overflow-hidden bg-[#EFE0C6] border border-[#C89B42]/60 focus-within:border-[#942134]">
                          <span className="px-3 flex items-center bg-[#EAD5B8] border-r border-[#C89B42]/45 text-xs font-mono-num font-bold text-[#831B2C] shrink-0">
                            +91
                          </span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={14}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="98765 43210"
                            className="w-full min-w-0 px-3 py-2.5 bg-transparent text-sm font-mono-num text-[#521621] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-[#831B2C] mb-1">
                          Email Address {phone.trim() ? '(Optional)' : '*'}
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="yourname@gmail.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/60 text-sm text-[#521621] focus:outline-none focus:border-[#942134]"
                        />
                      </div>
                    )}

                    <p className="text-[11px] text-[#6E3A37] flex items-start gap-1.5 leading-snug">
                      <Shield className="w-3.5 h-3.5 text-[#942134] shrink-0 mt-0.5" />
                      <span>
                        Shortlist identification only (no OTP). You can enter either Mobile or Email — both stay private to our showroom team.
                      </span>
                    </p>

                    {error && (
                      <div className="p-2.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 rounded-full bg-[#942134] text-[#F5E8D5] font-semibold text-sm hover:bg-[#831B2C] transition flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
                    >
                      <UserCheck className="w-4 h-4 text-[#EBC97D]" />
                      {loading ? 'Signing in...' : 'Continue & Sync My Favourites'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
