import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { RazaCrestLogo } from './RazaCrestLogo';

interface SplashIntroProps {
  shopName: string;
}

export function SplashIntro({ shopName }: SplashIntroProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 1120);
    return () => window.clearTimeout(timer);
  }, []);

  const titleCaseName = (shopName || 'Raza Jewellers')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed inset-0 z-[100] bg-[radial-gradient(circle_at_center,#94182B_0%,#6E0E1D_52%,#42060F_100%)] flex flex-col items-center justify-center p-6 pointer-events-none select-none overflow-hidden"
        >
          {/* Expanding golden halo ripples */}
          <motion.div
            initial={{ scale: 0.38, opacity: 0.85 }}
            animate={{ scale: 2.5, opacity: 0 }}
            transition={{ duration: 1.05, ease: 'easeOut' }}
            className="absolute w-44 h-44 rounded-full border border-[#F2D58C]/70 shadow-[0_0_32px_rgba(242,213,140,0.35)]"
          />
          <motion.div
            initial={{ scale: 0.5, opacity: 0.65 }}
            animate={{ scale: 2.0, opacity: 0 }}
            transition={{ duration: 0.95, delay: 0.12, ease: 'easeOut' }}
            className="absolute w-44 h-44 rounded-full border border-[#C89B42]/75"
          />

          <motion.div
            initial={{ scale: 0.58, opacity: 0, y: 18, rotate: -6 }}
            animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center text-center"
          >
            {/* Orbiting golden rings & radial ambient diamond aura around crest */}
            <div className="relative flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: [0.35, 0.75, 0.45], scale: [0.95, 1.08, 1] }}
                transition={{ duration: 1.1, ease: 'easeInOut' }}
                className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(244,218,146,0.34)_0%,transparent_70%)] blur-md"
              />
              <motion.div
                initial={{ rotate: 0, scale: 0.8 }}
                animate={{ rotate: 120, scale: 1 }}
                transition={{ duration: 1.05, ease: 'easeOut' }}
                className="absolute -inset-3.5 rounded-full border border-dashed border-[#EBC97D]/70"
              />
              <motion.div
                initial={{ rotate: 45, scale: 0.75, opacity: 0 }}
                animate={{ rotate: -60, scale: 1.06, opacity: 0.5 }}
                transition={{ duration: 1.05, ease: 'easeOut' }}
                className="absolute -inset-5 rounded-full border border-[#F4DA92]/35"
              />
              <RazaCrestLogo className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_14px_34px_rgba(235,201,125,0.48)]" />
            </div>

            <motion.div
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.18, duration: 0.44, ease: 'easeOut' }}
              className="mt-5 space-y-1.5"
            >
              <div className="font-script text-4xl sm:text-5xl text-[#F7E7CA] leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
                {titleCaseName}
              </div>
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.24, duration: 0.48 }}
                className="h-0.5 w-44 mx-auto bg-gradient-to-r from-transparent via-[#F2D58C] to-transparent"
              />
              <div className="text-[10px] sm:text-xs uppercase tracking-[0.28em] text-[#EBC97D] font-semibold pt-0.5">
                Tadipatri Main Bazar • Crafted Luxury
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
