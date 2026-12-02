'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- code repris tel quel de l'admin Daymond (QR Commerces) */

import { useState, useEffect, useRef, useCallback } from 'react';
import { qrCommercesService, QrBatch, QrTemplate } from '@/lib/qrCommerces';

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  pending:    { label: 'En attente',   color: 'text-gray-600',   bg: 'bg-gray-100' },
  processing: { label: 'En cours...',  color: 'text-blue-700',   bg: 'bg-blue-100' },
  done:       { label: 'Terminé',      color: 'text-emerald-700',bg: 'bg-emerald-100' },
  failed:     { label: 'Échec',        color: 'text-red-700',    bg: 'bg-red-100' },
};

export default function QrLotsPage() {
  const [batches, setBatches] = useState<QrBatch[]>([]);
  const [templates, setTemplates] = useState<QrTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<QrBatch | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');

  const [form, setForm] = useState({
    template_id: '',
    quantity: 50,
    prefix: 'ABJ',
  });

  // Polling for processing batches
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const processingIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    loadTemplates();
    loadBatches();
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  useEffect(() => {
    loadBatches();
  }, [currentPage, statusFilter]);

  async function loadTemplates() {
    try {
      const res = await qrCommercesService.getTemplates({ page: 1 });
      setTemplates(res.data);
      if (res.data.length > 0 && !form.template_id) {
        setForm(prev => ({ ...prev, template_id: String(res.data[0].id) }));
      }
    } catch (e) { /* ignore */ }
  };

  async function loadBatches() {
    setLoading(true);
    try {
      const res = await qrCommercesService.getBatches({
        page: currentPage,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setBatches(res.data);
      setTotalPages(res.meta.last_page);

      // Track processing batches for polling
      const inProgress = res.data.filter(b => b.status === 'processing' || b.status === 'pending');
      inProgress.forEach(b => processingIds.current.add(b.id));

      if (inProgress.length > 0 && !pollingRef.current) {
        startPolling();
      }
    } catch (e: any) {
      setError('Impossible de charger les lots');
    } finally {
      setLoading(false);
    }
  };

  const startPolling = () => {
    if (pollingRef.current) return;
    pollingRef.current = setInterval(async () => {
      if (processingIds.current.size === 0) {
        clearInterval(pollingRef.current!);
        pollingRef.current = null;
        return;
      }
      const ids = Array.from(processingIds.current);
      const updates = await Promise.allSettled(ids.map(id => qrCommercesService.getBatchStatus(id)));
      let changed = false;
      updates.forEach((res, i) => {
        if (res.status === 'fulfilled') {
          const s = res.value.data;
          if (s.status === 'done' || s.status === 'failed') {
            processingIds.current.delete(ids[i]);
            changed = true;
          }
          setBatches(prev =>
            prev.map(b => b.id === ids[i]
              ? { ...b, status: s.status, generated_count: s.generated_count, zip_url: s.zip_url, error_message: s.error_message }
              : b
            )
          );
        }
      });
      if (processingIds.current.size === 0) {
        clearInterval(pollingRef.current!);
        pollingRef.current = null;
      }
    }, 3000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.template_id) { setError('Veuillez sélectionner un template'); return; }
    setSubmitting(true);
    setError(null);
    try {
      const res = await qrCommercesService.createBatch({
        template_id: Number(form.template_id),
        quantity: form.quantity,
        prefix: form.prefix.toUpperCase(),
      });
      setShowModal(false);
      setSuccessMsg(`Lot de ${form.quantity} QR codes en cours de génération...`);
      processingIds.current.add(res.data.id);
      loadBatches();
      startPolling();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Erreur lors de la création du lot');
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = (batch: QrBatch) =>
    batch.quantity > 0 ? Math.round((batch.generated_count / batch.quantity) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-black/10" />
        <div className="relative px-8 py-7 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Lots de génération</h1>
              <p className="text-blue-200 text-sm mt-0.5">Générez des lots d’affiches QR en masse</p>
            </div>
          </div>
          <button
            onClick={() => { setShowModal(true); setError(null); }}
            className="flex items-center gap-2 bg-white text-blue-700 font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-50 transition-colors shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nouveau lot
          </button>
        </div>
      </div>

      {/* Bannière info génération asynchrone */}
      <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-800">
        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <p className="text-sm">
          La génération des lots est <strong>asynchrone</strong> — la page se met à jour automatiquement toutes les 3 secondes pendant la génération. Le ZIP est disponible au téléchargement dès que le statut passe à <strong>Terminé</strong>.
        </p>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {successMsg}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">✕</button>
        </div>
      )}

      {/* Filtres */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3 flex-wrap">
        <span className="text-sm font-medium text-gray-600">Filtrer par statut:</span>
        {[
          { value: '', label: 'Tous' },
          { value: 'pending', label: 'En attente' },
          { value: 'processing', label: 'En cours' },
          { value: 'done', label: 'Terminés' },
          { value: 'failed', label: 'Échoués' },
        ].map(opt => (
          <button
            key={opt.value}
            onClick={() => { setStatusFilter(opt.value); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${statusFilter === opt.value ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {opt.label}
          </button>
        ))}
        <button onClick={loadBatches} className="ml-auto flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-gray-500 hover:bg-gray-50 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          Actualiser
        </button>
      </div>

      {/* Liste lots */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gray-200 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : batches.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
          <p className="text-gray-500 font-medium">Aucun lot créé</p>
          <p className="text-gray-400 text-sm mt-1">Lancez votre premier lot de génération QR</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {batches.map((batch) => {
              const s = STATUS_LABELS[batch.status] || STATUS_LABELS.pending;
              const pct = progressPct(batch);
              const isActive = batch.status === 'processing' || batch.status === 'pending';
              return (
                <div key={batch.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${s.bg}`}>
                      {batch.status === 'processing' ? (
                        <svg className="w-6 h-6 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      ) : batch.status === 'done' ? (
                        <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      ) : batch.status === 'failed' ? (
                        <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      ) : (
                        <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <p className="font-semibold text-gray-900">
                            Lot #{batch.id} — Préfixe <span className="font-mono text-blue-700">{batch.prefix}</span>
                          </p>
                          <p className="text-sm text-gray-500 mt-0.5">
                            {batch.template?.name ?? `Template #${batch.template_id}`} · {batch.quantity} affiches
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs px-3 py-1 rounded-full font-medium ${s.bg} ${s.color}`}>{s.label}</span>
                          {batch.status === 'done' && batch.zip_url && (
                            <a
                              href={batch.zip_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                              Télécharger ZIP
                            </a>
                          )}
                          <button
                            onClick={() => setSelectedBatch(batch)}
                            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-500 hover:bg-gray-50 transition-colors"
                          >
                            Détails
                          </button>
                        </div>
                      </div>
                      {isActive && (
                        <div className="mt-3">
                          <div className="flex justify-between text-xs text-gray-500 mb-1">
                            <span>{batch.generated_count} / {batch.quantity} générés</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {batch.status === 'failed' && batch.error_message && (
                        <p className="text-xs text-red-500 mt-2 bg-red-50 px-3 py-2 rounded-lg">{batch.error_message}</p>
                      )}
                      {batch.status === 'done' && (
                        <p className="text-xs text-gray-400 mt-2">{batch.generated_count} affiches générées avec succès · Créé le {batch.created_at_fr ?? batch.created_at}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center gap-2">
              {[...Array(totalPages)].map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1 ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal Nouveau Lot */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Nouveau lot de génération</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Template d’affiche *</label>
                {templates.length === 0 ? (
                  <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Aucun template disponible. Créez d’abord un template d’affiche.
                  </p>
                ) : (
                  <select
                    required
                    value={form.template_id}
                    onChange={(e) => setForm(prev => ({ ...prev, template_id: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  >
                    <option value="">Sélectionner un template</option>
                    {templates.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Préfixe du lot *</label>
                <input
                  required
                  value={form.prefix}
                  onChange={(e) => setForm(prev => ({ ...prev, prefix: e.target.value.toUpperCase() }))}
                  placeholder="ex: ABJ, BKO, DKR"
                  maxLength={8}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Les QR codes seront nommés: QR-{form.prefix || 'PREFIX'}-000001, QR-{form.prefix || 'PREFIX'}-000002...
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre d’affiches *</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={500}
                  value={form.quantity}
                  onChange={(e) => setForm(prev => ({ ...prev, quantity: Number(e.target.value) }))}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <p className="text-xs text-gray-400 mt-1">Maximum 500 affiches par lot</p>
              </div>

              {error && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>
              )}

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting || templates.length === 0}
                  className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Lancement...' : 'Lancer la génération'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Détails Lot */}
      {selectedBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedBatch(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-gray-900">Détails du lot #{selectedBatch.id}</h2>
              <button onClick={() => setSelectedBatch(null)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Statut', value: STATUS_LABELS[selectedBatch.status]?.label ?? selectedBatch.status },
                { label: 'Template', value: selectedBatch.template?.name ?? `#${selectedBatch.template_id}` },
                { label: 'Préfixe', value: selectedBatch.prefix },
                { label: 'Quantité demandée', value: `${selectedBatch.quantity} affiches` },
                { label: 'Générées', value: `${selectedBatch.generated_count} / ${selectedBatch.quantity}` },
                { label: 'Créé le', value: selectedBatch.created_at_fr ?? selectedBatch.created_at },
              ].map(row => (
                <div key={row.label} className="flex justify-between py-2 border-b border-gray-100 last:border-0">
                  <span className="text-sm text-gray-500">{row.label}</span>
                  <span className="text-sm font-medium text-gray-800">{row.value}</span>
                </div>
              ))}
            </div>
            {selectedBatch.status === 'done' && selectedBatch.zip_url && (
              <a
                href={selectedBatch.zip_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex items-center justify-center gap-2 w-full px-4 py-3 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                Télécharger le ZIP
              </a>
            )}
            {selectedBatch.error_message && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                <strong>Erreur:</strong> {selectedBatch.error_message}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}