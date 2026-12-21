"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  formaterPrix,
  LIBELLE_CATEGORIE_COMMERCIAL,
  type CategorieCommercial,
  type CommissionsCategorie,
  type RapportCommissionsCommerciaux,
  type TableauDeBordCommerciaux,
} from "@/lib/types";
import { BadgePresence, PointPresence } from "@/components/BadgePresence";

const PERIODES = [
  { id: "semaine", label: "Cette semaine" },
  { id: "mois", label: "Ce mois" },
  { id: "mois_dernier", label: "Mois dernier" },
  { id: "trimestre", label: "3 mois" },
  { id: "annee", label: "Cette année" },
  { id: "tout", label: "Depuis le début" },
] as const;

const COULEURS_CATEGORIE: Record<CategorieCommercial, { fond: string; texte: string; barre: string; puce: string }> = {
  interne: { fond: "from-blue-50 to-white", texte: "text-[color:var(--brand-blue-end)]", barre: "#1d63e0", puce: "bg-blue-50 text-blue-600" },
  independant: { fond: "from-violet-50 to-white", texte: "text-violet-600", barre: "#7c3aed", puce: "bg-violet-50 text-violet-600" },
};

function nom(p: { prenom: string | null; nom: string }) {
  return `${p.prenom ? `${p.prenom} ` : ""}${p.nom}`;
}

function Initiales({ p, taille = 34 }: { p: { prenom: string | null; nom: string; photo: string | null }; taille?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#4fa6fe] to-[#1d63e0] font-bold text-white"
      style={{ width: taille, height: taille, fontSize: taille * 0.36 }}
    >
      {p.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- domaine backend dynamique
        <img src={p.photo} alt="" className="h-full w-full object-cover" />
      ) : (
        `${(p.prenom ?? "").charAt(0)}${p.nom.charAt(0)}`.toUpperCase()
      )}
    </span>
  );
}

/** Qui est connecté en ce moment (app ouverte) et activité récente. */
export function SectionPresence({ presence }: { presence: NonNullable<TableauDeBordCommerciaux["presence"]> }) {
  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-brand-ink">
            <PointPresence enLigne={presence.en_ligne > 0} /> Présence des commerciaux
          </p>
          <p className="mt-0.5 text-[11px] text-brand-muted">
            « En ligne » = application ouverte (activité il y a moins de {Math.round(presence.seuil_secondes / 60)} min). Mis à jour toutes les 30 s.
          </p>
        </div>
        <Link href="/commerciaux/liste" className="text-xs font-semibold text-[color:var(--brand-blue-end)]">
          Voir la liste →
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          { label: "En ligne maintenant", valeur: presence.en_ligne, classe: "bg-emerald-50 text-emerald-700" },
          { label: "Actifs aujourd'hui", valeur: presence.actifs_aujourdhui, classe: "bg-sky-50 text-sky-700" },
          { label: "Actifs sur 7 jours", valeur: presence.actifs_7j, classe: "bg-slate-50 text-slate-700" },
        ].map((k) => (
          <div key={k.label} className={`rounded-xl p-3 ${k.classe}`}>
            <p className="text-2xl font-black">{k.valeur}</p>
            <p className="text-[11px] font-semibold">{k.label}</p>
          </div>
        ))}
      </div>

      {presence.recents.length === 0 ? (
        <p className="mt-4 text-center text-xs text-brand-muted">Aucune activité enregistrée pour l&apos;instant.</p>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {presence.recents.map((p) => (
            <Link key={p.user_id} href={`/commerciaux/${p.user_id}`} className="flex items-center gap-3 rounded-xl border border-brand-line p-2.5 transition hover:bg-[#F7F9FC]">
              <span className="relative">
                <Initiales p={p} />
                <span className="absolute -bottom-0.5 -right-0.5">
                  <PointPresence enLigne={p.en_ligne} taille={11} />
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-brand-ink">{nom(p)}</span>
                <span className="text-[10px] text-brand-muted">{p.categorie_commercial ? LIBELLE_CATEGORIE_COMMERCIAL[p.categorie_commercial] : "Commercial"}</span>
              </span>
              <BadgePresence enLigne={p.en_ligne} derniereActivite={p.derniere_activite} />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function CarteCategorie({ categorie, c, partCommission }: { categorie: CategorieCommercial; c: CommissionsCategorie; partCommission: number }) {
  const t = COULEURS_CATEGORIE[categorie];
  const lignes: [string, string][] = [
    ["Commerciaux ayant vendu", `${c.commerciaux_ayant_vendu} / ${c.commerciaux}`],
    ["Ventes", String(c.ventes)],
    ["Produits vendus", String(c.produits_vendus)],
    ["Commission moyenne / produit", `${formaterPrix(Math.round(c.commission_par_produit))} F`],
    ["Commission moyenne / vente", `${formaterPrix(Math.round(c.commission_par_vente))} F`],
    ["Commission moyenne / commercial", `${formaterPrix(Math.round(c.commission_moyenne_par_commercial))} F`],
    ["Coût en % du chiffre d'affaires", `${(c.part_du_ca * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`],
  ];
  return (
    <div className={`rounded-2xl border border-brand-line bg-gradient-to-b p-5 ${t.fond}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={`text-xs font-bold uppercase tracking-wide ${t.texte}`}>Commerciaux {categorie === "interne" ? "internes" : "indépendants"}</p>
          <p className="mt-1 text-[11px] text-brand-muted">
            {formaterPrix(c.taux_reference)} F par produit vendu{categorie === "independant" ? " (par défaut, réglable par produit)" : ""}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${t.puce}`}>{Math.round(partCommission * 100)} % des commissions</span>
      </div>
      <p className={`mt-3 text-3xl font-black ${t.texte}`}>{formaterPrix(c.commission_generee)} F</p>
      <p className="text-[11px] text-brand-muted">commissions générées sur la période · {formaterPrix(c.chiffre_affaires)} F de CA</p>
      <dl className="mt-4 divide-y divide-brand-line/70 text-xs">
        {lignes.map(([label, valeur]) => (
          <div key={label} className="flex items-center justify-between py-1.5">
            <dt className="text-brand-muted">{label}</dt>
            <dd className="font-bold text-brand-ink">{valeur}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ["Créditées", c.commission_creditee],
          ["Retirées", c.commission_retiree],
          ["Soldes", c.solde],
        ].map(([label, v]) => (
          <div key={label as string} className="rounded-xl bg-white/80 p-2">
            <p className="text-sm font-black text-brand-ink">{formaterPrix(v as number)} F</p>
            <p className="text-[10px] text-brand-muted">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Commissions : comparaison interne (1 000 F / produit) et indépendant
 * (2 500 F / produit par défaut), puis détail par commercial — ce qu'il a
 * vendu, ce que lui rapporte chaque vente, ce qui a été crédité, retiré et
 * ce qui reste sur son portefeuille.
 */
export function SectionCommissions({ token }: { token: string }) {
  const [periode, setPeriode] = useState<(typeof PERIODES)[number]["id"]>("mois");
  const [rapport, setRapport] = useState<RapportCommissionsCommerciaux | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let annule = false;
    apiFetch<RapportCommissionsCommerciaux>(`/admin/commerciaux/commissions?periode=${periode}`, { token })
      .then((r) => {
        if (!annule) {
          setRapport(r);
          setErreur(false);
        }
      })
      .catch(() => !annule && setErreur(true));
    return () => {
      annule = true;
    };
  }, [token, periode]);

  const totalGenere = Math.max(1, rapport?.totaux.commission_generee ?? 0);

  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-brand-ink">💰 Commissions des commerciaux</p>
          <p className="mt-0.5 text-[11px] text-brand-muted">
            Internes : {formaterPrix(1000)} F par produit vendu · Indépendants : {formaterPrix(2500)} F par produit vendu (par défaut). Commission créditée quand la commande est livrée.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PERIODES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriode(p.id)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${periode === p.id ? "bg-brand-ink text-white" : "border border-brand-line bg-white text-brand-muted"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {erreur ? (
        <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">Impossible de charger les commissions.</p>
      ) : !rapport ? (
        <p className="py-8 text-center text-sm text-brand-muted">Chargement des commissions…</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Commissions générées", `${formaterPrix(rapport.totaux.commission_generee)} F`, `${rapport.totaux.produits_vendus} produits · ${rapport.totaux.ventes} ventes`],
              ["Créditées (depuis toujours)", `${formaterPrix(rapport.totaux.commission_creditee)} F`, `${formaterPrix(rapport.totaux.commission_reprise)} F reprises (annulations)`],
              ["Retirées (depuis toujours)", `${formaterPrix(rapport.totaux.commission_retiree)} F`, "versées par Mobile Money"],
              ["Reste à payer (soldes)", `${formaterPrix(rapport.totaux.solde)} F`, "sur les portefeuilles"],
            ].map(([label, valeur, detail]) => (
              <div key={label} className="rounded-xl border border-brand-line p-3">
                <p className="text-[11px] font-semibold text-brand-muted">{label}</p>
                <p className="mt-1 text-lg font-black text-brand-ink">{valeur}</p>
                <p className="text-[10px] text-brand-muted">{detail}</p>
              </div>
            ))}
          </div>

          {/* Interne vs indépendant */}
          <div className="mt-4">
            <div className="flex h-3 overflow-hidden rounded-full bg-[#EEF1F6]">
              {(["interne", "independant"] as const).map((cat) =>
                rapport.par_categorie[cat].commission_generee > 0 ? (
                  <div
                    key={cat}
                    style={{ width: `${(rapport.par_categorie[cat].commission_generee / totalGenere) * 100}%`, background: COULEURS_CATEGORIE[cat].barre }}
                    title={`${LIBELLE_CATEGORIE_COMMERCIAL[cat]} : ${formaterPrix(rapport.par_categorie[cat].commission_generee)} F`}
                  />
                ) : null
              )}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {(["interne", "independant"] as const).map((cat) => (
                <CarteCategorie key={cat} categorie={cat} c={rapport.par_categorie[cat]} partCommission={rapport.par_categorie[cat].commission_generee / totalGenere} />
              ))}
            </div>
          </div>

          {/* Par commercial */}
          <div className="-mx-5 mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-y border-brand-line bg-[#F7F9FC] text-left text-[10px] font-bold uppercase tracking-wide text-brand-muted">
                  <th className="px-4 py-3">Commercial</th>
                  <th className="px-2.5 py-3">Taux</th>
                  <th className="px-2.5 py-3">Ventes</th>
                  <th className="px-2.5 py-3">Produits</th>
                  <th className="px-2.5 py-3" title="Commission générée ÷ produits vendus">Par produit</th>
                  <th className="px-2.5 py-3">Générée</th>
                  <th className="px-2.5 py-3">Créditée</th>
                  <th className="px-2.5 py-3">Retirée</th>
                  <th className="px-2.5 py-3">Solde</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-line">
                {rapport.par_commercial.map((l) => (
                  <tr key={l.user_id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-2.5">
                      <Link href={`/commerciaux/${l.user_id}`} className="flex items-center gap-2.5">
                        <Initiales p={l} taille={30} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-brand-ink">{nom(l)}</span>
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${COULEURS_CATEGORIE[l.categorie_commercial].puce}`}>
                            {LIBELLE_CATEGORIE_COMMERCIAL[l.categorie_commercial]}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-brand-muted">{formaterPrix(l.taux_reference)} F</td>
                    <td className="px-2.5 py-2.5 font-semibold text-brand-ink">{l.ventes}</td>
                    <td className="px-2.5 py-2.5 font-semibold text-brand-ink">{l.produits_vendus}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-brand-ink">{l.produits_vendus ? `${formaterPrix(Math.round(l.commission_par_produit))} F` : "—"}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 font-black text-brand-ink">{formaterPrix(l.commission_generee)} F</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-emerald-700">{formaterPrix(l.commission_creditee)} F</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-brand-muted">{formaterPrix(l.commission_retiree)} F</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 font-bold text-[color:var(--brand-blue-end)]">{formaterPrix(l.solde)} F</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-brand-line bg-[#F7F9FC] text-sm font-black text-brand-ink">
                  <td className="px-4 py-3">Total</td>
                  <td className="px-2.5 py-3" />
                  <td className="px-2.5 py-3">{rapport.totaux.ventes}</td>
                  <td className="px-2.5 py-3">{rapport.totaux.produits_vendus}</td>
                  <td className="px-2.5 py-3" />
                  <td className="whitespace-nowrap px-2.5 py-3">{formaterPrix(rapport.totaux.commission_generee)} F</td>
                  <td className="whitespace-nowrap px-2.5 py-3">{formaterPrix(rapport.totaux.commission_creditee)} F</td>
                  <td className="whitespace-nowrap px-2.5 py-3">{formaterPrix(rapport.totaux.commission_retiree)} F</td>
                  <td className="whitespace-nowrap px-2.5 py-3">{formaterPrix(rapport.totaux.solde)} F</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
