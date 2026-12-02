'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- code repris tel quel de l'admin Daymond (QR Commerces) */

import { useState, useEffect } from 'react';
import { qrCommercesService, QrCode, QrCodeStats } from '@/lib/qrCommerces';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  non_configure: { label: 'Non configuré', color: 'text-gray-600',   bg: 'bg-gray-100',    dot: 'bg-gray-400' },
  configure:     { label: 'Configuré',     color: 'text-amber-700',  bg: 'bg-amber-100',   dot: 'bg-amber-400' },
  actif:         { label: 'Actif',         color: 'text-emerald-700',bg: 'bg-emerald-100', dot: 'bg-emerald-500' },
  desactive:     { label: 'Désactivé',     color: 'text-red-700',    bg: 'bg-red-100',     dot: 'bg-red-400' },
};

export default function QrCodesPage() {
  const [codes, setCodes] = useState<QrCode[]>([]);
  const [stats, setStats] = useState<QrCodeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedCode, setSelectedCode] = useState<QrCode | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    loadCodes();
  }, [currentPage, statusFilter]);

  async function loadStats() {
    try {
      const res = await qrCommercesService.getCodeStats();
      setStats(res.data);
    } catch (e) { /* ignore */ }
  };

  async function loadCodes(searchTerm?: string) {
    setLoading(true);
    try {
      const res = await qrCommercesService.getCodes({
        page: currentPage,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(searchTerm !== undefined ? { search: searchTerm } : search ? { search } : {}),
      });
      setCodes(res.data);
      setTotalPages(res.meta.last_page);
      setTotal(res.meta.total);
    } catch (e: any) {
      setError('Impossible de charger les QR codes');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    loadCodes(search);
  };

  const handleToggle = async (code: QrCode) => {
    if (code.status === 'non_configure' || code.status === 'configure') return;
    setTogglingId(code.id);
    try {
      const res = await qrCommercesService.toggleCodeStatus(code.id);
      setCodes(prev => prev.map(c => c.id === code.id ? res.data : c));
      setSuccessMsg(`QR ${res.data.qr_identifier} — statut mis à jour`);
      loadStats();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Erreur lors du changement de statut');
    } finally {
      setTogglingId(null);
    }
  };

  const canToggle = (code: QrCode) => code.status === 'actif' || code.status === 'desactive';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-black/10" />
        <div className="relative px-8 py-7">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">QR Codes</h1>
              <p className="text-emerald-100 text-sm mt-0.5">Gestion et suivi de tous les QR codes Ordi’Space</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { title: 'Total',           value: stats.total,         color: 'text-blue-700',    bg: 'bg-blue-100',    dot: 'bg-blue-500' },
            { title: 'Non configurés',  value: stats.non_configure, color: STATUS_CONFIG.non_configure.color, bg: STATUS_CONFIG.non_configure.bg, dot: STATUS_CONFIG.non_configure.dot },
            { title: 'Configurés',      value: stats.configure,     color: STATUS_CONFIG.configure.color,     bg: STATUS_CONFIG.configure.bg,     dot: STATUS_CONFIG.configure.dot },
            { title: 'Actifs',          value: stats.actif,         color: STATUS_CONFIG.actif.color,         bg: STATUS_CONFIG.actif.bg,         dot: STATUS_CONFIG.actif.dot },
            { title: 'Désactivés',      value: stats.desactive,     color: STATUS_CONFIG.desactive.color,     bg: STATUS_CONFIG.desactive.bg,     dot: STATUS_CONFIG.desactive.dot },
          ].map(stat => (
            <div key={stat.title} className={`${stat.bg} rounded-xl p-4 border border-white/50`}>
              <div className={`flex items-center gap-2 ${stat.color} text-xs font-medium mb-1`}>
                <span className={`w-2 h-2 rounded-full ${stat.dot}`} />
                {stat.title}
              </div>
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.value.toLocaleString('fr-FR')}</p>
            </div>
          ))}
        </div>
      )}

      {/* Total scans */}
      {stats && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700">Total scans cumulés</p>
            <p className="text-2xl font-bold text-blue-700">{stats.total_scans.toLocaleString('fr-FR')}</p>
          </div>
          <p className="ml-auto text-xs text-gray-400">Toutes les redirections comptabilisées depuis le lancement</p>
        </div>
      )}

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

      {/* Filtres + Recherche */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-48">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par identifiant QR..."
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors">
              Chercher
            </button>
          </form>
          {search && (
            <button onClick={() => { setSearch(''); setCurrentPage(1); loadCodes(''); }} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded-lg">
              Effacer
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-gray-500">Statut:</span>
          {[{ value: '', label: 'Tous' }, ...Object.entries(STATUS_CONFIG).map(([v, c]) => ({ value: v, label: c.label }))].map(opt => (
            <button
              key={opt.value}
              onClick={() => { setStatusFilter(opt.value); setCurrentPage(1); }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${statusFilter === opt.value ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {opt.label}
            </button>
          ))}
          {total > 0 && <span className="ml-auto text-xs text-gray-400">{total} résultat(s)</span>}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-32" />
                <div className="h-4 bg-gray-100 rounded w-20" />
                <div className="h-4 bg-gray-100 rounded flex-1" />
                <div className="h-4 bg-gray-100 rounded w-16" />
              </div>
            ))}
          </div>
        ) : codes.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-500 font-medium">Aucun QR code trouvé</p>
            <p className="text-gray-400 text-sm mt-1">Modifiez les filtres ou générez un lot</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Identifiant', 'Statut', 'Recruteur', 'Commerçant', 'Scans', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {codes.map(code => {
                  const sc = STATUS_CONFIG[code.status] || STATUS_CONFIG.non_configure;
                  return (
                    <tr key={code.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm font-semibold text-gray-800">{code.qr_identifier}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${sc.bg} ${sc.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                          {sc.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {code.agent ? code.agent.name : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {code.seller
                          ? `${code.seller.first_name} ${code.seller.last_name}`.trim() + (code.seller.nom_boutique ? ` · ${code.seller.nom_boutique}` : '')
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-semibold text-blue-700">{code.scan_count}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setSelectedCode(code)}
                            className="text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600"
                          >
                            Voir
                          </button>
                          {canToggle(code) && (
                            <button
                              onClick={() => handleToggle(code)}
                              disabled={togglingId === code.id}
                              className={`text-xs px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                                code.status === 'actif'
                                  ? 'border border-red-100 text-red-500 hover:bg-red-50'
                                  : 'border border-emerald-100 text-emerald-600 hover:bg-emerald-50'
                              }`}
                            >
                              {togglingId === code.id ? '...' : code.status === 'actif' ? 'Désactiver' : 'Activer'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
            ←
          </button>
          {[...Array(Math.min(totalPages, 7))].map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentPage(i + 1)}
              className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1 ? 'bg-emerald-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {i + 1}
            </button>
          ))}
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
            →
          </button>
        </div>
      )}

      {/* Modal Détails QR Code */}
      {selectedCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedCode(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900 font-mono">{selectedCode.qr_identifier}</h2>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_CONFIG[selectedCode.status]?.bg} ${STATUS_CONFIG[selectedCode.status]?.color}`}>
                  {STATUS_CONFIG[selectedCode.status]?.label}
                </span>
              </div>
              <button onClick={() => setSelectedCode(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="space-y-2.5">
              {[
                { label: 'Lot #', value: String(selectedCode.batch_id) },
                { label: 'Recruteur', value: selectedCode.agent ? `${selectedCode.agent.name} (${selectedCode.agent.phone})` : 'Non assigné' },
                { label: 'Commerçant', value: selectedCode.seller ? (`${selectedCode.seller.first_name} ${selectedCode.seller.last_name}`.trim() + (selectedCode.seller.nom_boutique ? ` · ${selectedCode.seller.nom_boutique}` : '')) : 'Non assigné' },
                { label: 'Lien affilié', value: selectedCode.affiliate_link ?? 'Non configuré' },
                { label: 'Scans totaux', value: String(selectedCode.scan_count) },
                { label: 'Créé le', value: selectedCode.created_at_fr ?? selectedCode.created_at },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-start py-2 border-b border-gray-100 last:border-0 gap-3">
                  <span className="text-sm text-gray-500 flex-shrink-0">{row.label}</span>
                  <span className="text-sm font-medium text-gray-800 text-right break-all">{row.value}</span>
                </div>
              ))}
            </div>
            <a
              href={selectedCode.public_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex items-center justify-center gap-2 w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
              Tester le lien de redirection
            </a>
          </div>
        </div>
      )}
    </div>
  );
}