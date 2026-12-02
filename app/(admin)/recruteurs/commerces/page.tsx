'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- code repris tel quel de l'admin Daymond (QR Commerces) */

import { useState, useEffect, lazy, Suspense } from 'react';
import { qrCommercesService, Commerce, CommerceStats } from '@/lib/qrCommerces';

const CommerceMap = lazy(() => import('@/components/recruteurs/CommerceMap'));

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  actif:     { label: 'Actif',     color: 'text-emerald-700', bg: 'bg-emerald-100', dot: 'bg-emerald-500' },
  inactif:   { label: 'Inactif',   color: 'text-gray-600',   bg: 'bg-gray-100',    dot: 'bg-gray-400' },
  suspendu:  { label: 'Suspendu',  color: 'text-red-700',    bg: 'bg-red-100',     dot: 'bg-red-400' },
};

const ACTIVITY_LABELS: Record<string, string> = {
  alimentation:       'Alimentation',
  restauration:       'Restauration',
  pharmacie:          'Pharmacie',
  electronique:       'Électronique',
  vetements:          'Vêtements',
  cosmetiques:        'Cosmétiques',
  quincaillerie:      'Quincaillerie',
  telecommunication:  'Télécommunication',
  autre:              'Autre',
};

export default function QrCommercesListPage() {
  const [activeTab, setActiveTab] = useState<'liste' | 'carte'>('liste');
  const [commerces, setCommerces] = useState<Commerce[]>([]);
  const [allCommerces, setAllCommerces] = useState<Commerce[]>([]);
  const [stats, setStats] = useState<CommerceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedCommerce, setSelectedCommerce] = useState<Commerce | null>(null);
  const [photoModal, setPhotoModal] = useState<{ url: string; type: string } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => { loadStats(); loadAllForMap(); }, []);
  useEffect(() => { loadCommerces(); }, [currentPage, statusFilter]);

  async function loadStats() {
    try {
      const res = await qrCommercesService.getCommerceStats();
      setStats(res.data);
    } catch (e) { /* ignore */ }
  };

  const loadAllForMap = async () => {
    try {
      const res = await qrCommercesService.getCommerces({ page: 1 });
      setAllCommerces(res.data);
    } catch (e) { /* ignore */ }
  };

  async function loadCommerces(searchTerm?: string) {
    setLoading(true);
    try {
      const res = await qrCommercesService.getCommerces({
        page: currentPage,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(searchTerm !== undefined ? { search: searchTerm } : search ? { search } : {}),
      });
      setCommerces(res.data);
      setTotalPages(res.meta.last_page);
      setTotal(res.meta.total);
    } catch (e: any) {
      setError('Impossible de charger les commerces');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    loadCommerces(search);
  };

  const handleToggle = async (commerce: Commerce) => {
    setTogglingId(commerce.id);
    try {
      const res = await qrCommercesService.toggleCommerceStatus(commerce.id);
      setCommerces(prev => prev.map(c => c.id === commerce.id ? res.data : c));
      setSuccessMsg(`Commerce ${res.data.name} — statut mis à jour`);
      loadStats();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Erreur lors du changement de statut');
    } finally {
      setTogglingId(null);
    }
  };

  const loadCommerceDetail = async (id: number) => {
    try {
      const res = await qrCommercesService.getCommerce(id);
      setSelectedCommerce(res.data);
    } catch (e) {
      setError('Impossible de charger les détails du commerce');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-rose-600 to-pink-700 rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-black/10" />
        <div className="relative px-8 py-7">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Commerces recrutés</h1>
              <p className="text-rose-100 text-sm mt-0.5">Réseau de commerces physiques avec QR Ordi’Space</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2 bg-gray-100 p-1 rounded-xl w-fit">
        {(['liste', 'carte'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab
                ? 'bg-white text-rose-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab === 'liste' ? '☰ Liste' : '🗺️ Carte'}
          </button>
        ))}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total commerces', value: stats.total, color: 'text-gray-700', bg: 'bg-white' },
            { label: 'Actifs', value: stats.actif, color: 'text-emerald-700', bg: 'bg-emerald-50' },
            { label: 'Inactifs', value: stats.inactif, color: 'text-gray-500', bg: 'bg-gray-50' },
            { label: 'Suspendus', value: stats.suspendu, color: 'text-red-600', bg: 'bg-red-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} border border-gray-100 rounded-xl p-4 shadow-sm`}>
              <p className="text-xs text-gray-500 font-medium mb-1">{s.label}</p>
              <p className={`text-3xl font-bold ${s.color}`}>{s.value.toLocaleString('fr-FR')}</p>
            </div>
          ))}
        </div>
      )}

      {stats && stats.total_scans > 0 && (
        <div className="bg-white border border-gray-100 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-600">Scans totaux (toutes affiches)</p>
            <p className="text-2xl font-bold text-rose-600">{stats.total_scans.toLocaleString('fr-FR')}</p>
          </div>
          <p className="ml-auto text-xs text-gray-400">Redirections vers la plateforme Ordi’Space</p>
        </div>
      )}

      {/* Carte tab */}
      {activeTab === 'carte' && (
        <Suspense fallback={
          <div className="flex items-center justify-center h-64 bg-gray-50 rounded-xl border border-gray-100">
            <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin" />
          </div>
        }>
          <CommerceMap commerces={allCommerces} />
        </Suspense>
      )}

      {activeTab === 'liste' && <>

      {/* Messages */}
      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {successMsg}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">✕</button>
        </div>
      )}

      {/* Filtres */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <div className="flex gap-3 flex-wrap">
          <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-48">
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Nom du commerce, téléphone, responsable..."
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
            />
            <button type="submit" className="px-4 py-2 bg-rose-600 text-white rounded-lg text-sm font-medium hover:bg-rose-700 transition-colors">Chercher</button>
          </form>
          {search && (
            <button onClick={() => { setSearch(''); setCurrentPage(1); loadCommerces(''); }} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded-lg">Effacer</button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-gray-500">Statut:</span>
          {[{ value: '', label: 'Tous' }, { value: 'actif', label: 'Actifs' }, { value: 'inactif', label: 'Inactifs' }, { value: 'suspendu', label: 'Suspendus' }].map(opt => (
            <button
              key={opt.value}
              onClick={() => { setStatusFilter(opt.value); setCurrentPage(1); }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${statusFilter === opt.value ? 'bg-rose-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {opt.label}
            </button>
          ))}
          {total > 0 && <span className="ml-auto text-xs text-gray-400">{total} commerce(s)</span>}
        </div>
      </div>

      {/* Grid de commerces */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 animate-pulse">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 bg-gray-200 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
              <div className="h-24 bg-gray-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : commerces.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-rose-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <p className="text-gray-500 font-medium">Aucun commerce recruté</p>
          <p className="text-gray-400 text-sm mt-1">Les commerces sont recrutés par les recruteurs via la PWA</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {commerces.map(commerce => {
              const sc = STATUS_CONFIG[commerce.status] || STATUS_CONFIG.inactif;
              const facade = commerce.photos?.find(p => p.type === 'facade');
              return (
                <div key={commerce.id} className="bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                  {/* Photo façade */}
                  {facade ? (
                    <div
                      className="h-36 bg-gray-100 cursor-pointer overflow-hidden"
                      onClick={() => setPhotoModal({ url: facade.url, type: 'Façade' })}
                    >
                      <img
                        src={facade.url}
                        alt={commerce.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="h-36 bg-gradient-to-br from-gray-100 to-gray-50 flex items-center justify-center">
                      <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                  )}

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900 truncate">{commerce.name}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{ACTIVITY_LABELS[commerce.activity] ?? commerce.activity}</p>
                      </div>
                      {/* Toggle déplacé ici — style discret */}
                      <button
                        onClick={() => handleToggle(commerce)}
                        disabled={togglingId === commerce.id}
                        className={`flex-shrink-0 text-xs px-2 py-1 rounded-lg border transition-colors disabled:opacity-40 ${
                          commerce.status === 'actif'
                            ? 'border-gray-200 text-gray-400 hover:border-red-200 hover:text-red-400'
                            : 'border-emerald-100 text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {togglingId === commerce.id ? '…' : commerce.status === 'actif' ? 'Suspendre' : 'Activer'}
                      </button>
                    </div>

                    <div className="space-y-1 text-xs text-gray-500">
                      <p className="flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                        {commerce.manager_name}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                        {commerce.phone}
                      </p>
                      {commerce.qr_code && (
                        <p className="flex items-center gap-1.5 font-mono text-blue-600">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" /></svg>
                          {commerce.qr_code.qr_identifier}
                        </p>
                      )}
                    </div>

                    {/* Métriques scans */}
                    {commerce.qr_code && (
                      <div className="mt-3 flex items-center gap-1.5 text-xs bg-blue-50 text-blue-700 px-2.5 py-1.5 rounded-lg">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        {commerce.qr_code.scan_count} scan(s)
                      </div>
                    )}

                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => loadCommerceDetail(commerce.id)}
                        className="flex-1 text-xs font-medium px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-700"
                      >
                        Voir détails
                      </button>
                      {/* Badge statut déplacé ici */}
                      <span className={`text-xs px-2.5 py-1.5 rounded-lg font-medium flex-shrink-0 ${sc.bg} ${sc.color}`}>
                        {sc.label}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center gap-2">
              <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40">←</button>
              {[...Array(Math.min(totalPages, 7))].map((_, i) => (
                <button key={i} onClick={() => setCurrentPage(i + 1)} className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1 ? 'bg-rose-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{i + 1}</button>
              ))}
              <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40">→</button>
            </div>
          )}
        </>
      )}

      {/* Modal Détails Commerce */}
      {selectedCommerce && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedCommerce(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white rounded-t-2xl">
              <h2 className="text-lg font-semibold text-gray-900">{selectedCommerce.name}</h2>
              <button onClick={() => setSelectedCommerce(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 space-y-5">
              {/* Photos */}
              {selectedCommerce.photos && selectedCommerce.photos.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-gray-700 mb-2">Photos du commerce</p>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedCommerce.photos.map(photo => (
                      <div
                        key={photo.id}
                        className="relative rounded-xl overflow-hidden cursor-pointer group"
                        onClick={() => setPhotoModal({ url: photo.url, type: photo.type === 'facade' ? 'Façade' : 'Intérieur' })}
                      >
                        <img src={photo.url} alt={photo.type} className="w-full h-28 object-cover" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-end">
                          <span className="w-full text-center text-xs text-white bg-black/40 py-1 translate-y-full group-hover:translate-y-0 transition-transform">
                            {photo.type === 'facade' ? 'Façade' : 'Intérieur'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Infos */}
              <div className="space-y-2">
                {[
                  { label: 'Activité', value: ACTIVITY_LABELS[selectedCommerce.activity] ?? selectedCommerce.activity },
                  { label: 'Responsable', value: selectedCommerce.manager_name },
                  { label: 'Téléphone', value: selectedCommerce.phone },
                  { label: 'Commerçant (code de parrainage)', value: selectedCommerce.seller ? (`${selectedCommerce.seller.first_name} ${selectedCommerce.seller.last_name}`.trim() + (selectedCommerce.seller.nom_boutique ? ` · ${selectedCommerce.seller.nom_boutique}` : '')) : 'N/A' },
                  { label: 'Recruteur', value: selectedCommerce.agent ? `${selectedCommerce.agent.name} (${selectedCommerce.agent.phone})` : 'N/A' },
                  { label: 'QR Code', value: selectedCommerce.qr_code?.qr_identifier ?? 'N/A' },
                  { label: 'Scans QR', value: String(selectedCommerce.qr_code?.scan_count ?? 0) },
                  { label: 'Recruté le', value: selectedCommerce.created_at_fr ?? selectedCommerce.created_at },
                ].map(row => (
                  <div key={row.label} className="flex justify-between py-2 border-b border-gray-100 last:border-0">
                    <span className="text-sm text-gray-500">{row.label}</span>
                    <span className="text-sm font-medium text-gray-800 text-right">{row.value}</span>
                  </div>
                ))}
              </div>

              {/* Localisation GPS */}
              {selectedCommerce.latitude && selectedCommerce.longitude ? (
                <div className="bg-gray-50 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                      <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                      </svg>
                      Localisation GPS
                    </div>
                    <a
                      href={`https://www.google.com/maps?q=${selectedCommerce.latitude},${selectedCommerce.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                    >
                      Voir sur Maps
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                    </a>
                  </div>
                  <p className="text-xs text-gray-500 font-mono">
                    {selectedCommerce.latitude.toFixed(6)}, {selectedCommerce.longitude.toFixed(6)}
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-gray-400 bg-gray-50 rounded-xl p-3">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                  GPS non disponible pour ce commerce
                </div>
              )}

              {/* Statut + toggle — positions échangées */}
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                {/* Toggle discret à gauche */}
                <button
                  onClick={() => handleToggle(selectedCommerce)}
                  disabled={togglingId === selectedCommerce.id}
                  className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors disabled:opacity-50 ${
                    selectedCommerce.status === 'actif'
                      ? 'border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-500 hover:bg-red-50'
                      : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                  }`}
                >
                  {selectedCommerce.status === 'actif' ? 'Suspendre' : 'Activer'}
                </button>
                {/* Badge statut à droite */}
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${STATUS_CONFIG[selectedCommerce.status]?.bg}`}>
                  <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[selectedCommerce.status]?.dot}`} />
                  <span className={`text-sm font-semibold ${STATUS_CONFIG[selectedCommerce.status]?.color}`}>
                    {STATUS_CONFIG[selectedCommerce.status]?.label}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Photo plein écran */}
      {photoModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4" onClick={() => setPhotoModal(null)}>
          <div className="relative max-w-2xl w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setPhotoModal(null)} className="absolute -top-10 right-0 text-white/70 hover:text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <img src={photoModal.url} alt={photoModal.type} className="w-full rounded-xl max-h-[80vh] object-contain" />
            <p className="text-center text-white/70 text-sm mt-3">{photoModal.type}</p>
          </div>
        </div>
      )}

      </> /* end liste tab */}
    </div>
  );
}