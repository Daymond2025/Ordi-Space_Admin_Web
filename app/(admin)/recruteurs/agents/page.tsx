'use client';

import { useState, useEffect } from 'react';
import { qrCommercesService, AgentTerrain, AgentStats, AgentWithdrawal } from '@/lib/qrCommerces';

type Tab = 'agents' | 'retraits';

// ─── Sous-composant : liste des agents ────────────────────────────────────────

function AgentsTab() {
  const [agents, setAgents] = useState<AgentTerrain[]>([]);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentTerrain | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => { loadStats(); }, []);
  useEffect(() => { loadAgents(); }, [currentPage, statusFilter]);

  async function loadStats() {
    try {
      const res = await qrCommercesService.getAgentStats();
      setStats(res.data);
    } catch { /* ignore */ }
  };

  async function loadAgents(searchTerm?: string) {
    setLoading(true);
    try {
      const res = await qrCommercesService.getAgents({
        page: currentPage,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(searchTerm !== undefined ? { search: searchTerm } : search ? { search } : {}),
      });
      setAgents(res.data);
      setTotalPages(res.meta.last_page);
      setTotal(res.meta.total);
    } catch {
      setError('Impossible de charger les recruteurs');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    loadAgents(search);
  };

  const handleToggle = async (agent: AgentTerrain) => {
    setTogglingId(agent.id);
    try {
      const res = await qrCommercesService.toggleAgentStatus(agent.id);
      setAgents(prev => prev.map(a => a.id === agent.id ? res.data : a));
      setSuccessMsg(`Recruteur ${res.data.name} — statut ${res.data.status === 'active' ? 'activé' : 'suspendu'}`);
      loadStats();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(err?.response?.data?.message || 'Erreur lors du changement de statut');
    } finally {
      setTogglingId(null);
    }
  };

  const loadAgentDetail = async (id: number) => {
    try {
      const res = await qrCommercesService.getAgent(id);
      setSelectedAgent(res.data);
    } catch {
      setError("Impossible de charger les détails du recruteur");
    }
  };

  const formatFcfa = (n: number) => n.toLocaleString('fr-FR') + ' FCFA';

  return (
    <div className="space-y-6">
      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total recruteurs', value: stats.total, color: 'text-gray-700', bg: 'bg-white', icon: '👥' },
            { label: 'Actifs', value: stats.active, color: 'text-emerald-700', bg: 'bg-emerald-50', icon: '✅' },
            { label: 'Suspendus', value: stats.suspended, color: 'text-red-600', bg: 'bg-red-50', icon: '🚫' },
            { label: 'Commerces recrutés', value: stats.total_commerces, color: 'text-blue-700', bg: 'bg-blue-50', icon: '🏪' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} border border-gray-100 rounded-xl p-4 shadow-sm`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-500 font-medium">{s.label}</span>
                <span className="text-lg">{s.icon}</span>
              </div>
              <p className={`text-3xl font-bold ${s.color}`}>{s.value.toLocaleString('fr-FR')}</p>
            </div>
          ))}
        </div>
      )}

      {stats && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-amber-800">Total rémunérations versées</p>
            <p className="text-2xl font-bold text-amber-700">{formatFcfa(stats.total_paid)}</p>
          </div>
        </div>
      )}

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
              placeholder="Rechercher par nom, téléphone, email..."
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors">Chercher</button>
          </form>
          {search && (
            <button onClick={() => { setSearch(''); setCurrentPage(1); loadAgents(''); }} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded-lg">Effacer</button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-gray-500">Statut:</span>
          {[{ value: '', label: 'Tous' }, { value: 'active', label: 'Actifs' }, { value: 'suspended', label: 'Suspendus' }].map(opt => (
            <button
              key={opt.value}
              onClick={() => { setStatusFilter(opt.value); setCurrentPage(1); }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${statusFilter === opt.value ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {opt.label}
            </button>
          ))}
          {total > 0 && <span className="ml-auto text-xs text-gray-400">{total} recruteur(s)</span>}
        </div>
      </div>

      {/* Table agents */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="w-10 h-10 bg-gray-200 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/4" />
                </div>
                <div className="h-6 bg-gray-200 rounded w-20" />
              </div>
            ))}
          </div>
        ) : agents.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <p className="text-gray-500 font-medium">Aucun recruteur trouvé</p>
            <p className="text-gray-400 text-sm mt-1">Les recruteurs créent leur compte eux-mêmes dans l’app Ordi’Space (espace Recruteur)</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Recruteur', 'Contact', 'Ville', 'Commerces', 'Portefeuille', 'Statut', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {agents.map(agent => (
                  <tr key={agent.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
                          {agent.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{agent.name}</p>
                          <p className="text-xs text-gray-400">#{agent.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-gray-700">{agent.phone}</p>
                      {agent.email && <p className="text-xs text-gray-400 truncate max-w-32">{agent.email}</p>}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{agent.city ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-bold text-blue-700">{agent.commerces_count ?? 0}</span>
                    </td>
                    <td className="px-4 py-3">
                      {agent.wallet ? (
                        <div>
                          <p className="text-sm font-semibold text-gray-800">{formatFcfa(agent.wallet.instant_balance + agent.wallet.weekly_balance)}</p>
                          <p className="text-xs text-gray-400">Total gagné: {formatFcfa(agent.wallet.total_earned)}</p>
                        </div>
                      ) : (
                        <span className="text-gray-300 text-sm">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${agent.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${agent.status === 'active' ? 'bg-emerald-500' : 'bg-red-400'}`} />
                        {agent.status === 'active' ? 'Actif' : 'Suspendu'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => loadAgentDetail(agent.id)} className="text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
                          Profil
                        </button>
                        <button
                          onClick={() => handleToggle(agent)}
                          disabled={togglingId === agent.id}
                          className={`text-xs px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${agent.status === 'active' ? 'border border-red-100 text-red-500 hover:bg-red-50' : 'border border-emerald-100 text-emerald-600 hover:bg-emerald-50'}`}
                        >
                          {togglingId === agent.id ? '...' : agent.status === 'active' ? 'Suspendre' : 'Activer'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40">←</button>
          {[...Array(Math.min(totalPages, 7))].map((_, i) => (
            <button key={i} onClick={() => setCurrentPage(i + 1)} className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1 ? 'bg-blue-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{i + 1}</button>
          ))}
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40">→</button>
        </div>
      )}

      {/* Modal Profil Agent */}
      {selectedAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedAgent(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white rounded-t-2xl">
              <h2 className="text-lg font-semibold text-gray-900">Profil recruteur</h2>
              <button onClick={() => setSelectedAgent(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-blue-100 text-blue-700 rounded-2xl flex items-center justify-center text-2xl font-bold">
                  {selectedAgent.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-lg font-bold text-gray-900">{selectedAgent.name}</p>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${selectedAgent.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                    {selectedAgent.status === 'active' ? 'Actif' : 'Suspendu'}
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Téléphone', value: selectedAgent.phone },
                  { label: 'Email', value: selectedAgent.email ?? 'Non renseigné' },
                  { label: 'Ville', value: selectedAgent.city ?? 'Non renseignée' },
                  { label: 'Commerces recrutés', value: String(selectedAgent.commerces_count ?? 0) },
                  { label: 'Inscrit le', value: (selectedAgent as AgentTerrain & { created_at_fr?: string }).created_at_fr ?? selectedAgent.created_at },
                ].map(row => (
                  <div key={row.label} className="flex justify-between py-2 border-b border-gray-100 last:border-0">
                    <span className="text-sm text-gray-500">{row.label}</span>
                    <span className="text-sm font-medium text-gray-800">{row.value}</span>
                  </div>
                ))}
              </div>
              {selectedAgent.wallet && (
                <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
                  <p className="text-sm font-semibold text-amber-800 mb-3">Portefeuille</p>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    {[
                      { label: 'Commission instant', value: selectedAgent.wallet.instant_balance },
                      { label: 'Bonus hebdo', value: selectedAgent.wallet.weekly_balance },
                      { label: 'Total gagné', value: selectedAgent.wallet.total_earned },
                    ].map(w => (
                      <div key={w.label}>
                        <p className="text-xs text-amber-600">{w.label}</p>
                        <p className="text-sm font-bold text-amber-800 mt-1">{w.value.toLocaleString('fr-FR')}</p>
                        <p className="text-xs text-amber-500">FCFA</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selectedAgent.current_week && (
                <div className="bg-blue-50 rounded-xl border border-blue-200 p-4">
                  <p className="text-sm font-semibold text-blue-800 mb-2">Semaine en cours</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-2xl font-bold text-blue-700">{selectedAgent.current_week.total_commerces}</p>
                      <p className="text-xs text-blue-500">commerces cette semaine</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-blue-700">{formatFcfa(selectedAgent.current_week.payment_amount)}</p>
                      <p className="text-xs text-blue-500">bonus calculé</p>
                    </div>
                  </div>
                </div>
              )}
              <button
                onClick={() => handleToggle(selectedAgent)}
                disabled={togglingId === selectedAgent.id}
                className={`w-full px-4 py-3 rounded-xl font-semibold text-sm transition-colors ${selectedAgent.status === 'active' ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-emerald-500 text-white hover:bg-emerald-600'}`}
              >
                {selectedAgent.status === 'active' ? 'Suspendre cet agent' : 'Activer cet agent'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sous-composant : retraits agents ─────────────────────────────────────────

function RetraitsTab() {
  const [withdrawals, setWithdrawals] = useState<AgentWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Modal valider
  const [validating, setValidating] = useState<AgentWithdrawal | null>(null);
  const [reference, setReference] = useState('');
  const [validating_loading, setValidatingLoading] = useState(false);

  // Modal refuser
  const [refusing, setRefusing] = useState<AgentWithdrawal | null>(null);
  const [remarque, setRemarque] = useState('');
  const [refusing_loading, setRefusingLoading] = useState(false);

  useEffect(() => { loadWithdrawals(); }, [currentPage, statusFilter]);

  async function loadWithdrawals() {
    setLoading(true);
    try {
      const res = await qrCommercesService.getAgentWithdrawals({
        page: currentPage,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setWithdrawals(res.data);
      setTotalPages(res.meta.last_page);
      setTotal(res.meta.total);
    } catch {
      setError('Impossible de charger les demandes de retrait');
    } finally {
      setLoading(false);
    }
  };

  const handleValidate = async () => {
    if (!validating || !reference.trim()) return;
    setValidatingLoading(true);
    try {
      await qrCommercesService.validateAgentWithdrawal(validating.id, reference.trim());
      setSuccessMsg(`Retrait #${validating.id} validé — ${validating.amount.toLocaleString('fr-FR')} FCFA`);
      setValidating(null);
      setReference('');
      loadWithdrawals();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(err?.response?.data?.message || 'Erreur lors de la validation');
    } finally {
      setValidatingLoading(false);
    }
  };

  const handleRefuse = async () => {
    if (!refusing || !remarque.trim()) return;
    setRefusingLoading(true);
    try {
      await qrCommercesService.refuseAgentWithdrawal(refusing.id, remarque.trim());
      setSuccessMsg(`Retrait #${refusing.id} refusé`);
      setRefusing(null);
      setRemarque('');
      loadWithdrawals();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(err?.response?.data?.message || 'Erreur lors du refus');
    } finally {
      setRefusingLoading(false);
    }
  };

  const statusBadge = (status: AgentWithdrawal['status']) => {
    const map = {
      enattente: { label: 'En attente',  cls: 'bg-amber-100 text-amber-700' },
      valide:    { label: 'Validé',       cls: 'bg-emerald-100 text-emerald-700' },
      refuse:    { label: 'Refusé',       cls: 'bg-red-100 text-red-600' },
      annule:    { label: 'Annulé',       cls: 'bg-gray-100 text-gray-500' },
    };
    const s = map[status];
    return <span className={`inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-full ${s.cls}`}>{s.label}</span>;
  };

  const formatFcfa = (n: number) => n.toLocaleString('fr-FR') + ' FCFA';

  const pendingCount = withdrawals.filter(w => w.status === 'enattente').length;

  return (
    <div className="space-y-6">
      {/* Résumé en attente */}
      {pendingCount > 0 && (
        <div className="flex items-center gap-4 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-800">{pendingCount} demande(s) en attente de traitement</p>
            <p className="text-xs text-amber-600 mt-0.5">Montant total : {formatFcfa(withdrawals.filter(w => w.status === 'enattente').reduce((s, w) => s + w.amount, 0))}</p>
          </div>
        </div>
      )}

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

      {/* Filtres statut */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-2 flex-wrap">
        <span className="text-xs font-medium text-gray-500">Statut:</span>
        {[
          { value: '',           label: 'Tous' },
          { value: 'enattente',  label: 'En attente' },
          { value: 'valide',     label: 'Validés' },
          { value: 'refuse',     label: 'Refusés' },
          { value: 'annule',     label: 'Annulés' },
        ].map(opt => (
          <button
            key={opt.value}
            onClick={() => { setStatusFilter(opt.value); setCurrentPage(1); }}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${statusFilter === opt.value ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {opt.label}
          </button>
        ))}
        {total > 0 && <span className="ml-auto text-xs text-gray-400">{total} demande(s)</span>}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="w-10 h-10 bg-gray-200 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/4" />
                </div>
                <div className="h-6 bg-gray-200 rounded w-20" />
              </div>
            ))}
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            <p className="text-gray-500 font-medium">Aucune demande de retrait</p>
            <p className="text-gray-400 text-sm mt-1">Les demandes des recruteurs apparaîtront ici</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Recruteur', 'Montant', 'Méthode / Détails', 'Statut', 'Référence', 'Date', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {withdrawals.map(w => (
                  <tr key={w.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      {w.agent ? (
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0">
                            {w.agent.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{w.agent.name}</p>
                            <p className="text-xs text-gray-400">{w.agent.phone}</p>
                          </div>
                        </div>
                      ) : <span className="text-gray-300 text-sm">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-bold text-gray-900">{formatFcfa(w.amount)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block text-xs font-medium bg-gray-100 text-gray-700 px-2 py-0.5 rounded capitalize">{w.method}</span>
                      <p className="text-xs text-gray-500 mt-0.5">{w.details}</p>
                    </td>
                    <td className="px-4 py-3">{statusBadge(w.status)}</td>
                    <td className="px-4 py-3">
                      {w.reference
                        ? <span className="text-xs font-mono text-gray-700 bg-gray-50 px-2 py-1 rounded border border-gray-200">{w.reference}</span>
                        : <span className="text-gray-300 text-sm">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{w.date}</td>
                    <td className="px-4 py-3">
                      {w.status === 'enattente' && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => { setValidating(w); setReference(''); }}
                            className="text-xs px-2.5 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors font-medium"
                          >
                            Valider
                          </button>
                          <button
                            onClick={() => { setRefusing(w); setRemarque(''); }}
                            className="text-xs px-2.5 py-1.5 bg-red-50 border border-red-200 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium"
                          >
                            Refuser
                          </button>
                        </div>
                      )}
                      {w.status === 'refuse' && w.remarque && (
                        <p className="text-xs text-red-500 italic max-w-32 truncate" title={w.remarque}>{w.remarque}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40">←</button>
          {[...Array(Math.min(totalPages, 7))].map((_, i) => (
            <button key={i} onClick={() => setCurrentPage(i + 1)} className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1 ? 'bg-blue-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{i + 1}</button>
          ))}
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40">→</button>
        </div>
      )}

      {/* Modal Valider */}
      {validating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setValidating(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Valider le retrait</h2>
              <button onClick={() => setValidating(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-emerald-700 font-medium">Recruteur</span>
                  <span className="text-emerald-900 font-semibold">{validating.agent?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-700 font-medium">Montant</span>
                  <span className="text-emerald-900 font-bold">{formatFcfa(validating.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-700 font-medium">Méthode</span>
                  <span className="text-emerald-900 capitalize">{validating.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-700 font-medium">Numéro</span>
                  <span className="text-emerald-900">{validating.details}</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Référence de paiement <span className="text-red-500">*</span>
                </label>
                <input
                  value={reference}
                  onChange={e => setReference(e.target.value)}
                  placeholder="Ex: TXN-2024-XXXXXX"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <p className="text-xs text-gray-400 mt-1">Référence unique de la transaction mobile money</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setValidating(null)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors">
                  Annuler
                </button>
                <button
                  onClick={handleValidate}
                  disabled={validating_loading || !reference.trim()}
                  className="flex-1 py-2.5 bg-emerald-500 text-white text-sm font-semibold rounded-xl hover:bg-emerald-600 transition-colors disabled:opacity-50"
                >
                  {validating_loading ? 'Validation…' : 'Confirmer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Refuser */}
      {refusing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setRefusing(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Refuser le retrait</h2>
              <button onClick={() => setRefusing(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm">
                <p className="text-red-700 font-medium">{refusing.agent?.name} — {formatFcfa(refusing.amount)}</p>
                <p className="text-red-500 text-xs mt-0.5">{refusing.method} · {refusing.details}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Motif du refus <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={remarque}
                  onChange={e => setRemarque(e.target.value)}
                  placeholder="Expliquez la raison du refus à l'agent..."
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setRefusing(null)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors">
                  Annuler
                </button>
                <button
                  onClick={handleRefuse}
                  disabled={refusing_loading || !remarque.trim()}
                  className="flex-1 py-2.5 bg-red-500 text-white text-sm font-semibold rounded-xl hover:bg-red-600 transition-colors disabled:opacity-50"
                >
                  {refusing_loading ? 'Refus…' : 'Confirmer le refus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page principale avec onglets ─────────────────────────────────────────────

export default function QrAgentsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('agents');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-500 to-amber-600 rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-black/10" />
        <div className="relative px-8 py-7">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Recruteurs</h1>
              <p className="text-blue-100 text-sm mt-0.5">Gestion des recruteurs et de leurs retraits</p>
            </div>
          </div>
        </div>
      </div>

      {/* Onglets */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {([
          { key: 'agents',   label: 'Recruteurs', icon: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          )},
          { key: 'retraits', label: 'Retraits', icon: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          )},
        ] as { key: Tab; label: string; icon: React.ReactNode }[]).map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Contenu */}
      {activeTab === 'agents'   && <AgentsTab />}
      {activeTab === 'retraits' && <RetraitsTab />}
    </div>
  );
}