import { motion } from 'framer-motion';
import { useId } from 'react';

interface RazaCrestLogoProps {
  className?: string;
  animated?: boolean;
}

/**
 * Luxury velvet-crimson & champagne-gold medallion featuring an interlocking
 * sculpted serif "RJ" monogram with a bezel-set faceted diamond inside the R bowl
 * and subtle shimmer + sparkle animations.
 */
export function RazaCrestLogo({
  className = 'w-11 h-11',
  animated = true,
}: RazaCrestLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `rjVelvet-${uid}`;
  const goldMainId = `rjGoldMain-${uid}`;
  const goldBevelId = `rjGoldBevel-${uid}`;
  const shimmerId = `rjShimmer-${uid}`;
  const shadowId = `rjShadow-${uid}`;
  const clipId = `rjClip-${uid}`;

  return (
    <motion.div
      whileHover={animated ? { scale: 1.06, rotate: -1.5 } : undefined}
      whileTap={animated ? { scale: 0.96 } : undefined}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full overflow-visible"
        aria-label="Raza Jewellers RJ Diamond Emblem"
      >
        <defs>
          <radialGradient id={bgId} cx="38%" cy="30%" r="74%">
            <stop offset="0%" stopColor="#94182B" />
            <stop offset="55%" stopColor="#6E0E1D" />
            <stop offset="100%" stopColor="#4A0712" />
          </radialGradient>

          <linearGradient id={goldMainId} x1="20" y1="18" x2="100" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2C2" />
            <stop offset="28%" stopColor="#E9C77B" />
            <stop offset="55%" stopColor="#C89840" />
            <stop offset="80%" stopColor="#F4DA92" />
            <stop offset="100%" stopColor="#A97524" />
          </linearGradient>

          <linearGradient id={goldBevelId} x1="24" y1="98" x2="96" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8C5D18" />
            <stop offset="45%" stopColor="#FBE7A8" />
            <stop offset="100%" stopColor="#C9993E" />
          </linearGradient>

          <linearGradient id={shimmerId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="44%" stopColor="#FFF7D6" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.68" />
            <stop offset="56%" stopColor="#FFF7D6" stopOpacity="0" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <filter id={shadowId} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="2.2" stdDeviation="2.2" floodColor="#250308" floodOpacity="0.65" />
          </filter>

          <clipPath id={clipId}>
            <circle cx="60" cy="60" r="54" />
          </clipPath>
        </defs>

        {/* Velvet Crimson Circular Crest & Beveled Champagne Gold Rim */}
        <circle
          cx="60"
          cy="60"
          r="56.5"
          fill={`url(#${bgId})`}
          stroke={`url(#${goldMainId})`}
          strokeWidth="3.2"
        />
        <circle
          cx="60"
          cy="60"
          r="50.5"
          stroke={`url(#${goldMainId})`}
          strokeWidth="0.9"
          strokeOpacity="0.55"
        />

        {/* Interlocking Sculpted Metallic Gold "RJ" Monogram */}
        <g filter={`url(#${shadowId})`}>
          {/* J vertical serif stem & lower hook */}
          <path
            d="M71.5 30H88.5V33.6C85.5 34.1 84.3 35.7 84.3 39.2V71.2C84.3 84.4 76.4 92 65.2 92C56.8 92 50.8 87.2 50.8 81.2C50.8 78 52.9 75.8 55.4 75.8C57.8 75.8 59.3 77.2 59.6 79.6C60 82.6 62.5 85.4 66.1 85.4C72 85.4 76.1 80.2 76.1 70.6V39.2C76.1 35.7 74.9 34.1 71.5 33.6V30Z"
            fill={`url(#${goldMainId})`}
            stroke={`url(#${goldBevelId})`}
            strokeWidth="0.8"
          />

          {/* R classic high-contrast serif body */}
          <path
            d="M28.5 30H55.5C67.8 30 74.6 36.2 74.6 45.6C74.6 53.5 69.5 59.1 60.2 61.1C63.6 65.4 66.6 71.8 70.6 77.6C73.8 82.2 78.2 84.8 83 84.8C85.5 84.8 87.6 83.8 88.8 82.6C89.5 83.3 89.2 85 87.8 86.2C84.4 89.2 78.4 90.8 72.2 88.6C65.2 86 60.4 79.2 55.2 69.5C52.5 64.5 50 62.2 44.4 62.2H42.2V77.8C42.2 81.2 43.3 82.8 46.8 83.3V87H28.5V83.3C31.8 82.8 33 81.2 33 77.8V39.2C33 35.8 31.8 34.1 28.5 33.6V30ZM42.2 35.6V56.8H53.4C61.6 56.8 66 52.8 66 46.2C66 39.4 61.4 35.6 53.4 35.6H42.2Z"
            fill={`url(#${goldMainId})`}
            stroke={`url(#${goldBevelId})`}
            strokeWidth="0.8"
            fillRule="evenodd"
          />

          {/* Single sleek sweeping diagonal gold crescent crossing gracefully over J */}
          <path
            d="M62 67.2C70.5 62.8 82.6 56.2 91.2 47.4C92.1 46.5 93.2 47.6 92.6 49C88.5 58.6 80.5 68 69.2 72.6"
            stroke={`url(#${goldMainId})`}
            strokeWidth="3.3"
            strokeLinecap="round"
            fill="none"
          />

          {/* Round Brilliant-Cut White Diamond Set Inside the Bowl of R */}
          <g transform="translate(52, 46)">
            <circle cx="0" cy="0" r="6.8" fill={`url(#${goldMainId})`} stroke="#7D4F12" strokeWidth="0.65" />
            <circle cx="0" cy="0" r="5.3" fill="#FFFFFF" />
            <polygon points="0,-5.1 3.6,-3.6 5.1,0 3.6,3.6 0,5.1 -3.6,3.6 -5.1,0 -3.6,-3.6" fill="#E9F1FA" stroke="#AEBFD4" strokeWidth="0.45" />
            <polygon points="0,-2.6 1.9,-1.9 2.6,0 1.9,1.9 0,2.6 -1.9,1.9 -2.6,0 -1.9,-1.9" fill="#FFFFFF" stroke="#C5D5E8" strokeWidth="0.35" />
            <line x1="-5.1" y1="0" x2="5.1" y2="0" stroke="#C5D5E8" strokeWidth="0.35" />
            <line x1="0" y1="-5.1" x2="0" y2="5.1" stroke="#C5D5E8" strokeWidth="0.35" />
            <line x1="-3.6" y1="-3.6" x2="3.6" y2="3.6" stroke="#DCE7F3" strokeWidth="0.35" />
            <line x1="3.6" y1="-3.6" x2="-3.6" y2="3.6" stroke="#FFFFFF" strokeWidth="0.4" />
          </g>
        </g>

        {/* Animated Diamond Glint Star */}
        {animated ? (
          <motion.g
            style={{ originX: '55.5px', originY: '42px' }}
            animate={{
              scale: [0.65, 1.35, 0.7, 1.1, 0.65],
              opacity: [0.45, 1, 0.5, 0.95, 0.45],
              rotate: [0, 22, 0, -15, 0],
            }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d="M55.5 36.2L56.6 40.9L61.3 42L56.6 43.1L55.5 47.8L54.4 43.1L49.7 42L54.4 40.9Z"
              fill="#FFFFFF"
            />
          </motion.g>
        ) : (
          <path
            d="M55.5 36.2L56.6 40.9L61.3 42L56.6 43.1L55.5 47.8L54.4 43.1L49.7 42L54.4 40.9Z"
            fill="#FFFFFF"
          />
        )}

        {/* Ambient Metallic Shimmer Sweep across Crest */}
        {animated && (
          <g clipPath={`url(#${clipId})`} pointerEvents="none">
            <motion.rect
              x="-120"
              y="-40"
              width="75"
              height="200"
              fill={`url(#${shimmerId})`}
              initial={{ x: -120, opacity: 0 }}
              animate={{ x: 190, opacity: [0, 0.85, 0] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                repeatDelay: 3.4,
                ease: 'easeInOut',
              }}
              transform="rotate(24 60 60)"
            />
          </g>
        )}
      </svg>
    </motion.div>
  );
}
