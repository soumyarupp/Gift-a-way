import { useMemo } from 'react';
import { motion } from 'framer-motion';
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
