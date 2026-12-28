"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";
import { formaterDateHeure, formaterPrix } from "@/lib/types";
import { Barres, Courbe } from "@/components/stock/Graphiques";

/**
 * Panorama du tableau de bord général (GET /admin/statistiques/panorama) : tout
 * Ordi'Space sur un écran pour la période choisie, comparé à la période
 * précédente. Chaque bloc n'apparaît que si l'admin a accès au module.
 */

type Periode = "aujourd_hui" | "7j" | "30j" | "mois" | "annee";
const PERIODES: { id: Periode; label: string }[] = [
  { id: "aujourd_hui", label: "Aujourd’hui" },
  { id: "7j", label: "7 jours" },
  { id: "30j", label: "30 jours" },
  { id: "mois", label: "Ce mois" },
  { id: "annee", label: "Cette année" },
];

type Top = { id: number | null; nom: string | null };
type Chiffres = { total: number; livrees: number; annulees: number; montant: number; panier_moyen: number };

export type DonneesPanorama = {
  periode: { code: Periode; du: string; au: string; precedente_du: string; precedente_au: string; par_mois: boolean };
  commandes?: {
    periode: Chiffres;
    precedente: Chiffres;
    variations: Record<"total" | "montant" | "livrees" | "panier_moyen", number | null>;
    taux_livraison: number | null;
    taux_annulation: number | null;
    courbe: { date: string; commandes: number; livrees: number; montant: number }[];
    par_statut: Record<string, number>;
    par_canal: { nom: string; commandes: number; montant: number }[];
    top_produits: (Top & { quantite: number; montant: number })[];
    top_zones: { nom: string; commandes: number }[];
    dernieres: { id: number; client: string | null; statut: string; montant: number; date: string }[];
    alertes: { en_attente_24h: number; livraisons_en_retard: number; a_relancer: number };
  };
  finance?: {
    periode: Record<string, number | null>;
    variations: Record<string, number | null>;
    tresorerie: number;
    a_payer: number;
    a_recevoir: number;
    especes_chez_livreurs: number;
    retraits_en_attente: number;
    paiements_en_ligne_en_attente: { nombre: number; montant: number };
    a_payer_detail: { cle: string; libelle: string; montant: number }[];
    evolution: { mois: string; chiffre_affaires_net: number; benefice: number }[];
  };
  livraisons?: {
    livreurs: number;
    disponibles: number;
    en_course: number;
    en_cours: number;
    sans_livreur: number;
    prevues_aujourdhui: number;
    livrees: number;
    echouees: number;
    especes_non_deposees: number;
    depots_en_retard: number;
    top: (Top & { livrees: number })[];
  };
  commerciaux?: { total: number; actifs: number; commandes: number; montant: number; commissions_dues: number; top: (Top & { commandes: number; livrees: number; montant: number })[] };
  fournisseurs?: { total: number; actifs: number; solde_du: number; produits_a_valider: number; nouveaux_produits: number; top: (Top & { quantite: number; montant: number })[] };
  clients?: { total: number; nouveaux: number; variation_nouveaux: number | null; acheteurs: number; fideles: number; reclamations_ouvertes: number; reclamations_periode: number };
  maintenance?: { en_attente: number; planifiees: number; en_cours: number; resolues_periode: number; nouvelles_periode: number };
  stock?: { unites: number; valeur_achat: number; valeur_vente: number; reservees: number; chez_livreurs: number; vendues: number; sav: number; catalogue_stock_faible: number; catalogue_ruptures: number };
  partenaires?: { commandes: number; montant: number; en_cours: number };
  activite_recente?: { id: number; action: string; details: string | null; auteur: string | null; date: string | null; commande_id: number | null }[];
};

const STATUTS: Record<string, { libelle: string; couleur: string }> = {
  en_attente: { libelle: "À confirmer", couleur: "#F59E0B" },
  validee: { libelle: "Confirmées", couleur: "#0EA5E9" },
  en_preparation: { libelle: "En préparation", couleur: "#6366F1" },
  en_livraison: { libelle: "En livraison", couleur: "#3B82F6" },
  reportee: { libelle: "Reportées", couleur: "#FB923C" },
  client_injoignable: { libelle: "Injoignables", couleur: "#F97316" },
  numero_incorrect: { libelle: "Numéro incorrect", couleur: "#EA580C" },
  livree: { libelle: "Livrées et payées", couleur: "#10B981" },
  annulee: { libelle: "Annulées", couleur: "#EF4444" },
};

const F = (n: number | null | undefined) => `${formaterPrix(Math.round(n ?? 0))} F`;
const N = (n: number | null | undefined) => (n ?? 0).toLocaleString("fr-FR");
const jourCourt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
const moisCourt = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });

export function Panorama({ token }: { token: string }) {
  const [periode, setPeriode] = useState<Periode>("30j");
  const [res, setRes] = useState<{ cle: Periode; d: DonneesPanorama } | null>(null);
  const [erreur, setErreur] = useState(false);
  const [mesure, setMesure] = useState<"montant" | "commandes">("montant");

  useEffect(() => {
    let annule = false;
    apiFetch<DonneesPanorama>(`/admin/statistiques/panorama?periode=${periode}`, { token })
      .then((d) => {
        if (annule) return;
        setRes({ cle: periode, d });
        setErreur(false);
      })
      .catch(() => {
        if (!annule) setErreur(true);
      });
    return () => {
      annule = true;
    };
  }, [token, periode]);

  const d = res?.d;
  const charge = res?.cle === periode;
  const c = d?.commandes;
  const fi = d?.finance;

  const alertes = d
    ? [
        c ? { n: c.alertes.en_attente_24h, label: "commande(s) à confirmer depuis plus de 24 h", href: "/commandes" } : null,
        c ? { n: c.alertes.livraisons_en_retard, label: "livraison(s) en retard", href: "/commandes" } : null,
        c ? { n: c.alertes.a_relancer, label: "client(s) à relancer (reportées, injoignables…)", href: "/commandes" } : null,
        d.livraisons ? { n: d.livraisons.sans_livreur, label: "livraison(s) sans livreur", href: "/livreurs/commandes" } : null,
        d.livraisons ? { n: d.livraisons.depots_en_retard, label: "dépôt(s) d’espèces en retard", href: "/livreurs" } : null,
        d.stock ? { n: d.stock.catalogue_ruptures, label: "produit(s) en rupture au catalogue", href: "/operations/produits" } : null,
        d.fournisseurs ? { n: d.fournisseurs.produits_a_valider, label: "produit(s) à valider", href: "/operations/produits?statut=en_attente" } : null,
        d.clients ? { n: d.clients.reclamations_ouvertes, label: "réclamation(s) ouvertes", href: "/clients/reclamations" } : null,
        d.maintenance ? { n: d.maintenance.en_attente, label: "panne(s) en attente", href: "/maintenance" } : null,
      ].filter((a): a is { n: number; label: string; href: string } => !!a && a.n > 0)
    : [];

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-brand-ink">Panorama d’Ordi’Space</h2>
          <p className="text-xs text-brand-muted">
            {d ? `Du ${jourCourt(d.periode.du)} au ${jourCourt(d.periode.au)} · comparé au ${jourCourt(d.periode.precedente_du)} – ${jourCourt(d.periode.precedente_au)}` : "Tous les modules, en un coup d’œil."}
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-full border border-brand-line bg-white p-1">
          {PERIODES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriode(p.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${periode === p.id ? "bg-brand-ink text-white" : "text-brand-muted hover:text-brand-ink"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {erreur ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">Impossible de charger le panorama.</p> : null}
      {!d ? <p className="py-10 text-center text-sm text-brand-muted">Calcul du panorama…</p> : null}

      {d ? (
        <div className={`flex flex-col gap-4 transition-opacity ${charge ? "" : "opacity-50"}`}>
          {/* Chiffres clés */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {c ? (
              <>
                <Kpi label="Commandes" valeur={N(c.periode.total)} variation={c.variations.total} sous={`${N(c.periode.livrees)} livrées · ${N(c.periode.annulees)} annulées`} ton="bleu" />
                <Kpi label="Montant commandé" valeur={F(c.periode.montant)} variation={c.variations.montant} sous="hors commandes annulées" ton="vert" />
                <Kpi label="Panier moyen" valeur={F(c.periode.panier_moyen)} variation={c.variations.panier_moyen} ton="violet" />
                <Kpi
                  label="Taux de livraison"
                  valeur={c.taux_livraison === null ? "—" : `${c.taux_livraison} %`}
                  sous={c.taux_annulation === null ? undefined : `${c.taux_annulation} % d’annulation`}
                  ton="orange"
                />
              </>
            ) : null}
            {fi ? (
              <>
                <Kpi label="Chiffre d’affaires net" valeur={F(fi.periode.chiffre_affaires_net)} variation={fi.variations.chiffre_affaires_net} sous={`${N(fi.periode.commandes_livrees)} ventes livrées`} ton="vert" />
                <Kpi
                  label="Bénéfice"
                  valeur={F(fi.periode.benefice)}
                  variation={fi.variations.benefice}
                  sous={fi.periode.taux_benefice === null ? undefined : `${fi.periode.taux_benefice} % du CA`}
                  ton={(fi.periode.benefice ?? 0) < 0 ? "rouge" : "vert"}
                />
                <Kpi label="Encaissé" valeur={F(fi.periode.encaissements)} variation={fi.variations.encaissements} sous={`${F(fi.periode.decaissements)} dépensés`} ton="bleu" />
                <Kpi label="Trésorerie aujourd’hui" valeur={F(fi.tresorerie)} sous={`Flux de la période : ${F(fi.periode.flux_net)}`} ton={fi.tresorerie < 0 ? "rouge" : "violet"} />
              </>
            ) : null}
          </div>

          {/* Alertes */}
          {alertes.length > 0 ? (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
              <span className="px-1 py-1 text-xs font-bold uppercase tracking-wide text-amber-800">À surveiller</span>
              {alertes.map((a) => (
                <Link key={a.label} href={a.href} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 shadow-sm ring-1 ring-amber-200 transition hover:bg-amber-100">
                  <span className="font-extrabold">{a.n}</span> {a.label}
                </Link>
              ))}
            </div>
          ) : null}

          {/* Courbe des commandes + statuts */}
          {c ? (
            <div className="grid gap-4 xl:grid-cols-3">
              <Bloc
                titre={d.periode.par_mois ? "Commandes par mois" : "Commandes par jour"}
                className="xl:col-span-2"
                action={
                  <div className="flex rounded-full bg-slate-100 p-0.5 text-[11px] font-semibold">
                    {(["montant", "commandes"] as const).map((m) => (
                      <button key={m} type="button" onClick={() => setMesure(m)} className={`rounded-full px-2.5 py-1 ${mesure === m ? "bg-white text-brand-ink shadow-sm" : "text-brand-muted"}`}>
                        {m === "montant" ? "Montant" : "Nombre"}
                      </button>
                    ))}
                  </div>
                }
              >
                <Barres
                  hauteur={200}
                  points={c.courbe.map((p) => ({
                    x: d.periode.par_mois ? moisCourt(p.date) : jourCourt(p.date),
                    y: mesure === "montant" ? p.montant : p.commandes,
                    info: `${p.commandes} commande(s) · ${p.livrees} livrée(s) · ${F(p.montant)}`,
                  }))}
                  format={mesure === "montant" ? F : N}
                />
              </Bloc>
              <Bloc titre="Commandes par statut (toutes)" lien={{ href: "/commandes", label: "Gérer" }}>
                <Repartition
                  lignes={Object.entries(STATUTS)
                    .map(([k, s]) => ({ label: s.libelle, v: c.par_statut[k] ?? 0, couleur: s.couleur }))
                    .filter((l) => l.v > 0)}
                />
              </Bloc>
            </div>
          ) : null}

          {/* Tops */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {c ? (
              <Bloc titre="Produits les plus vendus">
                <Classement lignes={c.top_produits.map((p) => ({ cle: `${p.id}`, nom: p.nom ?? "—", valeur: `${p.quantite} vendu(s)`, sous: F(p.montant) }))} />
              </Bloc>
            ) : null}
            {d.commerciaux ? (
              <Bloc titre="Meilleurs commerciaux" lien={{ href: "/commerciaux", label: "Voir" }}>
                <Classement lignes={d.commerciaux.top.map((t) => ({ cle: `${t.id}`, nom: t.nom ?? "—", href: t.id ? `/commerciaux/${t.id}` : undefined, valeur: F(t.montant), sous: `${t.commandes} cmd · ${t.livrees} livrée(s)` }))} />
              </Bloc>
            ) : null}
            {d.fournisseurs ? (
              <Bloc titre="Meilleurs fournisseurs" lien={{ href: "/fournisseurs", label: "Voir" }}>
                <Classement lignes={d.fournisseurs.top.map((t) => ({ cle: `${t.id}`, nom: t.nom ?? "—", href: t.id ? `/fournisseurs/${t.id}` : undefined, valeur: F(t.montant), sous: `${t.quantite} article(s)` }))} />
              </Bloc>
            ) : null}
            {d.livraisons ? (
              <Bloc titre="Meilleurs livreurs" lien={{ href: "/livreurs", label: "Voir" }}>
                <Classement lignes={d.livraisons.top.map((t) => ({ cle: `${t.id}`, nom: t.nom ?? "—", href: t.id ? `/livreurs/${t.id}` : undefined, valeur: `${t.livrees} livrée(s)` }))} />
              </Bloc>
            ) : null}
            {c ? (
              <Bloc titre="Canaux de vente">
                <Repartition lignes={c.par_canal.map((k, i) => ({ label: k.nom, v: k.commandes, couleur: PALETTE[i % PALETTE.length], sous: F(k.montant) }))} />
              </Bloc>
            ) : null}
            {c ? (
              <Bloc titre="Zones qui commandent le plus">
                <Classement lignes={c.top_zones.map((z) => ({ cle: z.nom, nom: z.nom, valeur: `${z.commandes} cmd` }))} />
              </Bloc>
            ) : null}
          </div>

          {/* Finance */}
          {fi ? (
            <div className="grid gap-4 xl:grid-cols-3">
              <Bloc titre="Chiffre d’affaires et bénéfice (12 mois)" className="xl:col-span-2" lien={{ href: "/finance", label: "Comptabilité" }}>
                <Courbe hauteur={200} points={fi.evolution.map((m) => ({ x: moisCourt(m.mois), y: Math.max(0, m.chiffre_affaires_net), info: `CA ${F(m.chiffre_affaires_net)} · bénéfice ${F(m.benefice)}` }))} format={F} />
                <div className="mt-2 grid grid-cols-6 gap-1 text-center text-[10px] sm:grid-cols-12">
                  {fi.evolution.map((m) => (
                    <div key={m.mois} title={`Bénéfice ${F(m.benefice)}`}>
                      <p className={`font-bold ${m.benefice < 0 ? "text-rose-600" : "text-emerald-700"}`}>{abrege(m.benefice)}</p>
                      <p className="text-brand-muted">{moisCourt(m.mois)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-brand-muted">Ligne : chiffre d’affaires net · chiffres : bénéfice du mois.</p>
              </Bloc>
              <Bloc titre="Argent dû et à recevoir" lien={{ href: "/finance/a-payer", label: "Payer" }}>
                <div className="grid grid-cols-2 gap-2">
                  <Mini label="Ordi’Space doit" valeur={F(fi.a_payer)} ton="text-orange-700" />
                  <Mini label="On doit à Ordi’Space" valeur={F(fi.a_recevoir)} ton="text-blue-700" />
                  <Mini label="Espèces chez les livreurs" valeur={F(fi.especes_chez_livreurs)} />
                  <Mini label="Retraits demandés" valeur={F(fi.retraits_en_attente)} />
                </div>
                {fi.a_payer_detail.length ? (
                  <ul className="mt-3 divide-y divide-brand-line text-xs">
                    {fi.a_payer_detail.map((b) => (
                      <li key={b.cle} className="flex justify-between gap-2 py-1.5">
                        <span className="truncate text-brand-muted">{b.libelle}</span>
                        <span className="whitespace-nowrap font-semibold text-brand-ink">{F(b.montant)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {fi.paiements_en_ligne_en_attente.nombre > 0 ? (
                  <p className="mt-2 text-[11px] text-brand-muted">
                    {fi.paiements_en_ligne_en_attente.nombre} paiement(s) en ligne non confirmé(s) : {F(fi.paiements_en_ligne_en_attente.montant)}
                  </p>
                ) : null}
              </Bloc>
            </div>
          ) : null}

          {/* Modules */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {d.livraisons ? (
              <Module titre="Livraisons" href="/livreurs" couleur="from-orange-400 to-orange-600">
                <Mini label="Livreurs disponibles" valeur={`${N(d.livraisons.disponibles)} / ${N(d.livraisons.livreurs)}`} />
                <Mini label="En course" valeur={`${N(d.livraisons.en_course)} livreur(s)`} />
                <Mini label="Prévues aujourd’hui" valeur={N(d.livraisons.prevues_aujourdhui)} />
                <Mini label="Livrées (période)" valeur={N(d.livraisons.livrees)} ton="text-emerald-700" />
                <Mini label="Échouées (période)" valeur={N(d.livraisons.echouees)} ton={d.livraisons.echouees ? "text-rose-600" : undefined} />
                <Mini label="Espèces non déposées" valeur={F(d.livraisons.especes_non_deposees)} />
              </Module>
            ) : null}
            {d.clients ? (
              <Module titre="Clients" href="/clients" couleur="from-blue-400 to-blue-600">
                <Mini label="Clients inscrits" valeur={N(d.clients.total)} />
                <Mini label="Nouveaux (période)" valeur={N(d.clients.nouveaux)} variation={d.clients.variation_nouveaux} />
                <Mini label="Ont commandé (période)" valeur={N(d.clients.acheteurs)} />
                <Mini label="Clients fidèles" valeur={N(d.clients.fideles)} sous="2 achats livrés ou plus" />
                <Mini label="Réclamations ouvertes" valeur={N(d.clients.reclamations_ouvertes)} ton={d.clients.reclamations_ouvertes ? "text-amber-700" : undefined} />
                <Mini label="Réclamations (période)" valeur={N(d.clients.reclamations_periode)} />
              </Module>
            ) : null}
            {d.commerciaux ? (
              <Module titre="Commerciaux" href="/commerciaux" couleur="from-rose-400 to-rose-600">
                <Mini label="Actifs (période)" valeur={`${N(d.commerciaux.actifs)} / ${N(d.commerciaux.total)}`} />
                <Mini label="Commandes apportées" valeur={N(d.commerciaux.commandes)} />
                <Mini label="Montant apporté" valeur={F(d.commerciaux.montant)} ton="text-emerald-700" />
                <Mini label="Commissions à verser" valeur={F(d.commerciaux.commissions_dues)} />
              </Module>
            ) : null}
            {d.fournisseurs ? (
              <Module titre="Fournisseurs" href="/fournisseurs" couleur="from-violet-400 to-violet-600">
                <Mini label="Ont vendu (période)" valeur={`${N(d.fournisseurs.actifs)} / ${N(d.fournisseurs.total)}`} />
                <Mini label="Dû aux fournisseurs" valeur={F(d.fournisseurs.solde_du)} ton={d.fournisseurs.solde_du ? "text-orange-700" : undefined} />
                <Mini label="Produits à valider" valeur={N(d.fournisseurs.produits_a_valider)} ton={d.fournisseurs.produits_a_valider ? "text-amber-700" : undefined} />
                <Mini label="Nouveaux produits (période)" valeur={N(d.fournisseurs.nouveaux_produits)} />
              </Module>
            ) : null}
            {d.stock ? (
              <Module titre="Stock" href="/stock" couleur="from-teal-400 to-teal-600">
                <Mini label="Appareils en stock" valeur={N(d.stock.unites)} sous={`${N(d.stock.reservees)} réservé(s)`} />
                <Mini label="Valeur d’achat" valeur={F(d.stock.valeur_achat)} />
                <Mini label="Valeur de vente" valeur={F(d.stock.valeur_vente)} ton="text-emerald-700" />
                <Mini label="Vendus (période)" valeur={N(d.stock.vendues)} />
                <Mini label="Chez les livreurs" valeur={N(d.stock.chez_livreurs)} />
                <Mini label="Stock faible au catalogue" valeur={N(d.stock.catalogue_stock_faible)} ton={d.stock.catalogue_stock_faible ? "text-amber-700" : undefined} />
              </Module>
            ) : null}
            {d.maintenance || d.partenaires ? (
              <Module titre={d.maintenance && d.partenaires ? "Maintenance et revendeurs" : d.maintenance ? "Maintenance" : "Revendeurs"} href={d.maintenance ? "/maintenance" : "/revendeurs"} couleur="from-slate-500 to-slate-700">
                {d.maintenance ? (
                  <>
                    <Mini label="Pannes en attente" valeur={N(d.maintenance.en_attente)} ton={d.maintenance.en_attente ? "text-amber-700" : undefined} />
                    <Mini label="Planifiées / en cours" valeur={`${N(d.maintenance.planifiees)} / ${N(d.maintenance.en_cours)}`} />
                    <Mini label="Nouvelles (période)" valeur={N(d.maintenance.nouvelles_periode)} />
                    <Mini label="Résolues (période)" valeur={N(d.maintenance.resolues_periode)} ton="text-emerald-700" />
                  </>
                ) : null}
                {d.partenaires ? (
                  <>
                    <Mini label="Commandes revendeurs" valeur={N(d.partenaires.commandes)} sous={`${N(d.partenaires.en_cours)} en cours`} />
                    <Mini label="Montant revendeurs" valeur={F(d.partenaires.montant)} />
                  </>
                ) : null}
              </Module>
            ) : null}
          </div>

          {/* Fil d'activité */}
          {c || d.activite_recente ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {c ? (
                <Bloc titre="Dernières commandes" lien={{ href: "/commandes", label: "Toutes" }}>
                  <ul className="divide-y divide-brand-line">
                    {c.dernieres.map((x) => (
                      <li key={x.id}>
                        <Link href={`/clients/commandes/${x.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-slate-50">
                          <span className="min-w-0">
                            <span className="font-bold text-[color:var(--brand-blue-end)]">n°{x.id}</span>{" "}
                            <span className="text-brand-ink">{x.client ?? "Client"}</span>
                            <span className="block text-[11px] text-brand-muted">{formaterDateHeure(x.date)}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end">
                            <span className="font-semibold text-brand-ink">{F(x.montant)}</span>
                            <span className="text-[11px] font-semibold" style={{ color: STATUTS[x.statut]?.couleur }}>{STATUTS[x.statut]?.libelle ?? x.statut}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Bloc>
              ) : null}
              {d.activite_recente ? (
                <Bloc titre="Activité récente de l’équipe">
                  {d.activite_recente.length === 0 ? <p className="py-4 text-center text-sm text-brand-muted">Aucune action enregistrée.</p> : null}
                  <ul className="divide-y divide-brand-line">
                    {d.activite_recente.map((a) => (
                      <li key={a.id} className="py-2 text-sm">
                        <p className="line-clamp-2 text-brand-ink">{a.details ?? a.action}</p>
                        <p className="text-[11px] text-brand-muted">
                          {a.auteur ?? "Système"}
                          {a.date ? ` · ${formaterDateHeure(a.date)}` : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Bloc>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const PALETTE = ["#0077FF", "#10B981", "#F59E0B", "#8B5CF6", "#F43F5E", "#06B6D4", "#64748B"];

function abrege(n: number): string {
  const a = Math.abs(n);
  const s = n < 0 ? "-" : "";
  if (a >= 1_000_000) return `${s}${(a / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (a >= 1_000) return `${s}${Math.round(a / 1_000)}k`;
  return `${s}${Math.round(a)}`;
}

const TONS = {
  bleu: "from-blue-500 to-[color:var(--brand-blue-end)]",
  vert: "from-emerald-400 to-emerald-600",
  violet: "from-violet-400 to-violet-600",
  orange: "from-amber-400 to-orange-500",
  rouge: "from-rose-400 to-rose-600",
};

function Variation({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return null;
  const hausse = v >= 0;
  return (
    <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${hausse ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"}`} title="Par rapport à la période précédente">
      {hausse ? "▲" : "▼"} {Math.abs(v)} %
    </span>
  );
}

function Kpi({ label, valeur, variation, sous, ton }: { label: string; valeur: string; variation?: number | null; sous?: string; ton: keyof typeof TONS }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brand-line bg-white p-4 shadow-sm">
      <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${TONS[ton]}`} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-brand-muted">{label}</p>
        <Variation v={variation} />
      </div>
      <p className="mt-2 text-xl font-extrabold tabular-nums text-brand-ink xl:text-2xl">{valeur}</p>
      {sous ? <p className="mt-1 text-[11px] text-brand-muted">{sous}</p> : null}
    </div>
  );
}

function Bloc({ titre, children, className = "", lien, action }: { titre: string; children: ReactNode; className?: string; lien?: { href: string; label: string }; action?: ReactNode }) {
  return (
    <div className={`rounded-2xl border border-brand-line bg-white p-4 shadow-sm ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-brand-ink">{titre}</p>
        {action}
        {lien ? (
          <Link href={lien.href} className="text-xs font-semibold text-[color:var(--brand-blue-end)] hover:underline">
            {lien.label} →
          </Link>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Module({ titre, href, couleur, children }: { titre: string; href: string; couleur: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-brand-line bg-white shadow-sm">
      <div className={`flex items-center justify-between bg-gradient-to-r px-4 py-2.5 text-white ${couleur}`}>
        <p className="text-sm font-bold">{titre}</p>
        <Link href={href} className="text-xs font-semibold text-white/90 hover:text-white">
          Ouvrir →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2 p-3">{children}</div>
    </div>
  );
}

function Mini({ label, valeur, sous, ton, variation }: { label: string; valeur: string; sous?: string; ton?: string; variation?: number | null }) {
  return (
    <div className="rounded-xl bg-[#F7F9FC] px-3 py-2">
      <p className="text-[11px] text-brand-muted">{label}</p>
      <p className={`flex items-center gap-1.5 text-base font-extrabold tabular-nums ${ton ?? "text-brand-ink"}`}>
        {valeur} <Variation v={variation} />
      </p>
      {sous ? <p className="text-[10px] text-brand-muted">{sous}</p> : null}
    </div>
  );
}

function Classement({ lignes }: { lignes: { cle: string; nom: string; valeur: string; sous?: string; href?: string }[] }) {
  if (lignes.length === 0) return <p className="py-4 text-center text-xs text-brand-muted">Rien sur la période.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {lignes.map((l, i) => (
        <li key={l.cle + i} className="flex items-center gap-2.5 text-sm">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-white" : i === 2 ? "bg-orange-300 text-white" : "bg-slate-100 text-brand-muted"}`}>
            {i + 1}
          </span>
          <span className="min-w-0 flex-1">
            {l.href ? (
              <Link href={l.href} className="block truncate font-semibold text-brand-ink hover:underline">
                {l.nom}
              </Link>
            ) : (
              <span className="block truncate font-semibold text-brand-ink">{l.nom}</span>
            )}
            {l.sous ? <span className="block text-[11px] text-brand-muted">{l.sous}</span> : null}
          </span>
          <span className="whitespace-nowrap text-xs font-bold text-brand-ink">{l.valeur}</span>
        </li>
      ))}
    </ol>
  );
}

function Repartition({ lignes }: { lignes: { label: string; v: number; couleur: string; sous?: string }[] }) {
  const total = lignes.reduce((s, l) => s + l.v, 0);
  if (total === 0) return <p className="py-4 text-center text-xs text-brand-muted">Rien sur la période.</p>;
  return (
    <div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100">
        {lignes.map((l) => (
          <div key={l.label} style={{ width: `${(l.v / total) * 100}%`, background: l.couleur }} title={`${l.label} : ${l.v}`} />
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {lignes.map((l) => (
          <li key={l.label} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.couleur }} />
              <span className="truncate text-brand-muted">{l.label}</span>
            </span>
            <span className="whitespace-nowrap font-bold text-brand-ink">
              {l.v} <span className="font-normal text-brand-muted">({Math.round((l.v / total) * 100)} %)</span>
              {l.sous ? <span className="ml-1 font-normal text-brand-muted">· {l.sous}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
