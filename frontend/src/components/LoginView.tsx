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
  onToggleTheme: () => void;
  onSuccess: (user: AdminUser) => void;
}

export function LoginView({ notice, theme, onToggleTheme, onSuccess }: LoginViewProps) {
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
      className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FAFAF9] dark:bg-[#0E0D0B] dark-gold-glow text-zinc-900 dark:text-[#F6F2EA]"
    >
      {/* Left Editorial Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 relative overflow-hidden bg-[#12110F] text-zinc-100 flex-col justify-between p-10 xl:p-12 border-r border-transparent dark:border-[#2A241B]">
        <img
          src={publicAssetUrl('/assets/images/hero_gold_atelier_1797324171065.jpg')}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-25 scale-105"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#12110F]/90 via-[#12110F]/75 to-[#12110F]/95"
        />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={publicAssetUrl('/brand/logo-only.png')}
            alt="Emblem Emaspedia"
            className="w-9 h-9 object-contain"
          />
          <div>
            <span className="font-serif text-lg font-semibold tracking-tight text-white">
              Emaspedia
            </span>
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#D4AF6A]">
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
              className="w-36 h-36 object-contain drop-shadow-[0_12px_28px_rgba(180,131,44,0.25)]"
            />
          </div>

          <div className="space-y-3 max-w-md">
            <h1 className="font-serif text-3xl xl:text-[34px] font-medium leading-tight text-white text-balance">
              Kendali Penuh Harga &amp; Katalog Emas dalam Satu Dasbor
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Perbarui kurs jual dan buyback per karat secara serentak, kelola katalog perhiasan, dan pantau interaksi pelanggan secara terukur.
            </p>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5 text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF6A] shrink-0" />
              <span>Publikasi harga jual &amp; buyback dengan riwayat audit lengkap</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF6A] shrink-0" />
              <span>Analitik klik navigasi, cek harga, dan konversi WhatsApp</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF6A] shrink-0" />
              <span>Sesi terenkripsi HttpOnly khusus administrator terverifikasi</span>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center justify-between text-[11px] text-zinc-400">
          <span>Emaspedia · Buyback Emas &amp; Logam Mulia</span>
          <span className="font-mono text-[#D4AF6A]/80">Portal Admin</span>
        </div>
      </aside>

      {/* Right Login Form Panel */}
      <main className="lg:col-span-7 xl:col-span-7 relative flex items-center justify-center p-6 sm:p-10">
        <div className="absolute top-5 right-5 sm:top-7 sm:right-8 z-20">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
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
              className="w-28 h-28 object-contain drop-shadow-[0_10px_24px_rgba(180,131,44,0.2)]"
            />
          </div>

          <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] dark:border-t-[#D4AF6A]/45 rounded-2xl p-7 sm:p-8 shadow-xs dark:shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
            <div className="flex items-center gap-3 pb-6 border-b border-zinc-100 dark:border-[#241F17]">
              <div className="w-11 h-11 rounded-xl bg-[#FBF8F1] dark:bg-[#1F1B14] border border-[#E6D2A8]/70 dark:border-[#D4AF6A]/30 flex items-center justify-center shrink-0">
                <img
                  src={publicAssetUrl('/brand/logo-only.png')}
                  alt="Emblem Emaspedia"
                  className="w-7 h-7 object-contain"
                />
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA]">
                  Masuk Panel Admin
                </h2>
                <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
                  Gunakan akun administrator Emaspedia Anda
                </p>
              </div>
            </div>

            {notice && !errorMsg && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 px-3.5 py-2.5 bg-[#FBF8F1] dark:bg-[#211C13] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 rounded-lg text-xs text-[#785315] dark:text-[#E5C478]"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#966A1E] dark:text-[#D4AF6A]" />
                <span>{notice}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 px-3.5 py-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/35 rounded-lg text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5"
                >
                  Email Administrator
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 dark:text-[#8E8475] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@emaspedia.id"
                    className="w-full h-10 pl-10 pr-3.5 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 dark:focus:ring-[#D4AF6A]/25 focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 dark:text-[#8E8475] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-10 pl-10 pr-10 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 dark:focus:ring-[#D4AF6A]/25 focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#E5C478] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-[#A89F91] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-zinc-300 dark:border-[#3A3124] accent-[#966A1E] dark:accent-[#D4AF6A]"
                  />
                  <span>Ingat sesi saya (7 hari)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 mt-2 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed text-white bg-zinc-900 hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/30 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold dark:hover:from-[#EED394] dark:hover:to-[#C8983E] dark:shadow-[0_2px_14px_rgba(212,175,106,0.22)]"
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

            <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-[#241F17] flex items-center justify-between text-[11px] text-zinc-500 dark:text-[#787063]">
              <span>Akses terbatas · Khusus Admin</span>
              <span className="font-mono text-zinc-400 dark:text-[#D4AF6A]/70">Emaspedia v1</span>
            </div>
          </div>
        </motion.div>
      </main>
    </motion.div>
  );
}
