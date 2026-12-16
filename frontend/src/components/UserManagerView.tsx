import { useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import type { AdminUser, CreateUserPayload, PatchUserPayload } from '../types/dashboard';

interface UserManagerViewProps {
  users: AdminUser[];
  currentUserId: string;
  isLoading: boolean;
  onCreateUser: (payload: CreateUserPayload) => Promise<AdminUser>;
  onPatchUser: (id: string, payload: PatchUserPayload) => Promise<AdminUser>;
  onDeleteUser: (id: string) => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function UserManagerView({
  users,
  currentUserId,
  isLoading,
  onCreateUser,
  onPatchUser,
  onDeleteUser,
}: UserManagerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    password: '',
  });

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    password: '',
    isActive: true,
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.isActive).length;
    const sessions = users.reduce((sum, u) => sum + (u.activeSessionsCount || 0), 0);
    return { total, active, sessions };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const activeAdminCount = stats.active;

  const openEditModal = (user: AdminUser) => {
    setEditingUser(user);
    setShowEditPassword(false);
    setEditForm({
      name: user.name,
      email: user.email,
      password: '',
      isActive: user.isActive,
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const created = await onCreateUser({
        name: addForm.name.trim(),
        email: addForm.email.trim(),
        password: addForm.password,
        role: 'admin',
      });
      setShowAddModal(false);
      setAddForm({ name: '', email: '', password: '' });
      setShowAddPassword(false);
      showToast(`Akun admin "${created.name}" berhasil dibuat.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsSubmitting(true);
    try {
      const payload: PatchUserPayload = {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
      };
      if (editingUser.id !== currentUserId) {
        payload.isActive = editForm.isActive;
      }
      if (editForm.password.trim()) {
        payload.password = editForm.password;
      }
      const updated = await onPatchUser(editingUser.id, payload);
      setEditingUser(null);
      showToast(`Data admin "${updated.name}" berhasil diperbarui.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: AdminUser) => {
    setIsSubmitting(true);
    try {
      const updated = await onPatchUser(user.id, { isActive: !user.isActive });
      showToast(
        `Akun "${updated.name}" ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    if (!window.confirm(`Hapus akun admin "${user.name}" (${user.email})?`)) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onDeleteUser(user.id);
      showToast(`Akun admin "${user.name}" telah dihapus.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-[#2A241B]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA]">
            Kelola User Admin
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A89F91]">
            Tambah, kelola status aktif, dan atur ulang kata sandi akun administrator dashboard Emaspedia.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddForm({ name: '', email: '', password: '' });
            setShowAddPassword(false);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 self-start lg:self-auto text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold dark:hover:from-[#EED394] dark:hover:to-[#C8983E] dark:shadow-[0_2px_12px_rgba(212,175,106,0.2)]"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Admin
        </button>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 bg-[#FBF8F1] dark:bg-[#211C13] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 rounded-lg text-sm text-zinc-900 dark:text-[#F6F2EA]"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-[#966A1E] dark:text-[#E5C478]" />
            {toastMsg}
          </span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-zinc-500 dark:text-[#A89F91] hover:text-zinc-800 dark:hover:text-[#F6F2EA]"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3-Column KPI Strip */}
      <section
        aria-label="Ringkasan Akun Admin"
        className="grid grid-cols-1 sm:grid-cols-3 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-[#241F17]"
      >
        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Total Akun Admin</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA] font-mono tabular-nums">
            {stats.total}
          </p>
          <p className="mt-2 text-xs text-zinc-500 dark:text-[#8E8475]">Seluruh akses berstatus Admin penuh</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Admin Aktif</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
            {stats.active}
          </p>
          <p className="mt-2 text-xs text-zinc-500 dark:text-[#8E8475]">Dapat masuk dan mengelola konten</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Sesi Login Aktif</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#966A1E] dark:text-[#E5C478] font-mono tabular-nums">
            {stats.sessions}
          </p>
          <p className="mt-2 text-xs text-zinc-500 dark:text-[#8E8475]">Perangkat terautentikasi saat ini</p>
        </div>
      </section>

      {/* Admin Users Table */}
      <section className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl overflow-hidden">
        <div className="p-6 pb-4 border-b border-zinc-200 dark:border-[#241F17] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">Daftar Administrator</h2>
            <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
              Akun yang dinonaktifkan atau direset kata sandinya otomatis keluar dari sesi aktifnya.
            </p>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#8E8475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau email..."
              aria-label="Cari akun admin"
              className="h-8 pl-8 pr-3 w-56 text-xs bg-zinc-50 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:bg-white dark:focus:bg-[#221E18] focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-[#241F17] bg-zinc-50/70 dark:bg-[#1A1712] text-xs font-medium text-zinc-500 dark:text-[#A89F91]">
                <th className="py-3 pl-6 pr-3">Administrator</th>
                <th className="py-3 px-3">Peran</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Login Terakhir</th>
                <th className="py-3 px-3 text-right">Sesi</th>
                <th className="py-3 pl-3 pr-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-[#221D16] text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 px-6 text-center text-sm text-zinc-500 dark:text-[#A89F91]">
                    Memuat daftar admin...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-6 text-center text-sm text-zinc-500 dark:text-[#A89F91]">
                    Tidak ada akun admin yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const isLastActive = user.isActive && activeAdminCount <= 1;
                  const disableDeactivate = isSelf || isLastActive || isSubmitting;
                  const disableDelete = isSelf || isLastActive || isSubmitting;

                  return (
                    <tr key={user.id} className="hover:bg-zinc-50/60 dark:hover:bg-[#1E1A14]">
                      <td className="py-3.5 pl-6 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#FBF8F1] dark:bg-[#241E14] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 text-[#785315] dark:text-[#E5C478] text-xs font-semibold flex items-center justify-center shrink-0">
                            {getInitials(user.name)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-zinc-900 dark:text-[#F6F2EA]">
                                {user.name}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 text-[10px] font-medium bg-[#FBF8F1] dark:bg-[#252015] text-[#966A1E] dark:text-[#E5C478] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 rounded">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-mono text-zinc-500 dark:text-[#8E8475] mt-0.5">
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-zinc-100 dark:bg-[#211C14] text-zinc-800 dark:text-[#E5C478] border border-transparent dark:border-[#D4AF6A]/20 rounded-md">
                          <Shield className="w-3 h-3 text-[#966A1E] dark:text-[#D4AF6A]" />
                          Admin
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={user.isActive}
                            disabled={disableDeactivate}
                            title={
                              isSelf
                                ? 'Tidak dapat menonaktifkan akun sendiri'
                                : isLastActive
                                  ? 'Minimal harus ada satu admin aktif'
                                  : undefined
                            }
                            aria-label={`Ubah status ${user.name}`}
                            onClick={() => void handleToggleStatus(user)}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                              user.isActive
                                ? 'bg-zinc-900 dark:bg-[#D4AF6A]'
                                : 'bg-zinc-200 dark:bg-[#2E271D]'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#14110B] transition-transform ${
                                user.isActive ? 'translate-x-4.5' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-medium ${
                              user.isActive
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-zinc-400 dark:text-[#787063]'
                            }`}
                          >
                            {user.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-mono text-xs text-zinc-600 dark:text-[#A89F91]">
                        {user.lastLoginAt || 'Belum pernah'}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-zinc-700 dark:text-[#E5C478]">
                        {user.activeSessionsCount}
                      </td>

                      <td className="py-3.5 pl-3 pr-6 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(user)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium text-zinc-700 dark:text-[#E5C478] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#D4AF6A]/25 rounded-md hover:bg-zinc-50 dark:hover:bg-[#262118] hover:text-zinc-900 dark:hover:text-[#F6F2EA] transition-colors whitespace-nowrap"
                          >
                            <KeyRound className="w-3 h-3" />
                            Edit / Sandi
                          </button>
                          <button
                            type="button"
                            disabled={disableDelete}
                            onClick={() => void handleDelete(user)}
                            title={
                              isSelf
                                ? 'Tidak dapat menghapus akun sendiri'
                                : isLastActive
                                  ? 'Minimal harus ada satu admin aktif'
                                  : `Hapus ${user.name}`
                            }
                            aria-label={`Hapus ${user.name}`}
                            className="p-1.5 text-zinc-400 dark:text-[#787063] hover:text-red-600 dark:hover:text-red-400 transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Tambah Admin */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/40 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-admin-title"
        >
          <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] rounded-xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-[#241F17] flex items-center justify-between">
              <h3 id="add-admin-title" className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Tambah Akun Admin Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#F6F2EA]"
                aria-label="Tutup modal tambah admin"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreate(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Nadia Kusuma"
                  value={addForm.name}
                  onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Email Login
                </label>
                <input
                  type="email"
                  required
                  placeholder="nama@emaspedia.id"
                  value={addForm.email}
                  onChange={(e) => setAddForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Kata Sandi (minimal 8 karakter)
                </label>
                <div className="relative">
                  <input
                    type={showAddPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Minimal 8 karakter"
                    value={addForm.password}
                    onChange={(e) => setAddForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full h-9 pl-3 pr-9 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPassword((s) => !s)}
                    aria-label={showAddPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#E5C478]"
                  >
                    {showAddPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-3 py-2 bg-zinc-50 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#D4AF6A]/25 rounded-lg text-xs">
                <span className="text-zinc-600 dark:text-[#A89F91]">Peran Akses</span>
                <span className="font-semibold text-zinc-900 dark:text-[#E5C478]">
                  Admin (Akses Penuh)
                </span>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-zinc-100 dark:border-[#241F17]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-9 px-4 text-xs font-medium text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 text-xs font-medium rounded-lg text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Buat Akun Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Admin / Reset Kata Sandi */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/40 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-admin-title"
        >
          <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] rounded-xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-[#241F17] flex items-center justify-between">
              <h3 id="edit-admin-title" className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Edit &amp; Reset Kata Sandi
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#F6F2EA]"
                aria-label="Tutup modal edit admin"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEdit(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Email Login
                </label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Kata Sandi Baru (opsional)
                </label>
                <div className="relative">
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    minLength={8}
                    placeholder="Kosongkan jika tidak diubah"
                    value={editForm.password}
                    onChange={(e) => setEditForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full h-9 pl-3 pr-9 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((s) => !s)}
                    aria-label={showEditPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#E5C478]"
                  >
                    {showEditPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-[#8E8475] mt-1">
                  Mengisi kata sandi baru akan otomatis mengakhiri seluruh sesi login user ini.
                </p>
              </div>

              {editingUser.id !== currentUserId && (
                <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-[#241F17]">
                  <span className="text-xs font-medium text-zinc-700 dark:text-[#D6CEC0]">
                    Status Akun Aktif
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editForm.isActive}
                    onClick={() => setEditForm((f) => ({ ...f, isActive: !f.isActive }))}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      editForm.isActive
                        ? 'bg-zinc-900 dark:bg-[#D4AF6A]'
                        : 'bg-zinc-200 dark:bg-[#2E271D]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#14110B] transition-transform ${
                        editForm.isActive ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-zinc-100 dark:border-[#241F17]">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="h-9 px-4 text-xs font-medium text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 text-xs font-medium rounded-lg text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
