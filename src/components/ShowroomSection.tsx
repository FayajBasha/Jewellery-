import { motion } from 'framer-motion';
import {
  Award,
  Clock,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import type { StoreSettings } from '../types/jewelry';

interface ShowroomSectionProps {
  settings: StoreSettings;
  onOpenAdmin?: () => void;
}

const PROMISES = [
  {
    icon: Award,
    title: 'BIS 916 & 999 Purity',
    desc: 'Every 22K, 18K, 24K gold & 999 silver ornament is hallmarked and tested on our showroom caratmeter.',
  },
  {
    icon: Scale,
    title: 'Honest Weight Guarantee',
    desc: 'Clear gross weight, stone weight, and net weight displayed cleanly on every single ornament.',
  },
  {
    icon: Eye,
    title: '360° Interactive Viewing',
    desc: 'Zoom and rotate every design smoothly from every angle before visiting our Tadipatri showroom.',
  },
  {
    icon: Store,
    title: 'Personal Tadipatri Hospitality',
    desc: 'No online checkout pressure — shortlist your favourites and buy with family trust in person.',
  },
];

const STEPS = [
  {
    step: '01',
    icon: Sparkles,
    title: 'Explore & Check Live Rates',
    desc: 'Browse gold & silver ornaments updated automatically with today’s Tadipatri market rate.',
  },
  {
    step: '02',
    icon: Heart,
    title: 'Shortlist Your Favourites',
    desc: 'Sign in with Google to keep your own personal shortlist synced across devices.',
  },
  {
    step: '03',
    icon: MapPin,
    title: 'Visit Tadipatri Main Bazar',
    desc: 'Bring your shortlist or WhatsApp pass to our showroom to inspect, try on, and purchase.',
  },
];

export function ShowroomSection({ settings }: ShowroomSectionProps) {
  return (
    <div className="w-full max-w-full overflow-x-clip space-y-12 pt-10 bg-gradient-to-b from-[#EAD5B8] to-[#DFC39D]">
      {/* Raza Jewel Promises */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-2xl mx-auto mb-8"
        >
          <span className="text-xs uppercase tracking-[0.22em] text-[#8E1F32] font-bold">
            The Raza Jewel Assurance
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#731624] mt-1.5">
            Crafted for Generations, Priced with Honesty
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {PROMISES.map((p, idx) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              className="bg-[#F5E8D5] rounded-3xl p-5 sm:p-6 border border-[#C89B42]/60 shadow-sm hover:shadow-md hover:border-[#942134] transition"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#942134] text-[#EBC97D] flex items-center justify-center mb-4 shadow-xs">
                <p.icon className="w-5 h-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#521621]">{p.title}</h3>
              <p className="text-xs sm:text-sm text-[#6E3A37] mt-2 leading-relaxed">{p.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3-Step Offline Experience */}
      <section className="bg-[#DFC39D]/70 border-y border-[#C89B42]/50 py-12">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55 }}
            className="text-center max-w-2xl mx-auto mb-8"
          >
            <span className="text-xs uppercase tracking-[0.22em] text-[#942134] font-bold">
              In-Store Shopping Made Effortless
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#831B2C] mt-1.5">
              Browse Online, Experience in Tadipatri
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STEPS.map((s, idx) => (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="relative bg-[#F5E8D5] rounded-3xl p-6 border border-[#C89B42]/65 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-full bg-[#942134] text-[#EBC97D] flex items-center justify-center">
                    <s.icon className="w-5 h-5" />
                  </div>
                  <span className="font-display text-4xl font-bold text-[#942134]/25">
                    {s.step}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold text-[#521621]">{s.title}</h3>
                <p className="text-sm text-[#6E3A37] mt-2 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Grand Tadipatri Main Bazar Showroom Address Footer */}
      <footer
        id="showroom-address"
        className="w-full max-w-full overflow-x-clip bg-gradient-to-b from-[#942134] via-[#8E1F32] to-[#7E1929] text-[#F2E2C9] pt-14 pb-24 lg:pb-8 border-t-4 border-[#E7C882]"
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 min-w-0">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#C89B42]/35 min-w-0"
          >
            <div className="lg:col-span-7 space-y-5 min-w-0">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EAD5B8] text-[#831B2C] text-xs font-bold uppercase tracking-wider shadow-xs">
                  <MapPin className="w-3.5 h-3.5 text-[#942134]" />
                  Visit Our Flagship Showroom
                </div>
                <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#F5E8D5] mt-3 break-words">
                  {settings.shopName}
                </h2>
                <p className="text-[#EBC97D] text-sm sm:text-base mt-1">{settings.tagline}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#F5E8D5] rounded-2xl p-5 border border-[#C89B42] shadow-sm space-y-2 text-[#521621]">
                  <div className="flex items-center gap-2 text-[#942134] text-xs font-bold uppercase tracking-wider">
                    <MapPin className="w-4 h-4 text-[#942134]" />
                    Showroom Address
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[#831B2C]">
                    {settings.addressLine2}
                  </div>
                  <div className="text-xs sm:text-sm text-[#831B2C]/85 leading-relaxed">
                    {settings.addressLine1}
                    <br />
                    {settings.cityStatePin}
                  </div>
                </div>

                <div className="bg-[#F5E8D5] rounded-2xl p-5 border border-[#C89B42] shadow-sm space-y-2 text-[#521621]">
                  <div className="flex items-center gap-2 text-[#942134] text-xs font-bold uppercase tracking-wider">
                    <Clock className="w-4 h-4 text-[#942134]" />
                    Timings &amp; Direct Contact
                  </div>
                  <div className="text-sm font-semibold text-[#521621]">{settings.openingHours}</div>
                  <div className="pt-1 space-y-1.5 text-sm">
                    <a
                      href={`tel:${settings.phone}`}
                      className="flex items-center gap-2 text-[#942134] font-bold hover:underline"
                    >
                      <Phone className="w-4 h-4" />
                      {settings.phone}
                    </a>
                    <a
                      href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-emerald-800 font-bold hover:underline"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Chat on WhatsApp
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={settings.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-3 rounded-full bg-gradient-to-r from-[#C89B42] to-[#EBC97D] text-[#521621] font-bold text-xs sm:text-sm shadow-md hover:brightness-105 transition max-w-full text-center"
                >
                  <Navigation className="w-4 h-4 shrink-0" />
                  <span>Get Directions to Tadipatri Main Bazar</span>
                </a>
                <a
                  href={`tel:${settings.phone}`}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#EBC97D]/60 text-[#F5E8D5] hover:bg-[#942134] text-sm font-semibold transition"
                >
                  <Phone className="w-4 h-4 text-[#EBC97D]" />
                  Call Showroom
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between bg-[#F5E8D5] text-[#521621] rounded-3xl p-6 border-2 border-[#C89B42] shadow-md">
              <div className="space-y-3">
                <div className="text-xs uppercase tracking-[0.2em] text-[#942134] font-bold">
                  Tadipatri Main Bazar Landmark
                </div>
                <h3 className="font-display text-2xl font-bold text-[#831B2C]">
                  Walk In &amp; Inspect Your Shortlist
                </h3>
                <p className="text-xs sm:text-sm text-[#831B2C]/85 leading-relaxed">
                  Located in the heart of <strong>Tadipatri Main Bazar</strong>, our showroom welcomes families for wedding bridal consultations, custom gold/silver orders, and live purity checks.
                </p>
              </div>

              <div className="mt-6 rounded-2xl overflow-hidden border border-[#C89B42]/60 bg-[#EAD5B8] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#942134] font-bold">
                    Raza Jewel Showroom Pin
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-800 text-[#F5E8D5] text-[10px] font-semibold">
                    Open Today
                  </span>
                </div>
                <div className="font-mono-num text-xs text-[#831B2C]">
                  Tadipatri Main Bazar • Anantapur Dist. • AP 515411
                </div>
                <a
                  href={settings.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full text-center py-2.5 rounded-xl bg-[#942134] hover:bg-[#831B2C] text-xs font-bold text-[#F5E8D5] transition"
                >
                  Open in Google Maps →
                </a>
              </div>
            </div>
          </motion.div>

          <div className="pt-6 space-y-3 text-xs text-[#EAD5B8]/80">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-center sm:text-left">
                © {new Date().getFullYear()} {settings.shopName}, Tadipatri Main Bazar. Offline Showroom Catalogue — Indicative rates subject to live showroom billing.
              </div>
              <a
                href="/admin"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#EBC97D] font-semibold hover:underline cursor-pointer shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Jeweller Admin Login ↗
              </a>
            </div>

            {(settings.footerCreditText || settings.footerPhone || settings.phone) && (
              <div className="pt-4 border-t border-[#EBC97D]/25 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#5A0E1C] via-[#7A1828] to-[#5A0E1C] border border-[#EBC97D]/70 shadow-[0_4px_18px_rgba(235,201,125,0.22)] text-center">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-gradient-to-br from-[#C89B42] to-[#F9E3A7] text-[#521621] shrink-0 shadow-xs">
                    <Sparkles className="w-3 h-3" />
                  </span>
                  <span className="gold-shimmer-text font-display text-[12px] sm:text-[13px] font-bold tracking-wide">
                    {settings.footerCreditText || 'Designed & Developed by Fayaj'}
                  </span>
                </div>
                {(settings.footerPhone || settings.phone) && (
                  <a
                    href={`tel:${(settings.footerPhone || settings.phone).replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#661221]/80 border border-[#EBC97D]/35 font-mono-num text-[11px] font-semibold text-[#F5E8D5] hover:text-[#EBC97D] hover:border-[#EBC97D]/70 transition"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#EBC97D]" />
                    <span>Contact: {settings.footerPhone || settings.phone}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
