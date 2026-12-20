import { useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import type { AdminUser, LoginPayload } from '../types/dashboard';
import type { ThemeMode } from '../hooks/useTheme';
import { login } from '../services/api';
import { publicAssetUrl } from '../utils/assets';
import { ThemeToggle } from './ThemeToggle';

interface LoginViewProps {
  notice?: string | null;
  theme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  onSuccess: (user: AdminUser) => void;
}

export function LoginView({ notice, theme, onSelectTheme, onSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const payload: LoginPayload = {
        email: email.trim(),
        password,
        rememberMe,
      };
      const res = await login(payload);
      onSuccess(res.user);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal masuk. Periksa email dan kata sandi Anda.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-canvas theme-glow text-fg"
    >
      {/* Left Editorial Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 relative overflow-hidden bg-brand-panel text-brand-panel-fg flex-col justify-between p-10 xl:p-12 border-r border-brand-panel-edge">
        <img
          src={publicAssetUrl('/assets/images/hero_gold_atelier_1797324171065.jpg')}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-25 scale-105"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, var(--theme-brand-panel-from), var(--theme-brand-panel-via), var(--theme-brand-panel-to))',
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={publicAssetUrl('/brand/logo-only.png')}
            alt="Emblem Emaspedia"
            className="w-9 h-9 object-contain"
          />
          <div>
            <span className="font-serif text-lg font-semibold tracking-tight text-brand-panel-fg">
              Emaspedia
            </span>
            <span
              className="block text-[10px] uppercase tracking-[0.22em]"
              style={{ color: 'var(--theme-brand-panel-accent)' }}
            >
              Admin Suite
            </span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 my-auto py-8 space-y-6"
        >
          <div className="inline-flex justify-start">
            <img
              src={publicAssetUrl('/brand/logo-emaspedia.png')}
              alt="Logo Emaspedia — Buyback Emas & Logam Mulia"
              className="w-36 h-36 object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
            />
          </div>

          <div className="space-y-3 max-w-md">
            <h1 className="font-serif text-3xl xl:text-[34px] font-medium leading-tight text-brand-panel-fg text-balance">
              Kendali Penuh Harga &amp; Katalog Emas dalam Satu Dasbor
            </h1>
            <p className="text-sm text-brand-panel-muted leading-relaxed">
              Perbarui kurs jual dan buyback per karat secara serentak, kelola katalog perhiasan, dan pantau interaksi pelanggan secara terukur.
            </p>
          </div>

          <div className="pt-4 border-t border-brand-panel-edge space-y-2.5 text-xs text-brand-panel-muted">
            <div className="flex items-center gap-2.5">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--theme-brand-panel-accent)' }}
              />
              <span>Publikasi harga jual &amp; buyback dengan riwayat audit lengkap</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--theme-brand-panel-accent)' }}
              />
              <span>Analitik klik navigasi, cek harga, dan konversi WhatsApp</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--theme-brand-panel-accent)' }}
              />
              <span>Sesi terenkripsi HttpOnly khusus administrator terverifikasi</span>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center justify-between text-[11px] text-brand-panel-muted">
          <span>Emaspedia · Buyback Emas &amp; Logam Mulia</span>
          <span
            className="font-mono"
            style={{ color: 'var(--theme-brand-panel-accent)' }}
          >
            Portal Admin
          </span>
        </div>
      </aside>

      {/* Right Login Form Panel */}
      <main className="lg:col-span-7 xl:col-span-7 relative flex items-center justify-center p-6 sm:p-10">
        <div className="absolute top-5 right-5 sm:top-7 sm:right-8 z-20">
          <ThemeToggle theme={theme} onSelectTheme={onSelectTheme} align="right" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[420px]"
        >
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex flex-col items-center text-center mb-8 mt-6">
            <img
              src={publicAssetUrl('/brand/logo-emaspedia.png')}
              alt="Logo Emaspedia"
              className="w-28 h-28 object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.22)]"
            />
          </div>

          <div className="bg-surface border border-edge rounded-2xl overflow-hidden card-elevated">
            <div className="h-[3px] w-full topbar-ribbon" aria-hidden="true" />
            <div className="p-7 sm:p-8">
            <div className="flex items-center gap-3 pb-6 border-b border-edge-subtle">
              <div className="w-11 h-11 rounded-xl bg-accent-soft border border-accent-border flex items-center justify-center shrink-0">
                <img
                  src={publicAssetUrl('/brand/logo-only.png')}
                  alt="Emblem Emaspedia"
                  className="w-7 h-7 object-contain"
                />
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-fg">
                  Masuk Panel Admin
                </h2>
                <p className="text-xs text-fg-muted mt-0.5">
                  Gunakan akun administrator Emaspedia Anda
                </p>
              </div>
            </div>

            {notice && !errorMsg && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 px-3.5 py-2.5 bg-accent-soft border border-accent-border rounded-lg text-xs text-accent-ink"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                <span>{notice}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 px-3.5 py-2.5 bg-danger-soft border border-danger-border rounded-lg text-xs text-danger"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-fg-secondary mb-1.5"
                >
                  Email Administrator
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-fg-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@emaspedia.id"
                    className="w-full h-10 pl-10 pr-3.5 text-sm bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-ring-accent/25 focus:border-ring-accent"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-fg-secondary mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-fg-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-10 pl-10 pr-10 text-sm bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-ring-accent/25 focus:border-ring-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-fg-faint hover:text-accent transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-fg-muted cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-edge-strong accent-[var(--theme-accent-solid)]"
                  />
                  <span>Ingat sesi saya (7 hari)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-cta w-full h-10 mt-2 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-ring-accent/30"
              >
                {isSubmitting ? (
                  <span>Memverifikasi...</span>
                ) : (
                  <>
                    <span>Masuk ke Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-edge-subtle flex items-center justify-between text-[11px] text-fg-faint">
              <span>Akses terbatas · Khusus Admin</span>
              <span className="font-mono text-secondary-ink">Emaspedia v1</span>
            </div>
            </div>
          </div>
        </motion.div>
      </main>
    </motion.div>
  );
}
