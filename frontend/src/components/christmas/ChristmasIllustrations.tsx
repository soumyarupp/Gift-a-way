import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ENV } from '@/config/env';
import { cn } from '@/utils/cn';

export function SantaSortLogo({
  className,
  showText = true,
  inverted = false,
}: {
  className?: string;
  showText?: boolean;
  inverted?: boolean;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-festive-gradient shadow-sm ring-1 ring-christmas-gold/40">
        <svg
          viewBox="0 0 40 40"
          className="h-7 w-7"
          fill="none"
          aria-hidden="true"
        >
          {/* Evergreen crest */}
          <path
            d="M20 5L11 17H16L9 27H31L24 17H29L20 5Z"
            fill="#176B45"
            stroke="#D6B76C"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Gift base */}
          <rect
            x="13"
            y="27"
            width="14"
            height="7"
            rx="1.5"
            fill="#A51D2D"
            stroke="#D6B76C"
            strokeWidth="1.2"
          />
          <path d="M20 27V34" stroke="#D6B76C" strokeWidth="1.5" />
          {/* Top star */}
          <path
            d="M20 2.5L21.1 5.1L23.9 5.3L21.7 7.1L22.4 9.8L20 8.3L17.6 9.8L18.3 7.1L16.1 5.3L18.9 5.1L20 2.5Z"
            fill="#D6B76C"
          />
        </svg>
      </div>
      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display text-xl font-bold tracking-tight',
              inverted ? 'text-christmas-snow' : 'text-christmas-navy'
            )}
          >
            Gift-<span className="text-christmas-red">A-Way</span>
          </span>
          <span
            className={cn(
              'mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em]',
              inverted ? 'text-christmas-gold' : 'text-christmas-emerald'
            )}
          >
            Smart · Secure · Secret
          </span>
        </div>
      )}
    </div>
  );
}

export function WrappedGiftIllustration({
  className,
  isOpen = false,
  accentColor = '#A51D2D',
}: {
  className?: string;
  isOpen?: boolean;
  accentColor?: string;
}) {
  return (
    <div className={cn('relative select-none', className)} aria-label="Wrapped Christmas gift box">
      <svg viewBox="0 0 220 210" className="h-full w-full overflow-visible" fill="none">
        {/* Soft floor shadow */}
        <ellipse cx="110" cy="188" rx="68" ry="12" fill="rgba(23, 36, 58, 0.14)" />

        {/* Radiant glow when opened */}
        {isOpen && (
          <motion.g
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <circle cx="110" cy="86" r="58" fill="url(#giftGlow)" />
            <path d="M110 24L114 38L128 42L114 46L110 60L106 46L92 42L106 38L110 24Z" fill="#D6B76C" />
            <circle cx="72" cy="52" r="4" fill="#D6B76C" />
            <circle cx="148" cy="56" r="3.5" fill="#176B45" />
            <circle cx="136" cy="34" r="3" fill="#A51D2D" />
          </motion.g>
        )}

        {/* Gift box body */}
        <rect
          x="48"
          y="92"
          width="124"
          height="90"
          rx="10"
          fill={accentColor}
          stroke="#851422"
          strokeWidth="2"
        />
        {/* Subtle left highlight */}
        <rect x="52" y="96" width="16" height="82" rx="6" fill="rgba(255,253,248,0.12)" />
        {/* Vertical gold ribbon on body */}
        <rect x="98" y="92" width="24" height="90" fill="url(#goldRibbon)" />
        {/* Horizontal accent trim */}
        <rect x="48" y="132" width="124" height="10" fill="rgba(214, 183, 108, 0.28)" />

        {/* Lid & Bow group (animates open!) */}
        <motion.g
          animate={
            isOpen
              ? { y: -38, x: -16, rotate: -14 }
              : { y: 0, x: 0, rotate: 0 }
          }
          transition={{ type: 'spring', stiffness: 160, damping: 14 }}
          style={{ originX: '48px', originY: '92px' }}
        >
          {/* Box Lid */}
          <rect
            x="40"
            y="70"
            width="140"
            height="28"
            rx="8"
            fill="#BD2436"
            stroke="#851422"
            strokeWidth="2"
          />
          <rect x="98" y="70" width="24" height="28" fill="url(#goldRibbon)" />

          {/* Luxury Bow Loops */}
          <path
            d="M110 70C92 42 58 46 66 64C71 75 96 72 110 70Z"
            fill="url(#goldRibbon)"
            stroke="#B89442"
            strokeWidth="1.5"
          />
          <path
            d="M110 70C128 42 162 46 154 64C149 75 124 72 110 70Z"
            fill="url(#goldRibbon)"
            stroke="#B89442"
            strokeWidth="1.5"
          />
          <circle cx="110" cy="68" r="9" fill="#E7CE8E" stroke="#B89442" strokeWidth="1.5" />
        </motion.g>

        {/* Festive tag */}
        <g transform="translate(136, 114) rotate(8)">
          <rect width="30" height="42" rx="4" fill="#FFFDF8" stroke="#D6B76C" strokeWidth="1.5" />
          <circle cx="15" cy="8" r="2.5" fill="#176B45" />
          <line x1="7" y1="18" x2="23" y2="18" stroke="#17243A" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="7" y1="25" x2="20" y2="25" stroke="#176B45" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="7" y1="32" x2="18" y2="32" stroke="#A51D2D" strokeWidth="1.5" strokeLinecap="round" />
        </g>

        <defs>
          <linearGradient id="goldRibbon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E9D396" />
            <stop offset="50%" stopColor="#D6B76C" />
            <stop offset="100%" stopColor="#B89442" />
          </linearGradient>
          <radialGradient id="giftGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="rgba(214, 183, 108, 0.75)" />
            <stop offset="100%" stopColor="rgba(214, 183, 108, 0)" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}

export function ChristmasTreeIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 240"
      className={cn('select-none', className)}
      fill="none"
      role="img"
      aria-label="Decorated evergreen Christmas tree"
    >
      <ellipse cx="100" cy="222" rx="54" ry="10" fill="rgba(23, 36, 58, 0.14)" />
      {/* Trunk */}
      <rect x="86" y="186" width="28" height="34" rx="4" fill="#6D432B" />
      {/* Bottom tier */}
      <path d="M100 92L32 190H168L100 92Z" fill="#123C2D" stroke="#0F3024" strokeWidth="2" strokeLinejoin="round" />
      {/* Middle tier */}
      <path d="M100 56L44 140H156L100 56Z" fill="#176B45" stroke="#123C2D" strokeWidth="2" strokeLinejoin="round" />
      {/* Top tier */}
      <path d="M100 24L60 92H140L100 24Z" fill="#1D7D52" stroke="#123C2D" strokeWidth="2" strokeLinejoin="round" />
      {/* Gold ribbon garland */}
      <path
        d="M74 74C92 84 114 82 128 70M58 118C88 134 120 132 144 114M44 164C84 184 124 180 156 160"
        stroke="#D6B76C"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 6"
      />
      {/* Ornaments */}
      <circle cx="88" cy="68" r="5" fill="#A51D2D" />
      <circle cx="114" cy="78" r="4.5" fill="#D6B76C" />
      <circle cx="72" cy="116" r="5.5" fill="#D6B76C" />
      <circle cx="122" cy="112" r="5.5" fill="#A51D2D" />
      <circle cx="100" cy="136" r="5" fill="#FFFDF8" />
      <circle cx="64" cy="166" r="6" fill="#A51D2D" />
      <circle cx="136" cy="164" r="6" fill="#D6B76C" />
      <circle cx="104" cy="176" r="5" fill="#A51D2D" />
      {/* Star topper */}
      <path
        d="M100 6L104 16L115 17L107 24L109 35L100 29L91 35L93 24L85 17L96 16L100 6Z"
        fill="#D6B76C"
        stroke="#B89442"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function SantaSleighIllustration({ className }: { className?: string }) {
  const shouldReduceMotion = useReducedMotion();

  const stars = [
    { cx: 74, cy: 64, r: 2.4, delay: 0 },
    { cx: 148, cy: 42, r: 1.8, delay: 0.7 },
    { cx: 236, cy: 56, r: 2.8, delay: 1.3 },
    { cx: 342, cy: 34, r: 2.1, delay: 0.4 },
    { cx: 454, cy: 48, r: 2.6, delay: 1.1 },
    { cx: 568, cy: 68, r: 2.2, delay: 0.9 },
    { cx: 598, cy: 138, r: 1.9, delay: 1.5 },
    { cx: 92, cy: 268, r: 2.1, delay: 0.5 },
    { cx: 214, cy: 292, r: 1.7, delay: 1.2 },
    { cx: 478, cy: 274, r: 2.5, delay: 0.3 },
  ];

  const dustParticles = [
    { cx: 112, cy: 236, r: 3.2, delay: 0 },
    { cx: 144, cy: 244, r: 2.2, delay: 0.35 },
    { cx: 176, cy: 232, r: 2.8, delay: 0.7 },
    { cx: 212, cy: 240, r: 2, delay: 1.05 },
    { cx: 248, cy: 226, r: 3, delay: 0.2 },
    { cx: 288, cy: 232, r: 2.3, delay: 0.85 },
    { cx: 84, cy: 248, r: 2, delay: 0.6 },
  ];

  return (
    <div
      className={cn('relative w-full select-none', className)}
      role="img"
      aria-label="Animated illustration of Santa Claus flying in a red Christmas sleigh pulled by reindeer across a starry winter night sky"
    >
      <svg
        viewBox="0 0 640 350"
        className="h-auto w-full overflow-visible"
        fill="none"
      >
        <defs>
          {/* Ambient golden moon & magic aura */}
          <radialGradient id="sleighMagicGlow" cx="0.55" cy="0.46" r="0.5">
            <stop offset="0%" stopColor="rgba(214, 183, 108, 0.42)" />
            <stop offset="48%" stopColor="rgba(231, 206, 142, 0.16)" />
            <stop offset="100%" stopColor="rgba(231, 206, 142, 0)" />
          </radialGradient>

          <radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="rgba(255, 248, 220, 0.55)" />
            <stop offset="55%" stopColor="rgba(214, 183, 108, 0.2)" />
            <stop offset="100%" stopColor="rgba(214, 183, 108, 0)" />
          </radialGradient>

          <radialGradient id="rudolphNoseGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#FF5263" />
            <stop offset="55%" stopColor="rgba(165, 29, 45, 0.55)" />
            <stop offset="100%" stopColor="rgba(165, 29, 45, 0)" />
          </radialGradient>

          <linearGradient id="sleighRed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CC293B" />
            <stop offset="55%" stopColor="#A51D2D" />
            <stop offset="100%" stopColor="#73101C" />
          </linearGradient>

          <linearGradient id="sleighGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F2DFAA" />
            <stop offset="50%" stopColor="#D6B76C" />
            <stop offset="100%" stopColor="#A98234" />
          </linearGradient>

          <linearGradient id="reindeerCoat" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B87A4B" />
            <stop offset="65%" stopColor="#8F5731" />
            <stop offset="100%" stopColor="#6B3E20" />
          </linearGradient>

          <linearGradient id="reindeerCoatBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9C643B" />
            <stop offset="100%" stopColor="#5D351A" />
          </linearGradient>

          <linearGradient id="magicTrailGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(214, 183, 108, 0)" />
            <stop offset="45%" stopColor="rgba(214, 183, 108, 0.55)" />
            <stop offset="100%" stopColor="rgba(255, 246, 204, 0.9)" />
          </linearGradient>
        </defs>

        {/* Soft background golden night glow */}
        <ellipse cx="345" cy="168" rx="275" ry="135" fill="url(#sleighMagicGlow)" />

        {/* Glowing winter crescent moon */}
        <circle cx="516" cy="96" r="68" fill="url(#moonGlow)" />
        <path
          d="M524 54C502 58 486 78 488 101C490 124 510 142 533 140C544 139 553 134 560 126C545 130 528 122 522 106C515 89 521 69 536 59C532 56 528 55 524 54Z"
          fill="#FFF4CC"
          opacity="0.92"
        />

        {/* Twinkling night stars */}
        {stars.map((star, idx) => (
          <motion.g
            key={idx}
            animate={
              shouldReduceMotion
                ? undefined
                : { opacity: [0.35, 1, 0.35], scale: [0.85, 1.25, 0.85] }
            }
            transition={{
              duration: 2.6 + (idx % 3) * 0.6,
              repeat: Infinity,
              delay: star.delay,
              ease: 'easeInOut',
            }}
            style={{ originX: `${star.cx}px`, originY: `${star.cy}px` }}
          >
            <circle cx={star.cx} cy={star.cy} r={star.r} fill="#FFF7D6" />
            {idx % 2 === 0 && (
              <path
                d={`M${star.cx} ${star.cy - star.r * 2.4} L${star.cx} ${star.cy + star.r * 2.4} M${star.cx - star.r * 2.4} ${star.cy} L${star.cx + star.r * 2.4} ${star.cy}`}
                stroke="#F5DF9D"
                strokeWidth="1"
                strokeLinecap="round"
                opacity="0.75"
              />
            )}
          </motion.g>
        ))}

        {/* Whole Santa + Sleigh + Reindeer flight group */}
        <motion.g
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  y: [0, -11, 2, -7, 0],
                  x: [0, 5, 0, -4, 0],
                  rotate: [0, -1.6, 0.6, -1.1, 0],
                }
          }
          transition={{
            duration: 6.5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{ originX: '320px', originY: '180px' }}
        >
          {/* Shimmering Golden Magic Ribbon Trail */}
          <motion.path
            d="M36 254 C110 264, 175 232, 260 226 C315 222, 360 202, 415 190"
            stroke="url(#magicTrailGrad)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="10 12"
            animate={
              shouldReduceMotion ? undefined : { strokeDashoffset: [0, -44] }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
          />
          <motion.path
            d="M58 268 C136 276, 200 248, 286 238"
            stroke="url(#magicTrailGrad)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="5 14"
            opacity="0.7"
            animate={
              shouldReduceMotion ? undefined : { strokeDashoffset: [0, -38] }
            }
            transition={{ duration: 2.8, repeat: Infinity, ease: 'linear' }}
          />

          {/* Trailing golden stardust sparkles */}
          {dustParticles.map((p, idx) => (
            <motion.circle
              key={idx}
              cx={p.cx}
              cy={p.cy}
              r={p.r}
              fill="#F5DF9D"
              animate={
                shouldReduceMotion
                  ? undefined
                  : {
                      opacity: [0.2, 0.95, 0.2],
                      y: [0, 6, 0],
                      scale: [0.8, 1.3, 0.8],
                    }
              }
              transition={{
                duration: 2.1,
                repeat: Infinity,
                delay: p.delay,
                ease: 'easeInOut',
              }}
            />
          ))}

          {/* ================= SANTA & RED SLEIGH ================= */}
          <g transform="translate(88, 108)">
            {/* Overflowing Gift Sack inside Sleigh */}
            <path
              d="M42 74 C34 42, 68 30, 88 48 C102 60, 96 86, 76 92 L46 92 Z"
              fill="#8D5B3C"
              stroke="#5A3620"
              strokeWidth="1.6"
            />
            <path d="M56 42 C66 48, 76 47, 84 42" stroke="#D6B76C" strokeWidth="2.5" strokeLinecap="round" />

            {/* Wrapped presents peeking out of sack */}
            <g transform="translate(36, 30) rotate(-14)">
              <rect width="26" height="24" rx="4" fill="#176B45" stroke="#123C2D" strokeWidth="1.4" />
              <rect x="10" width="6" height="24" fill="#D6B76C" />
              <rect y="9" width="26" height="5" fill="#D6B76C" />
            </g>
            <g transform="translate(64, 22) rotate(12)">
              <rect width="24" height="22" rx="4" fill="#D6B76C" stroke="#A98234" strokeWidth="1.4" />
              <rect x="9" width="5" height="22" fill="#A51D2D" />
              <rect y="8" width="24" height="5" fill="#A51D2D" />
            </g>
            <g transform="translate(52, 40) rotate(4)">
              <rect width="20" height="18" rx="3" fill="#CC293B" stroke="#73101C" strokeWidth="1.3" />
              <rect x="8" width="4" height="18" fill="#FFFDF8" />
            </g>

            {/* Santa Claus */}
            <g transform="translate(94, 18)">
              {/* Coat Torso */}
              <path
                d="M14 36 C12 22, 38 20, 44 36 L48 64 L10 64 Z"
                fill="url(#sleighRed)"
                stroke="#73101C"
                strokeWidth="1.5"
              />
              {/* Fluffy white coat trim */}
              <path d="M28 36 V62" stroke="#FFFDF8" strokeWidth="5" strokeLinecap="round" />
              {/* Belt & gold buckle */}
              <rect x="12" y="51" width="35" height="6" rx="2" fill="#17243A" />
              <rect x="25" y="50" width="8" height="8" rx="1.5" fill="none" stroke="#D6B76C" strokeWidth="2" />

              {/* Santa's Arm holding reins */}
              <path
                d="M36 38 C48 40, 56 44, 62 46"
                stroke="#A51D2D"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <circle cx="64" cy="46" r="4.5" fill="#FFFDF8" />

              {/* Head & Rosy Face */}
              <circle cx="28" cy="22" r="12" fill="#FAD2BE" />
              <circle cx="33" cy="23" r="2.2" fill="#E87A82" opacity="0.7" />
              <circle cx="33" cy="19" r="1.4" fill="#17243A" />

              {/* Fluffy Beard & Mustache */}
              <path
                d="M18 24 C17 38, 39 40, 40 26 C35 28, 24 28, 18 24 Z"
                fill="#FFFDF8"
              />
              <path
                d="M23 24 C27 27, 35 27, 39 24"
                stroke="#E5E9F0"
                strokeWidth="1.5"
                strokeLinecap="round"
              />

              {/* Santa Hat + Bobbing Pom-Pom */}
              <path
                d="M15 17 C16 4, 34 2, 41 14 Z"
                fill="#A51D2D"
                stroke="#73101C"
                strokeWidth="1.2"
              />
              <path
                d="M15 16 C12 9, 4 10, 6 18"
                stroke="#A51D2D"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <rect x="14" y="13" width="27" height="6" rx="3" fill="#FFFDF8" />
              <circle cx="5" cy="18" r="4.2" fill="#FFFDF8" />
            </g>

            {/* Sleigh Runner Struts */}
            <path d="M46 112 L54 128 M124 112 L120 128" stroke="#D6B76C" strokeWidth="4" strokeLinecap="round" />

            {/* Golden Curved Sleigh Runners */}
            <path
              d="M16 122 C24 134, 42 132, 60 130 L152 128 C174 128, 190 118, 188 103 C187 95, 178 94, 174 100"
              stroke="url(#sleighGold)"
              strokeWidth="5.5"
              strokeLinecap="round"
              fill="none"
            />

            {/* Traditional Red Sleigh Body */}
            <path
              d="M22 60 C28 96, 46 116, 86 116 L146 116 C168 116, 178 98, 168 80 C162 70, 148 74, 142 84 C132 88, 108 88, 96 76 C84 64, 62 56, 36 56 C27 56, 21 57, 22 60 Z"
              fill="url(#sleighRed)"
              stroke="#73101C"
              strokeWidth="2"
            />
            {/* Gold Sleigh Rim & Filigree Accent */}
            <path
              d="M24 60 C48 56, 80 62, 96 76 C108 88, 132 88, 142 84 C148 74, 162 70, 168 80"
              stroke="url(#sleighGold)"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M52 96 C78 106, 114 106, 144 98"
              stroke="rgba(231, 206, 142, 0.55)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>

          {/* ================= GOLDEN REINS ================= */}
          <path
            d="M246 172 C308 188, 362 178, 412 156"
            stroke="#E7CE8E"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M246 174 C324 196, 418 186, 514 146"
            stroke="#D6B76C"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* ================= REAR FLYING REINDEER ================= */}
          <motion.g
            transform="translate(322, 118)"
            animate={
              shouldReduceMotion ? undefined : { y: [0, -6, 0], rotate: [0, -2, 0] }
            }
            transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut', delay: 0.25 }}
            style={{ originX: '55px', originY: '55px' }}
          >
            {/* Back legs */}
            <motion.path
              d="M36 68 L14 86 L4 90"
              stroke="#5D351A"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, 10, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '36px', originY: '68px' }}
            />
            <motion.path
              d="M84 64 L108 56 L120 62"
              stroke="#5D351A"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, -12, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '84px', originY: '64px' }}
            />

            {/* Reindeer body & neck */}
            <path
              d="M28 54 C30 40, 56 40, 74 44 C82 32, 86 22, 94 20 L108 24 C112 26, 112 31, 106 33 L94 34 C92 48, 86 64, 70 68 C52 72, 26 68, 28 54 Z"
              fill="url(#reindeerCoatBack)"
            />
            {/* Tail */}
            <path d="M28 52 L19 46 L26 42 Z" fill="#FFFDF8" />
            {/* Collar & bell */}
            <path d="M84 36 L94 42" stroke="#A51D2D" strokeWidth="4" strokeLinecap="round" />
            <circle cx="94" cy="44" r="3.2" fill="#D6B76C" />
            {/* Antlers */}
            <path
              d="M93 20 L88 6 M90 13 L82 11 M97 19 L102 5 M99 12 L107 10"
              stroke="#D6B76C"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Front legs */}
            <motion.path
              d="M42 66 L22 92 L12 96"
              stroke="#8F5731"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, -12, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '42px', originY: '66px' }}
            />
            <motion.path
              d="M80 62 L104 72 L116 68"
              stroke="#8F5731"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, 12, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '80px', originY: '62px' }}
            />
          </motion.g>

          {/* ================= LEAD FLYING REINDEER (RUDOLPH) ================= */}
          <motion.g
            transform="translate(426, 102)"
            animate={
              shouldReduceMotion ? undefined : { y: [0, -7, 0], rotate: [0, -2.2, 0] }
            }
            transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '62px', originY: '56px' }}
          >
            {/* Far legs */}
            <motion.path
              d="M38 70 L12 90 L2 94"
              stroke="#6B3E20"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, 13, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '38px', originY: '70px' }}
            />
            <motion.path
              d="M90 64 L118 52 L130 58"
              stroke="#6B3E20"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, -14, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '90px', originY: '64px' }}
            />

            {/* Main coat body & head */}
            <path
              d="M28 54 C30 38, 60 38, 80 43 C88 30, 93 18, 102 16 L120 20 C125 22, 124 29, 117 31 L102 33 C100 49, 93 66, 76 70 C54 75, 26 70, 28 54 Z"
              fill="url(#reindeerCoat)"
            />
            {/* Warm cream belly & tail highlight */}
            <path
              d="M44 65 C58 68, 76 66, 86 58"
              stroke="#E7C9A9"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path d="M29 52 L18 45 L27 40 Z" fill="#FFFDF8" />

            {/* Red harness collar + gold bell */}
            <path d="M88 35 L101 43" stroke="#A51D2D" strokeWidth="5" strokeLinecap="round" />
            <circle cx="101" cy="45" r="3.8" fill="#D6B76C" stroke="#851422" strokeWidth="0.8" />

            {/* Eye */}
            <circle cx="107" cy="23" r="1.7" fill="#17243A" />

            {/* Antlers */}
            <path
              d="M99 17 L93 1 M96 10 L87 7 M104 16 L112 0 M107 9 L117 7"
              stroke="#E7CE8E"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Glowing Rudolph Nose */}
            <circle cx="122" cy="24" r="11" fill="url(#rudolphNoseGlow)" />
            <circle cx="122" cy="24" r="3.8" fill="#FF4D5E" stroke="#FFFDF8" strokeWidth="0.8" />

            {/* Near legs */}
            <motion.path
              d="M44 68 L22 98 L10 102"
              stroke="#8F5731"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, -14, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '44px', originY: '68px' }}
            />
            <motion.path
              d="M84 64 L112 75 L126 70"
              stroke="#8F5731"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={shouldReduceMotion ? undefined : { rotate: [0, 14, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '84px', originY: '64px' }}
            />
          </motion.g>
        </motion.g>
      </svg>
    </div>
  );
}

export function WinterLandscapeSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 180"
      preserveAspectRatio="none"
      className={cn('pointer-events-none select-none', className)}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M0 135C180 85 360 145 560 110C780 72 960 130 1200 95V180H0V135Z"
        fill="rgba(206, 234, 253, 0.22)"
      />
      <path
        d="M0 155C220 115 410 165 650 135C860 108 1030 152 1200 130V180H0V155Z"
        fill="#F5FAFF"
      />
    </svg>
  );
}

export function TwinklingLightsGarland({ className }: { className?: string }) {
  const bulbs = [
    { x: 40, y: 16, color: '#D6B76C', delay: '0s' },
    { x: 110, y: 24, color: '#A51D2D', delay: '0.6s' },
    { x: 180, y: 18, color: '#176B45', delay: '1.1s' },
    { x: 250, y: 26, color: '#D6B76C', delay: '0.3s' },
    { x: 320, y: 16, color: '#A51D2D', delay: '0.9s' },
    { x: 390, y: 24, color: '#176B45', delay: '1.4s' },
    { x: 460, y: 16, color: '#D6B76C', delay: '0.5s' },
    { x: 530, y: 25, color: '#A51D2D', delay: '1.2s' },
    { x: 600, y: 17, color: '#176B45', delay: '0.2s' },
    { x: 670, y: 24, color: '#D6B76C', delay: '0.8s' },
    { x: 740, y: 16, color: '#A51D2D', delay: '1.5s' },
  ];

  return (
    <svg
      viewBox="0 0 780 38"
      className={cn('pointer-events-none w-full select-none', className)}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M0 10 Q195 34 390 12 T780 12"
        stroke="rgba(214, 183, 108, 0.45)"
        strokeWidth="1.5"
      />
      {bulbs.map((b, idx) => (
        <g key={idx}>
          <circle
            cx={b.x}
            cy={b.y}
            r="5"
            fill={b.color}
            className="animate-twinkle-slow"
            style={{ animationDelay: b.delay }}
          />
          <circle cx={b.x} cy={b.y - 5} r="2" fill="#17243A" />
        </g>
      ))}
    </svg>
  );
}

export function SnowflakeIcon({
  className,
  stroke = 'currentColor',
}: {
  className?: string;
  stroke?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <g stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="32" y1="4" x2="32" y2="60" />
        <line x1="7.8" y1="18" x2="56.2" y2="46" />
        <line x1="56.2" y1="18" x2="7.8" y2="46" />
        {/* Branch tips */}
        <path d="M26 11L32 17L38 11" />
        <path d="M26 53L32 47L38 53" />
        <path d="M12 25L19 24.5L17.5 17.5" />
        <path d="M52 39L45 39.5L46.5 46.5" />
        <path d="M52 25L45 24.5L46.5 17.5" />
        <path d="M12 39L19 39.5L17.5 46.5" />
        {/* Center crystal */}
        <polygon points="32,24 39,28 39,36 32,40 25,36 25,28" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export function SnowflakeBackdrop({
  variant = 'dark',
}: {
  variant?: 'dark' | 'light';
}) {
  const stroke = variant === 'dark' ? 'rgba(202, 236, 255, 0.9)' : 'rgba(27, 107, 147, 0.22)';
  const items = [
    { top: '8%', left: '4%', size: 'w-28 h-28', opacity: variant === 'dark' ? 'opacity-15' : 'opacity-50', rotate: 'rotate-12' },
    { top: '16%', right: '6%', size: 'w-36 h-36', opacity: variant === 'dark' ? 'opacity-15' : 'opacity-45', rotate: '-rotate-12' },
    { top: '52%', left: '44%', size: 'w-44 h-44', opacity: variant === 'dark' ? 'opacity-10' : 'opacity-35', rotate: 'rotate-45' },
    { bottom: '12%', left: '12%', size: 'w-20 h-20', opacity: variant === 'dark' ? 'opacity-20' : 'opacity-55', rotate: '-rotate-6' },
    { bottom: '16%', right: '14%', size: 'w-24 h-24', opacity: variant === 'dark' ? 'opacity-15' : 'opacity-50', rotate: 'rotate-12' },
    { top: '38%', left: '2%', size: 'w-14 h-14', opacity: variant === 'dark' ? 'opacity-20' : 'opacity-45', rotate: 'rotate-3' },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {variant === 'dark' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 18% 22%, rgba(135, 210, 250, 0.22), transparent 48%), radial-gradient(circle at 82% 72%, rgba(168, 226, 255, 0.16), transparent 52%)',
          }}
        />
      )}
      {items.map((item, idx) => (
        <div
          key={idx}
          className={cn('absolute', item.size, item.opacity, item.rotate)}
          style={{
            top: item.top,
            bottom: item.bottom,
            left: item.left,
            right: item.right,
          }}
        >
          <SnowflakeIcon className="h-full w-full" stroke={stroke} />
        </div>
      ))}
    </div>
  );
}

export function SnowfallOverlay({ count = 18 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        id: idx,
        left: `${(idx * 100) / count + (idx % 3) * 1.5}%`,
        size: idx % 3 === 0 ? 14 + (idx % 3) * 4 : 4 + (idx % 4) * 1.5,
        isCrystal: idx % 3 === 0,
        duration: 9 + (idx % 6) * 2.2,
        delay: (idx % 7) * 1.3,
        opacity: idx % 3 === 0 ? 0.45 + (idx % 3) * 0.14 : 0.4 + (idx % 4) * 0.12,
      })),
    [count]
  );

  if (!ENV.ENABLE_SNOW_EFFECTS) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {flakes.map((flake) =>
        flake.isCrystal ? (
          <div
            key={flake.id}
            className="absolute -top-6 text-sky-100 animate-snow-fall"
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
            }}
          >
            <SnowflakeIcon className="h-full w-full" stroke="rgba(224, 244, 255, 0.95)" />
          </div>
        ) : (
          <span
            key={flake.id}
            className="absolute -top-4 rounded-full bg-sky-100 animate-snow-fall"
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
            }}
          />
        )
      )}
    </div>
  );
}

export function FestiveConfetti({ active }: { active: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        x: (i - 14) * 22 + ((i % 3) - 1) * 14,
        y: -120 - (i % 5) * 32,
        rotate: (i * 47) % 360,
        color: ['#A51D2D', '#176B45', '#D6B76C', '#17243A'][i % 4],
      })),
    []
  );

  if (!active) return null;

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.5, rotate: 0 }}
          animate={{
            opacity: [1, 1, 0],
            x: p.x,
            y: [0, p.y, 120],
            scale: [0.6, 1.1, 0.8],
            rotate: p.rotate,
          }}
          transition={{ duration: 1.8, ease: 'easeOut' }}
          className="absolute h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: p.color }}
        />
      ))}
    </div>
  );
}
