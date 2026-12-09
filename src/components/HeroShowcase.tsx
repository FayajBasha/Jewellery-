import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_HERO_SLIDES, type HeroSlideConfig } from '../types/jewelry';

interface HeroShowcaseProps {
  onSelectCategory: (category: string) => void;
  slides?: HeroSlideConfig[];
}

export function HeroShowcase({ onSelectCategory, slides }: HeroShowcaseProps) {
  const activeSlides = slides && slides.length > 0 ? slides : DEFAULT_HERO_SLIDES;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const safeIndex = index % activeSlides.length;
  const current = activeSlides[safeIndex];
  const isBeachSlide = safeIndex % 2 === 1;
  const accentGradient = isBeachSlide
    ? 'from-[#E3BEB8] via-[#EAD5B8] to-[#DFC39D]'
    : 'from-[#9E273B] via-[#8E1F32] to-[#7E1929]';

  useEffect(() => {
    if (paused || shouldReduceMotion) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeSlides.length);
    }, 5200);

    return () => window.clearInterval(timer);
  }, [paused, shouldReduceMotion, activeSlides.length]);

  const prev = () => setIndex((i) => (i - 1 + activeSlides.length) % activeSlides.length);
  const next = () => setIndex((i) => (i + 1) % activeSlides.length);

  return (
    <section
      aria-label="Featured jewellery collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden bg-[#E4C2BC] px-2.5 py-3 sm:px-5 sm:py-5 lg:px-8 lg:py-6"
    >
      <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-[1.4rem] sm:rounded-[2rem] border-2 border-[#C89B42] shadow-xl">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.6, ease: 'easeInOut' }}
            className={`relative overflow-hidden bg-gradient-to-br ${accentGradient} ${
              isBeachSlide ? 'text-[#521621]' : 'text-[#F5E8D5]'
            }`}
          >
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#C89B42]/20 blur-3xl sm:h-96 sm:w-96" />

            <div className="relative z-10 grid grid-cols-1 items-center gap-5 sm:gap-8 px-4 py-7 sm:px-9 sm:py-10 md:px-12 lg:grid-cols-12 lg:px-14 lg:py-14">
              <motion.div
                initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.6, delay: 0.08 }}
                className="order-2 lg:order-1 flex flex-col items-center space-y-3 sm:space-y-4 text-center lg:col-span-7 lg:items-start lg:text-left"
              >
                <div
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-xs ${
                    isBeachSlide
                      ? 'border-[#942134]/40 bg-[#942134] text-[#F5E8D5]'
                      : 'border-[#EBC97D]/45 bg-[#731624]/70 text-[#EBC97D]'
                  }`}
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>{current.eyebrow}</span>
                </div>

                <h1 className="max-w-2xl font-display text-3xl font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">
                  {current.title}
                </h1>

                <p
                  className={`max-w-xl text-xs leading-relaxed sm:text-base ${
                    isBeachSlide ? 'text-[#831B2C]' : 'text-[#F5E8D5]/85'
                  }`}
                >
                  {current.subtitle}
                </p>

                <div className="flex w-full flex-row flex-wrap items-center justify-center gap-2.5 pt-1 lg:justify-start">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(current.category)}
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-bold shadow-md transition hover:-translate-y-0.5 ${
                      isBeachSlide
                        ? 'bg-[#942134] text-[#F5E8D5] hover:bg-[#831B2C]'
                        : 'bg-gradient-to-r from-[#C89B42] to-[#EBC97D] text-[#521621] hover:brightness-105'
                    }`}
                  >
                    <span>Explore {current.category === 'All' ? 'Collection' : current.category}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  <a
                    href="#showroom-address"
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-semibold transition ${
                      isBeachSlide
                        ? 'border-[#942134]/50 bg-[#F5E8D5] text-[#942134] hover:bg-[#942134] hover:text-[#F5E8D5]'
                        : 'border-[#EBC97D]/50 text-[#F5E8D5] hover:bg-[#942134]'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Visit Tadipatri</span>
                  </a>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: shouldReduceMotion ? 1 : 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.75, ease: 'easeOut' }}
                className="order-1 lg:order-2 flex justify-center lg:col-span-5"
              >
                <div className="relative w-44 sm:w-64 md:w-72 lg:w-[360px]">
                  <div className="absolute inset-0 rotate-3 rounded-[1.75rem] border-2 border-[#C89B42]/70" />
                  <div className="relative aspect-square overflow-hidden rounded-[1.75rem] border-2 border-[#EBC97D] bg-[#F5E8D5] p-1.5 sm:p-2.5 shadow-xl">
                    <div className="relative h-full w-full overflow-hidden rounded-[1.35rem] bg-[#EAD5B8]">
                      <motion.img
                        key={current.image}
                        src={current.image || '/images/kasu-haram.svg'}
                        alt={current.title}
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fb) {
                            e.currentTarget.dataset.fb = '1';
                            e.currentTarget.src = '/images/kasu-haram.svg';
                          }
                        }}
                        initial={{ scale: shouldReduceMotion ? 1 : 1.04, opacity: 0.85 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.9, ease: 'easeOut' }}
                        className="h-full w-full object-cover"
                        loading="eager"
                        decoding="async"
                      />
                      <div className="absolute left-2.5 top-2.5 rounded-full bg-[#942134] px-2.5 py-1 text-[9px] sm:text-[11px] font-semibold text-[#F5E8D5] border border-[#C89B42]/50 shadow">
                        {current.badge}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Carousel navigation */}
        <div className="relative flex items-center justify-between gap-3 bg-[#731624] border-t border-[#C89B42]/45 px-4 py-2.5 sm:px-8 sm:py-3">
          <div className="flex items-center gap-2">
            {activeSlides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIndex ? 'w-7 bg-[#EBC97D]' : 'w-2 bg-[#EBC97D]/35 hover:bg-[#EBC97D]/70'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous slide"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#5C0F20] hover:bg-[#C89B42] hover:text-[#521621] text-[#F5E8D5] border border-[#C89B42]/50 flex items-center justify-center transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next slide"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#5C0F20] hover:bg-[#C89B42] hover:text-[#521621] text-[#F5E8D5] border border-[#C89B42]/50 flex items-center justify-center transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
