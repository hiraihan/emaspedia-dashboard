import { motion } from 'motion/react';
import { publicAssetUrl } from '../utils/assets';

interface SplashScreenProps {
  statusText?: string;
}

export function SplashScreen({ statusText = 'Memverifikasi sesi administrator...' }: SplashScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center text-splash-fg overflow-hidden select-none px-6"
      style={{ backgroundColor: 'var(--theme-splash-bg)' }}
      role="status"
      aria-live="polite"
      aria-label="Memuat Emaspedia Admin Suite"
    >
      {/* Subtle radial ambiance tuned to the active theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'var(--theme-splash-glow)' }}
      />

      {/* Architectural hairline frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-5 sm:inset-8 border rounded-2xl"
        style={{ borderColor: 'var(--theme-splash-border)' }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        {/* Brand lockup with gentle entrance + sheen sweep */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative p-2"
        >
          <div className="relative overflow-hidden rounded-2xl">
            <img
              src={publicAssetUrl('/brand/logo-emaspedia.png')}
              alt="Logo Emaspedia — Buyback Emas & Logam Mulia"
              className="w-44 h-44 sm:w-52 sm:h-52 object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.35)]"
            />
            <motion.div
              aria-hidden="true"
              initial={{ x: '-130%' }}
              animate={{ x: '160%' }}
              transition={{ duration: 1.25, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
            />
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="mt-3 text-[11px] font-medium uppercase tracking-[0.26em]"
          style={{ color: 'var(--theme-splash-accent)' }}
        >
          Admin Control Suite
        </motion.p>

        {/* Minimal shimmer progress bar */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.3 }}
          className="mt-6 w-52 space-y-2.5"
        >
          <div
            className="h-[2px] w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--theme-splash-track)' }}
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              transition={{ repeat: Infinity, duration: 1.15, ease: 'easeInOut' }}
              className="h-full w-1/2 rounded-full"
              style={{
                background:
                  'linear-gradient(to right, transparent, var(--theme-splash-accent), transparent)',
              }}
            />
          </div>
          <p className="text-xs text-splash-fg/80 tracking-wide">{statusText}</p>
        </motion.div>
      </div>
    </motion.div>
  );
}
