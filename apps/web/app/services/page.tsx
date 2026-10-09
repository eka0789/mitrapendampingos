'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldCheck,
  Plus,
  Edit3,
  Trash2,
  Search,
  Sparkles,
  Clock,
  FileText,
  Check,
  X,
  AlertCircle,
  Send,
  Loader2,
  RefreshCw,
  BookOpen,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { apiFetch, getMyProfile, isAdminProfile, MyProfile } from '@/lib/api';
import { getUserRole, hasPermission } from '@/lib/permissions';
import { Service } from '@mitraos/shared';
import { formatIDR } from '@/lib/format';

interface ServiceCategory {
  id: string;
  name: string;
}

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('SEMUA');
  const [expandedSopId, setExpandedSopId] = useState<string | null>(null);

  // Notification message
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal Add / Edit Service
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    new_category_name: '',
    price: 0,
    process_estimate: '',
    description: '',
    sop: '',
    required_documents: [] as string[],
    docInput: '',
    is_active: true,
  });

  // Modal Delete Confirmation
  const [itemToDelete, setItemToDelete] = useState<Service | null>(null);

  // Role check: Admin, Organization Admin, Platform Admin, or Manager
  const canManage = useMemo(() => {
    if (!profile) return false;
    if (isAdminProfile(profile)) return true;
    const role = getUserRole(profile);
    if (role && ['admin', 'organization_admin', 'platform_admin', 'manager'].includes(role)) return true;
    return hasPermission(role, 'services.manage');
  }, [profile]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, srvRes, catRes] = await Promise.all([
        getMyProfile().catch(() => null),
        apiFetch<Service[]>('/services?include_inactive=true').catch(() => ({ data: [] })),
        apiFetch<ServiceCategory[]>('/services/categories').catch(() => ({ data: [] })),
      ]);

      if (prof) setProfile(prof);
      setServices(srvRes.data ?? []);
      setCategories(catRes.data ?? []);
    } catch {
      setErrorMessage('Gagal memuat data layanan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered Services
  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      const matchesSearch =
        search.trim() === '' ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        (s.description ?? '').toLowerCase().includes(search.toLowerCase()) ||
        (s.service_categories?.name ?? '').toLowerCase().includes(search.toLowerCase());

      const catName = s.service_categories?.name || 'Lainnya';
      const matchesCategory =
        selectedCategory === 'SEMUA' ||
        catName.toLowerCase() === selectedCategory.toLowerCase();

      return matchesSearch && matchesCategory;
    });
  }, [services, search, selectedCategory]);

  // Unique Category names for filter chips
  const categoryNames = useMemo(() => {
    const list = new Set<string>();
    services.forEach((s) => {
      const cat = s.service_categories?.name?.trim();
      if (cat) list.add(cat);
    });
    categories.forEach((c) => {
      if (c.name?.trim()) list.add(c.name.trim());
    });
    return ['SEMUA', ...Array.from(list)];
  }, [services, categories]);

  function handleOpenCreateModal() {
    setEditingService(null);
    setFormData({
      name: '',
      category_id: categories.length > 0 ? categories[0].id : '',
      new_category_name: '',
      price: 0,
      process_estimate: '1-3 Hari Kerja',
      description: '',
      sop: '',
      required_documents: ['KTP Pemilik', 'NIB'],
      docInput: '',
      is_active: true,
    });
    setErrorMessage(null);
    setShowModal(true);
  }

  function handleOpenEditModal(service: Service) {
    setEditingService(service);
    const docs = Array.isArray(service.required_documents) ? service.required_documents : [];
    setFormData({
      name: service.name,
      category_id: service.category_id || '',
      new_category_name: '',
      price: typeof service.price === 'number' ? service.price : parseFloat(String(service.price)) || 0,
      process_estimate: service.process_estimate || '',
      description: service.description || '',
      sop: service.sop || '',
      required_documents: docs,
      docInput: '',
      is_active: service.is_active,
    });
    setErrorMessage(null);
    setShowModal(true);
  }

  function handleAddDocumentTag() {
    const val = formData.docInput.trim();
    if (!val) return;
    if (!formData.required_documents.includes(val)) {
      setFormData((prev) => ({
        ...prev,
        required_documents: [...prev.required_documents, val],
        docInput: '',
      }));
    } else {
      setFormData((prev) => ({ ...prev, docInput: '' }));
    }
  }

  function handleRemoveDocumentTag(tag: string) {
    setFormData((prev) => ({
      ...prev,
      required_documents: prev.required_documents.filter((t) => t !== tag),
    }));
  }

  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.name.trim()) {
      setErrorMessage('Nama layanan wajib diisi.');
      return;
    }

    setActionLoading(true);
    setErrorMessage(null);
    try {
      const payload: Record<string, unknown> = {
        name: formData.name.trim(),
        price: Number(formData.price) || 0,
        process_estimate: formData.process_estimate.trim() || null,
        description: formData.description.trim() || null,
        sop: formData.sop.trim() || null,
        required_documents: formData.required_documents,
        is_active: formData.is_active,
      };

      if (formData.new_category_name.trim()) {
        payload.new_category_name = formData.new_category_name.trim();
      } else if (formData.category_id) {
        payload.category_id = formData.category_id;
      }

      if (editingService) {
        const res = await apiFetch<Service>(`/services/${editingService.id}`, {
          method: 'PATCH',
          body: payload,
        });
        if (res.error) throw new Error(res.error.message);
        setInfoMessage('Layanan berhasil diperbarui.');
      } else {
        const res = await apiFetch<Service>('/services', {
          method: 'POST',
          body: payload,
        });
        if (res.error) throw new Error(res.error.message);
        setInfoMessage('Layanan baru berhasil ditambahkan.');
      }

      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menyimpan layanan.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeleteService() {
    if (!itemToDelete) return;
    setActionLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch(`/services/${itemToDelete.id}`, { method: 'DELETE' });
      if (res.error) throw new Error(res.error.message);
      setInfoMessage(`Layanan "${itemToDelete.name}" berhasil dihapus.`);
      setItemToDelete(null);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus layanan.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSeedDefaults() {
    setActionLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ createdCount: number }>('/services/seed-defaults', {
        method: 'POST',
        body: {},
      });
      if (res.error) throw new Error(res.error.message);
      setInfoMessage('Berhasil memuat paket template layanan standar UMKM!');
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal memuat template layanan.');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Kembali ke Beranda"
              className="btn-ghost p-2 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                  Katalog Layanan Pendampingan
                </h1>
                {canManage && (
                  <span className="rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                    Mode Kelola
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                Katalog layanan resmi yang dapat dipilih dan diajukan pada alur Pipeline UMKM.
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <Link
              href="/pipeline"
              className="btn-ghost hidden sm:flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              title="Buka Halaman Pipeline"
            >
              <Layers className="h-4 w-4" />
              <span>Lihat Pipeline</span>
            </Link>

            {canManage && (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="btn-primary flex items-center gap-1.5 text-xs md:text-sm shadow-sm"
                title="Tambah Layanan Baru"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Layanan</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-6 pb-28">
        {/* Banner Alert Messages */}
        {infoMessage && (
          <div className="mb-4 flex items-center justify-between rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-xs md:text-sm text-[var(--color-success)]">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 flex-shrink-0" />
              <span>{infoMessage}</span>
            </div>
            <button
              onClick={() => setInfoMessage(null)}
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-4 flex items-center justify-between rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-xs md:text-sm text-[var(--color-danger)]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Search & Category Filter Bar */}
        <div className="mb-6 space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
            <input
              type="text"
              placeholder="Cari nama layanan, kategori, atau dokumen persyaratan…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5 pl-10 pr-4 text-sm text-[var(--color-ink)] placeholder-[var(--color-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Chips */}
          <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-1">
            {categoryNames.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[var(--color-primary)] text-white shadow-sm'
                    : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--color-muted)]">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
            <p className="mt-3 text-sm">Memuat katalog layanan…</p>
          </div>
        )}

        {/* Empty State: Belum Ada Layanan */}
        {!loading && services.length === 0 && (
          <div className="card my-6 border-dashed border-2 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[var(--color-ink)] md:text-lg">
              Katalog Layanan Masih Kosong
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs md:text-sm text-[var(--color-muted)] leading-relaxed">
              Saat ini belum ada layanan yang terdaftar. Tambahkan layanan agar dapat dipilih ketika mengajukan permintaan pendampingan UMKM di menu Pipeline.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="btn-primary flex items-center gap-2 text-sm shadow-sm"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Layanan Baru</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSeedDefaults}
                    disabled={actionLoading}
                    className="btn-outline flex items-center gap-2 text-sm"
                    title="Gunakan Paket Layanan Rekomendasi (NIB, Halal, PIRT, Desain, dll)"
                  >
                    {actionLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
                    )}
                    <span>Gunakan Template Layanan Standar</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Services List / Grid */}
        {!loading && services.length > 0 && filteredServices.length === 0 && (
          <div className="card py-12 text-center">
            <Search className="mx-auto h-8 w-8 text-[var(--color-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--color-ink)]">
              Tidak ada layanan yang sesuai dengan pencarian.
            </p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Coba gunakan kata kunci pencarian yang lain atau pilih kategori &ldquo;SEMUA&rdquo;.
            </p>
          </div>
        )}

        {!loading && filteredServices.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
            {filteredServices.map((s) => {
              const categoryName = s.service_categories?.name || 'Lainnya';
              const reqDocs = Array.isArray(s.required_documents) ? s.required_documents : [];
              const isExpanded = expandedSopId === s.id;

              return (
                <div
                  key={s.id}
                  className={`card flex flex-col justify-between border transition-all duration-200 hover:shadow-md ${
                    !s.is_active ? 'opacity-70 bg-gray-50/50' : 'hover:border-[var(--color-primary)]'
                  }`}
                >
                  <div>
                    {/* Header Card: Category & Status */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-primary)]">
                        {categoryName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {!s.is_active && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            Nonaktif
                          </span>
                        )}
                        {canManage && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(s)}
                              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
                              title="Ubah Layanan"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setItemToDelete(s)}
                              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                              title="Hapus Layanan"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Title & Price */}
                    <div className="mt-3 flex items-start justify-between gap-3">
                      <h2 className="text-sm font-bold text-[var(--color-ink)] leading-snug">
                        {s.name}
                      </h2>
                      <span className="flex-shrink-0 text-sm font-bold text-[var(--color-primary)]">
                        {formatIDR(s.price)}
                      </span>
                    </div>

                    {/* Process Estimate */}
                    {s.process_estimate && (
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[var(--color-muted)]">
                        <Clock className="h-3 w-3 text-[var(--color-primary)]" />
                        <span>Estimasi: {s.process_estimate}</span>
                      </div>
                    )}

                    {/* Description */}
                    <p className="mt-2 text-xs leading-relaxed text-[var(--color-muted)] line-clamp-2">
                      {s.description || 'Layanan pendampingan profesional untuk pelaku usaha UMKM.'}
                    </p>

                    {/* Required Documents Tags */}
                    {reqDocs.length > 0 && (
                      <div className="mt-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                          Dokumen Persyaratan:
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {reqDocs.map((doc, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded bg-[var(--color-bg)] px-1.5 py-0.5 text-[10px] text-[var(--color-ink)] border border-[var(--color-border)]"
                            >
                              <FileText className="h-2.5 w-2.5 text-[var(--color-muted)]" />
                              <span>{doc}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* SOP Dropdown / Accordion */}
                    {s.sop && (
                      <div className="mt-3 rounded-lg border border-[var(--color-border)]/70 bg-[var(--color-surface)]/60 p-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setExpandedSopId(isExpanded ? null : s.id)}
                          className="flex w-full items-center justify-between font-medium text-[var(--color-ink)]"
                        >
                          <span className="flex items-center gap-1.5 text-[11px] font-semibold">
                            <BookOpen className="h-3 w-3 text-[var(--color-primary)]" />
                            Prosedur & SOP Layanan
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3 text-[var(--color-muted)]" />
                          ) : (
                            <ChevronDown className="h-3 w-3 text-[var(--color-muted)]" />
                          )}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 border-t border-[var(--color-border)] pt-2 text-[11px] text-[var(--color-muted)] whitespace-pre-line leading-relaxed">
                            {s.sop}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Action Footer */}
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
                    <Link
                      href={`/umkm/request?service=${s.id}`}
                      className="btn-primary flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-semibold shadow-sm"
                      title="Ajukan Layanan ini untuk UMKM"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Ajukan untuk UMKM</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Helper Banner */}
        {!loading && services.length > 0 && canManage && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs md:text-sm font-semibold text-[var(--color-ink)]">
                  Ingin menambahkan paket layanan pendampingan lainnya?
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Anda dapat memuat paket standar OSS, Halal, P-IRT, SIAPIK atau membuat layanan baru kapan saja.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSeedDefaults}
                disabled={actionLoading}
                className="btn-outline flex items-center gap-1.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${actionLoading ? 'animate-spin' : ''}`} />
                <span>Muat Template Standar</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="btn-primary flex items-center gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Layanan</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Modal: Tambah / Ubah Layanan */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[var(--color-surface)] shadow-2xl border border-[var(--color-border)]">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h2 className="text-sm md:text-base font-bold text-[var(--color-ink)]">
                  {editingService ? 'Ubah Informasi Layanan' : 'Tambah Layanan Baru'}
                </h2>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-[var(--color-muted)] hover:bg-black/5 hover:text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Nama Layanan */}
              <div>
                <label className="block text-xs font-semibold text-[var(--color-ink)]">
                  Nama Layanan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pembuatan NIB OSS RBA, Sertifikasi Halal..."
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                />
              </div>

              {/* Kategori Layanan */}
              <div>
                <label className="block text-xs font-semibold text-[var(--color-ink)]">
                  Kategori Layanan
                </label>
                <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={formData.new_category_name ? '__new__' : formData.category_id}
                    onChange={(e) => {
                      if (e.target.value === '__new__') {
                        setFormData({ ...formData, new_category_name: 'Kategori Baru' });
                      } else {
                        setFormData({ ...formData, category_id: e.target.value, new_category_name: '' });
                      }
                    }}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                  >
                    <option value="">— Pilih Kategori —</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="__new__">+ Buat Kategori Baru</option>
                  </select>

                  {formData.new_category_name !== '' && (
                    <input
                      type="text"
                      placeholder="Nama kategori baru..."
                      value={formData.new_category_name === 'Kategori Baru' ? '' : formData.new_category_name}
                      onChange={(e) => setFormData({ ...formData, new_category_name: e.target.value })}
                      className="rounded-xl border border-[var(--color-primary)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* Biaya & Estimasi Proses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink)]">
                    Biaya / Tarif Layanan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                  />
                  <p className="mt-1 text-[10px] text-[var(--color-muted)]">
                    {formatIDR(formData.price)}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink)]">
                    Estimasi Pengerjaan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 1-3 Hari Kerja"
                    value={formData.process_estimate}
                    onChange={(e) => setFormData({ ...formData, process_estimate: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                  />
                </div>
              </div>

              {/* Deskripsi Layanan */}
              <div>
                <label className="block text-xs font-semibold text-[var(--color-ink)]">
                  Deskripsi Layanan
                </label>
                <textarea
                  rows={2}
                  placeholder="Jelaskan manfaat dan cakupan layanan pendampingan ini..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                />
              </div>

              {/* Persyaratan Dokumen (Tags) */}
              <div>
                <label className="block text-xs font-semibold text-[var(--color-ink)]">
                  Dokumen Persyaratan yang Diperlukan
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    placeholder="Ketik nama dokumen (misal: KTP, NPWP, NIB)..."
                    value={formData.docInput}
                    onChange={(e) => setFormData({ ...formData, docInput: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDocumentTag();
                      }
                    }}
                    className="flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDocumentTag}
                    className="btn-outline py-1.5 px-3 text-xs"
                  >
                    Tambah
                  </button>
                </div>
                {formData.required_documents.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {formData.required_documents.map((doc, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--color-bg)] border border-[var(--color-border)] px-2 py-0.5 text-xs text-[var(--color-ink)]"
                      >
                        <span>{doc}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDocumentTag(doc)}
                          className="text-[var(--color-muted)] hover:text-red-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* SOP / Prosedur */}
              <div>
                <label className="block text-xs font-semibold text-[var(--color-ink)]">
                  Ringkasan Prosedur / SOP Layanan
                </label>
                <textarea
                  rows={3}
                  placeholder="Langkah-langkah pengerjaan pendampingan layanan..."
                  value={formData.sop}
                  onChange={(e) => setFormData({ ...formData, sop: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                />
              </div>

              {/* Status Aktif */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="h-4 w-4 rounded accent-[var(--color-primary)]"
                />
                <label htmlFor="isActiveToggle" className="text-xs text-[var(--color-ink)] cursor-pointer">
                  Layanan aktif (dapat dipilih di alur Pipeline)
                </label>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-ghost py-2 px-4 text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="btn-primary flex items-center gap-2 py-2 px-5 text-xs shadow-sm"
                >
                  {actionLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{editingService ? 'Simpan Perubahan' : 'Tambah Layanan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--color-surface)] p-5 shadow-2xl border border-[var(--color-border)] text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm md:text-base font-bold text-[var(--color-ink)]">
              Hapus Layanan?
            </h3>
            <p className="mt-2 text-xs text-[var(--color-muted)] leading-relaxed">
              Apakah Anda yakin ingin menghapus layanan &ldquo;{itemToDelete.name}&rdquo;? Layanan yang memiliki riwayat permohonan akan dinonaktifkan secara aman.
            </p>

            <div className="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="btn-ghost flex-1 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteService}
                disabled={actionLoading}
                className="flex-1 rounded-xl bg-[var(--color-danger)] py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {actionLoading ? 'Menghapus…' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
