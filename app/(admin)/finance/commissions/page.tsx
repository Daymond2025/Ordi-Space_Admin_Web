"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, dateJ, exporterCsv, fcfa } from "@/lib/stock";
import { ROLES_RETRAIT, usePeriodeCompta, type Pagine } from "@/lib/compta";
import { Badge, Carte, ChargerPlus, EnTete, Erreur, messageErreur, PiedExport, Tableau, usePaginationStock } from "@/components/stock/ui";
import { BarrePeriode, Note } from "@/components/comptabilite/ui";

type Beneficiaire = { cle: string; libelle: string; gagne: number | null; repris: number; retire: number; en_attente: number; solde: number | null };
type Retrait = { id: string; date: string; beneficiaire: string | null; role: string | null; montant: number; moyen: string | null; statut: string; reference: string | null; traite_le: string | null };
type Reponse = { beneficiaires: Beneficiaire[]; retraits: Pagine<Retrait> };

const STATUTS: Record<string, { label: string; ton: "orange" | "vert" | "rouge" | "gris" }> = {
  en_attente: { label: "En attente", ton: "orange" },
  valide: { label: "Payé", ton: "vert" },
  refuse: { label: "Refusé", ton: "rouge" },
  annule: { label: "Annulé", ton: "gris" },
};

/** Où valider les demandes de chaque type de bénéficiaire. */
const VALIDATION: Record<string, { href: string; label: string }> = {
  commerciaux: { href: "/commerciaux/retraits", label: "Valider les retraits des commerciaux" },
  apporteurs: { href: "/livreurs/retraits", label: "Valider les retraits des apporteurs" },
};

/** Commissions gagnées, retirées et restant dues, par type de bénéficiaire ; liste des retraits. */
export default function CommissionsComptaPage() {
  const { token } = useAuth();
  const [filtres, setFiltres] = usePeriodeCompta();
  const [statut, setStatut] = useState("");
  const [role, setRole] = useState("");
  const [erreurExport, setErreurExport] = useState<string | null>(null);
  const params = { date_debut: filtres.date_debut, date_fin: filtres.date_fin, statut, role };
  const { lignes, meta, total, erreur, suivante, finie } = usePaginationStock<Retrait, Reponse>(`/admin/comptabilite/commissions${chaineRequete(params)}`, (d) => d.retraits);

  async function exporter() {
    if (!token) return;
    try {
      const d = await apiFetch<Reponse>(`/admin/comptabilite/commissions${chaineRequete({ ...params, tout: 1 })}`, { token });
      exporterCsv("retraits", ["Demandé le", "Bénéficiaire", "Rôle", "Montant", "Moyen", "Statut", "Référence", "Payé le"], d.retraits.data.map((r) => [
        dateJ(r.date), r.beneficiaire, ROLES_RETRAIT[r.role ?? ""] ?? r.role, r.montant, r.moyen, STATUTS[r.statut]?.label ?? r.statut, r.reference, dateJ(r.traite_le),
      ]));
    } catch (e) {
      setErreurExport(messageErreur(e));
    }
  }

  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink";
  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Commissions et retraits" description="Ce que gagnent les commerciaux, apporteurs d’affaires et recruteurs, ce qu’ils ont retiré et ce qu’Ordi’Space leur doit encore." />
      <BarrePeriode filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur ?? erreurExport} />

      {meta ? (
        <Carte titre="Par bénéficiaire">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                <tr>
                  <th className="py-2 pr-3">Bénéficiaires</th>
                  <th className="py-2 pr-3 text-right">Gagné sur la période</th>
                  <th className="py-2 pr-3 text-right">Retiré sur la période</th>
                  <th className="py-2 pr-3 text-right">Retraits en attente</th>
                  <th className="py-2 text-right">Dû aujourd’hui</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-line">
                {meta.beneficiaires.map((b) => (
                  <tr key={b.cle}>
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-brand-ink">{b.libelle}</span>
                      {VALIDATION[b.cle] ? <Link href={VALIDATION[b.cle].href} className="block text-xs font-semibold text-[color:var(--brand-blue-end)]">{VALIDATION[b.cle].label} →</Link> : null}
                    </td>
                    <td className="py-3 pr-3 text-right">
                      {fcfa(b.gagne ?? 0)}
                      {b.repris > 0 ? <span className="block text-xs text-brand-muted">après {fcfa(b.repris)} repris (annulations)</span> : null}
                    </td>
                    <td className="py-3 pr-3 text-right">{fcfa(b.retire)}</td>
                    <td className="py-3 pr-3 text-right">{b.en_attente > 0 ? <Badge ton="orange">{fcfa(b.en_attente)}</Badge> : fcfa(0)}</td>
                    <td className="py-3 text-right font-bold text-orange-700">{fcfa(b.solde ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Carte>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-bold text-brand-ink">Demandes de retrait</h2>
        <select className={sel} value={role} onChange={(e) => setRole(e.target.value)} aria-label="Bénéficiaire">
          <option value="">Tous les bénéficiaires</option>
          <option value="commercial">Commerciaux</option>
          <option value="apporteur">Apporteurs d’affaires</option>
          <option value="recruteur">Recruteurs</option>
        </select>
        <select className={sel} value={statut} onChange={(e) => setStatut(e.target.value)} aria-label="Statut">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUTS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
        </select>
      </div>
      <Tableau
        lignes={lignes}
        cle={(r) => r.id}
        vide="Aucune demande de retrait sur cette période."
        colonnes={[
          { titre: "Demandé le", rendu: (r) => dateJ(r.date) },
          { titre: "Bénéficiaire", rendu: (r) => <span>{r.beneficiaire ?? "—"}<span className="block text-xs text-brand-muted">{ROLES_RETRAIT[r.role ?? ""] ?? r.role}</span></span> },
          { titre: "Montant", classe: "text-right", rendu: (r) => <span className="font-semibold">{fcfa(r.montant)}</span> },
          { titre: "Moyen", rendu: (r) => r.moyen ?? "—" },
          { titre: "Statut", rendu: (r) => <Badge ton={STATUTS[r.statut]?.ton ?? "gris"}>{STATUTS[r.statut]?.label ?? r.statut}</Badge> },
          { titre: "Référence", rendu: (r) => r.reference ?? "—" },
          { titre: "Payé le", rendu: (r) => dateJ(r.traite_le) ?? "—" },
        ]}
      />
      <ChargerPlus onVisible={suivante} finie={finie} />
      <Note>Un retrait payé est une sortie d’argent (voir Trésorerie). Les commissions, elles, sont comptées dans le compte de résultat au moment de la vente livrée.</Note>
      <PiedExport onCsv={exporter} total={total} />
    </div>
  );
}
