'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { qrCommercesService, QrCodeStats, AgentStats, CommerceStats } from '@/lib/qrCommerces';

interface DashboardStats {
  qrCodes: QrCodeStats | null;
  agents: AgentStats | null;
  commerces: CommerceStats | null;
}

export default function QrCommercesPage() {
  const [stats, setStats] = useState<DashboardStats>({ qrCodes: null, agents: null, commerces: null });
  const [loading, setLoading] = useState(true);

  async function loadStats() {
    setLoading(true);
    try {
      const [qrRes, agentRes, commerceRes] = await Promise.allSettled([
        qrCommercesService.getCodeStats(),
        qrCommercesService.getAgentStats(),
        qrCommercesService.getCommerceStats(),
      ]);
      setStats({
        qrCodes: qrRes.status === 'fulfilled' ? qrRes.value.data : null,
        agents: agentRes.status === 'fulfilled' ? agentRes.value.data : null,
        commerces: commerceRes.status === 'fulfilled' ? commerceRes.value.data : null,
      });
    } catch (e) {
      console.error('Erreur chargement stats QR Commerces', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des statistiques (repris de Daymond)
    loadStats();
  }, []);

  const sections = [
    {
      title: 'Templates d\'affiches',
      description: 'Créez et gérez les templates d\'affiches QR à imprimer. Chaque template définit la position et la taille du QR code sur l\'affiche.',
      href: '/recruteurs/templates',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      color: 'from-violet-500 to-purple-600',
      badge: null,
    },
    {
      title: 'Lots de génération',
      description: 'Générez des lots d\'affiches QR en masse. Chaque lot produit un fichier ZIP téléchargeable contenant toutes les affiches prêtes à l\'impression.',
      href: '/recruteurs/lots',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
      color: 'from-blue-500 to-indigo-600',
      badge: null,
    },
    {
      title: 'QR Codes',
      description: 'Suivez l\'état de tous les QR codes générés. Filtrez par statut (non configuré, configuré, actif, désactivé) et consultez les statistiques de scan.',
      href: '/recruteurs/codes',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
        </svg>
      ),
      color: 'from-emerald-500 to-teal-600',
      badge: stats.qrCodes ? `${stats.qrCodes.total} total` : null,
    },
    {
      title: 'Recruteurs',
      description: 'Gérez les recruteurs qui configurent les QR codes chez les commerçants. Suivez leurs performances, rémunérations et statuts.',
      href: '/recruteurs/agents',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      color: 'from-blue-500 to-amber-600',
      badge: stats.agents ? `${stats.agents.total} agents` : null,
    },
    {
      title: 'Commerces recrutés',
      description: 'Consultez la liste de tous les commerces ayant un QR Ordi’Space. Accédez aux photos, coordonnées et statistiques de scan de chaque commerce.',
      href: '/recruteurs/commerces',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
      color: 'from-rose-500 to-pink-600',
      badge: stats.commerces ? `${stats.commerces.total} commerces` : null,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-black rounded-2xl shadow-xl">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-400 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-violet-400 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
        </div>
        <div className="relative px-8 py-8">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-white/10 backdrop-blur-sm rounded-2xl flex items-center justify-center border border-white/20">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">QR Commerces</h1>
              <p className="text-slate-300 mt-1">Réseau d’acquisition physique via QR codes Ordi’Space</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats rapides */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl p-5 border border-gray-100 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-3" />
              <div className="h-8 bg-gray-200 rounded w-1/3" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="QR Codes actifs"
            value={stats.qrCodes?.actif ?? 0}
            sub={`${stats.qrCodes?.total ?? 0} total`}
            color="text-emerald-600"
            bg="bg-emerald-50"
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          />
          <StatCard
            label="Recruteurs"
            value={stats.agents?.active ?? 0}
            sub={`${stats.agents?.total ?? 0} inscrits`}
            color="text-blue-600"
            bg="bg-blue-50"
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
          />
          <StatCard
            label="Commerces recrutés"
            value={stats.commerces?.actif ?? 0}
            sub={`${stats.commerces?.total ?? 0} total`}
            color="text-rose-600"
            bg="bg-rose-50"
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>}
          />
          <StatCard
            label="Total scans"
            value={stats.qrCodes?.total_scans ?? 0}
            sub="depuis le début"
            color="text-blue-600"
            bg="bg-blue-50"
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>}
          />
        </div>
      )}

      {/* Sections */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Modules disponibles</h2>
            <p className="text-sm text-gray-500">Naviguez dans les différentes sections du système QR Commerces</p>
          </div>
        </div>

        <div className="flex items-center gap-3 mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
          <svg className="w-5 h-5 text-slate-500 flex-shrink-0 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <p className="text-sm text-slate-600 font-medium">Utilisez le menu à gauche pour naviguer entre les sections</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="group p-5 bg-gray-50 hover:bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-md transition-all duration-200"
            >
              <div className="flex items-start gap-4">
                <div className={`bg-gradient-to-br ${section.color} text-white p-3 rounded-xl group-hover:scale-110 transition-transform duration-200`}>
                  {section.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-gray-900 group-hover:text-gray-700">{section.title}</h3>
                    {section.badge && (
                      <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full flex-shrink-0">{section.badge}</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 mt-1 leading-relaxed">{section.description}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Comment ça marche */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Comment fonctionne le système</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { step: '1', title: 'Créer un template', desc: 'Uploadez une affiche et définissez la zone où le QR code sera inséré.', color: 'bg-violet-100 text-violet-700 border-violet-200' },
            { step: '2', title: 'Générer un lot', desc: 'Lancez la génération d\'un lot d\'affiches personnalisées. Téléchargez le ZIP.', color: 'bg-blue-100 text-blue-700 border-blue-200' },
            { step: '3', title: 'Déploiement terrain', desc: 'Un recruteur configure chaque QR chez un commerçant via double scan.', color: 'bg-blue-100 text-blue-700 border-blue-200' },
            { step: '4', title: 'Acquisition clients', desc: 'Les clients scannent l\'affiche → ouvrent la plateforme Ordi’Space → le commerçant gagne.', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
          ].map((item) => (
            <div key={item.step} className={`p-4 rounded-xl border ${item.color}`}>
              <div className="flex items-center gap-3 mb-2">
                <span className="w-7 h-7 rounded-full bg-white/60 flex items-center justify-center font-bold text-sm">{item.step}</span>
                <h3 className="font-semibold text-sm">{item.title}</h3>
              </div>
              <p className="text-xs opacity-80 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Rémunération agents */}
      <div className="bg-gradient-to-br from-amber-50 to-blue-50 rounded-2xl border border-amber-200 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-amber-900">Rémunération recruteurs</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white/60 rounded-xl p-4 border border-amber-200">
            <p className="text-2xl font-bold text-amber-700">100 FCFA</p>
            <p className="text-sm text-amber-800 font-medium mt-1">Commission instantanée</p>
            <p className="text-xs text-amber-600 mt-1">Par commerce validé, crédité immédiatement</p>
          </div>
          <div className="bg-white/60 rounded-xl p-4 border border-amber-200">
            <p className="text-2xl font-bold text-amber-700">2 500 FCFA</p>
            <p className="text-sm text-amber-800 font-medium mt-1">Bonus journalier</p>
            <p className="text-xs text-amber-600 mt-1">Par tranche de 15 commerces dans la semaine</p>
          </div>
          <div className="bg-white/60 rounded-xl p-4 border border-amber-200">
            <p className="text-2xl font-bold text-amber-700">15 000 FCFA max</p>
            <p className="text-sm text-amber-800 font-medium mt-1">Bonus hebdomadaire maximum</p>
            <p className="text-xs text-amber-600 mt-1">Payé chaque samedi à 15h — cycle se remet à zéro</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color, bg, icon }: {
  label: string;
  value: number;
  sub: string;
  color: string;
  bg: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-gray-500 font-medium">{label}</span>
        <div className={`w-9 h-9 ${bg} ${color} rounded-xl flex items-center justify-center`}>{icon}</div>
      </div>
      <p className={`text-3xl font-bold ${color}`}>{value.toLocaleString('fr-FR')}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  );
}