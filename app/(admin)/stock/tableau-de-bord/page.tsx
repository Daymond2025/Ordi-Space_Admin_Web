"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, dateHeure, fcfa, LIBELLES_MOUVEMENTS, pct, type DroitsStock, type LieuCourt, type MouvementStock } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Barres, BarresH } from "@/components/stock/Graphiques";
import { BarreFiltres, BoutonPrincipal, Carte, CarteListe, EnTete, Erreur, messageErreur, Montant, NonDispo, useFiltresStock } from "@/components/stock/ui";

type ProduitAlerte = { id: number; nom: string; photo_url: string | null; disponible: number; seuil_alerte: number };

type TableauDeBord = {
  cartes: {
    stock_propre: { valeur: number | null; unites: number };
    stock_depot: { valeur: number | null; unites: number };
    ventes: { colis: number; chiffre_affaires: number };
    marge: { valeur: number | null; pct: number | null; variation_pct: number | null } | null;
    ruptures: { nombre: number };
    pertes: { valeur: number | null; declarations: number };
  };
  par_lieu: (LieuCourt & { unites: number; reservees: number; disponibles: number; valeur: number | null })[];
  a_traiter: { cle: string; libelle: string; nombre: number; lien: string }[];
  derniers_mouvements: MouvementStock[];
  // Blocs enrichis (absents tant que le backend n'est pas à jour).
  tendance?: { granularite: "jour" | "semaine"; points: { date: string; colis: number; chiffre_affaires: number }[]; variation_ca_pct: number | null; panier_moyen: number | null };
  flux?: { entrees: number; transferts: number; livraisons: number; retours_clients: number; echecs_livraison: number; pertes: number };
  preparation?: { a_preparer: number; prete: number; chez_livreur: number; retours_a_confirmer: number; transferts_en_transit: number };
  alertes?: { ruptures: ProduitAlerte[]; ruptures_total: number; stock_faible: ProduitAlerte[]; stock_faible_total: number };
  top_produits?: { id: number | null; nom: string | null; photo_url: string | null; unites: number; chiffre_affaires: number; marge: number | null }[];
  categories?: { categorie: string; unites: number; valeur: number | null }[];
  valeur?: { unites_en_garde: number; vente: number; marge_attendue: number | null };
  dormants?: { seuil_jours: number; unites: number; valeur: number | null };
  dettes_fournisseurs?: number | null;
};

export default function TableauDeBordStock() {
  return <GardeStock page="tableau_de_bord">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { token } = useAuth();
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [donnees, setDonnees] = useState<{ cle: string; d: TableauDeBord } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const cle = chaineRequete({ date_debut: filtres.date_debut, date_fin: filtres.date_fin, lieu_id: filtres.lieu_id });

  useEffect(() => {
    if (!token) return;
    apiFetch<TableauDeBord>(`/admin/stock/tableau-de-bord${cle}`, { token })
      .then((d) => setDonnees({ cle, d }))
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, cle]);

  const d = donnees?.d;
  const voir = (page: DroitsStock["pages"][number]) => droits.pages.includes(page);

  return (
    <>
      <EnTete
        titre="Tableau de bord du stock"
        description="Ce que vaut le stock, où il se trouve, ce qui se vend et ce qui demande une action."
        action={voir("entrees") ? <BoutonPrincipal onClick={() => router.push("/stock/entrees/nouvelle")}>+ Nouvelle entrée</BoutonPrincipal> : undefined}
      />
      <BarreFiltres champs={["periode", "lieu"]} filtres={filtres} onChange={setFiltres} sansVue />
      <Erreur message={erreur} />

      {!d ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <>
          <Indicateurs d={d} />

          <div className="grid gap-5 xl:grid-cols-3">
            <Carte titre="Ventes de la période" className="xl:col-span-2" action={voir("statistiques") ? <LienVoir href="/stock/statistiques">Statistiques</LienVoir> : undefined}>
              <Ventes d={d} />
            </Carte>
            <Carte titre="À traiter">
              <ATraiter lignes={d.a_traiter} />
            </Carte>
          </div>

          {d.preparation || d.flux ? (
            <div className="grid gap-5 xl:grid-cols-2">
              {d.preparation ? (
                <Carte titre="Préparation et expéditions en cours" action={voir("sorties") ? <LienVoir href="/stock/sorties">Sorties</LienVoir> : undefined}>
                  <Preparation p={d.preparation} />
                </Carte>
              ) : null}
              {d.flux ? (
                <Carte titre="Mouvements de la période" action={voir("journal") ? <LienVoir href="/stock/journal">Journal</LienVoir> : undefined}>
                  <Flux f={d.flux} />
                </Carte>
              ) : null}
            </div>
          ) : null}

          {d.alertes || d.top_produits ? (
            <div className="grid gap-5 xl:grid-cols-2">
              {d.alertes ? (
                <Carte titre="Alertes de stock" action={<LienVoir href="/stock/produits?disponibilite=rupture">Ruptures</LienVoir>}>
                  <Alertes a={d.alertes} />
                </Carte>
              ) : null}
              {d.top_produits ? (
                <Carte titre="Meilleurs produits de la période">
                  <TopProduits lignes={d.top_produits} marges={droits.voit_marges} />
                </Carte>
              ) : null}
            </div>
          ) : null}

          <Carte titre="Stock par lieu" action={<span className="text-xs text-brand-muted">Cliquez un lieu pour voir ses produits</span>}>
            <Lieux
              lieux={d.par_lieu}
              prix={droits.voit_prix_achat}
              onChoisir={(id) => {
                setFiltres({ lieu_id: String(id) });
                router.push("/stock/produits");
              }}
            />
          </Carte>

          {d.categories || d.dormants || d.dettes_fournisseurs !== undefined ? (
            <div className="grid gap-5 xl:grid-cols-3">
              {d.categories ? (
                <Carte titre="Unités en stock par catégorie" className="xl:col-span-2">
                  {d.categories.length ? (
                    <BarresH
                      lignes={d.categories.map((c) => ({ label: c.categorie, v: c.unites, sous: c.valeur !== null ? `· ${fcfa(c.valeur)}` : undefined }))}
                      format={(v) => `${v} unité${v > 1 ? "s" : ""}`}
                    />
                  ) : (
                    <Vide>Aucune unité en stock.</Vide>
                  )}
                </Carte>
              ) : null}
              <div className="flex flex-col gap-5">
                {d.dormants ? (
                  <MiniCarte
                    titre="Stock dormant"
                    valeur={`${d.dormants.unites} unité${d.dormants.unites > 1 ? "s" : ""}`}
                    sous={
                      <>
                        Sans vente depuis plus de {d.dormants.seuil_jours} jours
                        {d.dormants.valeur !== null ? <> · <Montant v={d.dormants.valeur} /></> : null}
                      </>
                    }
                    ton={d.dormants.unites > 0 ? "orange" : "gris"}
                    lien={voir("statistiques") ? "/stock/statistiques" : undefined}
                  />
                ) : null}
                {d.dettes_fournisseurs !== undefined && d.dettes_fournisseurs !== null ? (
                  <MiniCarte titre="Dettes fournisseurs dues" valeur={<Montant v={d.dettes_fournisseurs} />} sous={d.dettes_fournisseurs > 0 ? <span className="font-semibold text-emerald-700">Payer les fournisseurs →</span> : "Achats et ventes en dépôt-vente ou sous-traitance"} ton={d.dettes_fournisseurs > 0 ? "rouge" : "gris"} lien={d.dettes_fournisseurs > 0 ? "/finance/fournisseurs" : undefined} />
                ) : null}
              </div>
            </div>
          ) : null}

          <Carte titre="Derniers mouvements" action={voir("journal") ? <LienVoir href="/stock/journal">Tout voir</LienVoir> : undefined}>
            <Mouvements lignes={d.derniers_mouvements} />
          </Carte>
        </>
      )}
    </>
  );
}

// --------------------------------------------------------------- éléments

type TonCarte = "bleu" | "vert" | "orange" | "rouge" | "gris" | "violet";
const BORDS: Record<TonCarte, string> = {
  bleu: "border-t-[color:var(--brand-blue-end)]",
  vert: "border-t-emerald-500",
  orange: "border-t-amber-500",
  rouge: "border-t-red-500",
  gris: "border-t-gray-300",
  violet: "border-t-violet-500",
};

function LienVoir({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm font-semibold text-[color:var(--brand-blue-end)] hover:underline">
      {children} →
    </Link>
  );
}

function Vide({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-brand-line px-4 py-8 text-center text-sm text-brand-muted">{children}</p>;
}

function MiniCarte({ titre, valeur, sous, ton = "bleu", lien }: { titre: string; valeur: ReactNode; sous?: ReactNode; ton?: TonCarte; lien?: string }) {
  const contenu = (
    <div className={`flex h-full flex-col gap-1 rounded-2xl border border-t-4 border-brand-line bg-white p-4 ${BORDS[ton]} ${lien ? "transition hover:-translate-y-0.5 hover:shadow-md" : ""}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">{titre}</p>
      <div className="text-xl font-extrabold text-brand-ink">{valeur}</div>
      {sous ? <div className="text-xs text-brand-muted">{sous}</div> : null}
    </div>
  );
  return lien ? <Link href={lien}>{contenu}</Link> : contenu;
}

function Variation({ v, suffixe = "vs période précédente" }: { v: number | null | undefined; suffixe?: string }) {
  if (v === null || v === undefined) return <span>variation non disponible</span>;
  return (
    <span className={v >= 0 ? "font-semibold text-emerald-700" : "font-semibold text-red-600"}>
      {v >= 0 ? "▲ +" : "▼ "}
      {pct(v)} <span className="font-normal text-brand-muted">{suffixe}</span>
    </span>
  );
}

function Indicateurs({ d }: { d: TableauDeBord }) {
  const c = d.cartes;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      <MiniCarte titre="Stock propre" valeur={<Montant v={c.stock_propre.valeur} />} sous={`${c.stock_propre.unites} unité(s) en achat-vente`} />
      <MiniCarte titre="Stock en dépôt" valeur={<Montant v={c.stock_depot.valeur} />} sous={`${c.stock_depot.unites} unité(s) en dépôt-vente`} ton="violet" />
      {d.valeur ? (
        <MiniCarte
          titre="Valeur de vente du stock"
          valeur={<Montant v={d.valeur.vente} />}
          sous={
            d.valeur.marge_attendue !== null ? (
              <>Marge attendue : <Montant v={d.valeur.marge_attendue} className={d.valeur.marge_attendue < 0 ? "text-red-600" : "text-emerald-700"} /></>
            ) : (
              `${d.valeur.unites_en_garde} unité(s) sous notre garde`
            )
          }
        />
      ) : null}
      <MiniCarte
        titre="Ventes de la période"
        valeur={<Montant v={c.ventes.chiffre_affaires} />}
        sous={
          <span className="flex flex-col gap-0.5">
            <span>
              {c.ventes.colis} colis livré(s)
              {d.tendance?.panier_moyen ? <> · panier moyen {fcfa(d.tendance.panier_moyen)}</> : null}
            </span>
            {d.tendance ? <Variation v={d.tendance.variation_ca_pct} /> : null}
          </span>
        }
        ton="vert"
      />
      {c.marge ? (
        <MiniCarte
          titre="Marge réelle"
          valeur={<Montant v={c.marge.valeur} />}
          sous={
            <span className="flex flex-col gap-0.5">
              <span>{pct(c.marge.pct) ?? <NonDispo />} du chiffre d’affaires</span>
              <Variation v={c.marge.variation_pct} />
            </span>
          }
          ton="vert"
        />
      ) : null}
      <MiniCarte titre="Pertes de la période" valeur={<Montant v={c.pertes.valeur} />} sous={`${c.pertes.declarations} déclaration(s) validée(s)`} ton={c.pertes.declarations > 0 ? "rouge" : "gris"} />
    </div>
  );
}

const jourCourt = (iso: string) => {
  const [, m, j] = iso.split("-");
  return `${j}/${m}`;
};

function Ventes({ d }: { d: TableauDeBord }) {
  const t = d.tendance;
  if (!t) {
    return <Vide>{d.cartes.ventes.colis} colis livré(s) sur la période.</Vide>;
  }
  const total = t.points.reduce((s, p) => s + p.colis, 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">Chiffre d’affaires</p>
          <p className="text-2xl font-extrabold text-brand-ink"><Montant v={d.cartes.ventes.chiffre_affaires} /></p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">Colis livrés</p>
          <p className="text-2xl font-extrabold text-brand-ink">{total}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">Panier moyen</p>
          <p className="text-2xl font-extrabold text-brand-ink">{t.panier_moyen ? fcfa(t.panier_moyen) : <NonDispo />}</p>
        </div>
      </div>
      {total === 0 ? (
        <Vide>Aucune vente livrée sur la période.</Vide>
      ) : (
        <Barres
          points={t.points.map((p) => ({
            x: t.granularite === "semaine" ? `sem. ${jourCourt(p.date)}` : jourCourt(p.date),
            y: p.chiffre_affaires,
            info: <span className="block text-brand-muted">{p.colis} colis</span>,
          }))}
          format={(v) => fcfa(v) ?? "0 FCFA"}
        />
      )}
    </div>
  );
}

function ATraiter({ lignes }: { lignes: TableauDeBord["a_traiter"] }) {
  const total = lignes.reduce((s, a) => s + a.nombre, 0);
  return (
    <div className="flex flex-col gap-3">
      <p className={`rounded-xl px-4 py-3 text-sm font-semibold ${total > 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
        {total > 0 ? `${total} action(s) en attente` : "Tout est à jour"}
      </p>
      <ul className="flex flex-col gap-2">
        {lignes.map((a) => (
          <li key={a.cle}>
            <Link
              href={a.lien}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition hover:-translate-y-0.5 hover:shadow-sm ${a.nombre > 0 ? "border-amber-200 bg-amber-50/60" : "border-brand-line"}`}
            >
              <span className="text-brand-ink">{a.libelle}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${a.nombre > 0 ? "bg-red-500 text-white" : "bg-gray-100 text-gray-500"}`}>{a.nombre}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Preparation({ p }: { p: NonNullable<TableauDeBord["preparation"]> }) {
  const etapes = [
    { label: "À préparer", n: p.a_preparer, lien: "/stock/sorties?onglet=a_preparer", ton: "bg-amber-50 text-amber-700 border-amber-200" },
    { label: "Prêtes", n: p.prete, lien: "/stock/sorties?onglet=prete", ton: "bg-blue-50 text-blue-700 border-blue-200" },
    { label: "Chez le livreur", n: p.chez_livreur, lien: "/stock/sorties?onglet=chez_livreur", ton: "bg-violet-50 text-violet-700 border-violet-200" },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 items-stretch gap-2">
        {etapes.map((e, i) => (
          <Link key={e.label} href={e.lien} className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-4 text-center transition hover:shadow-sm ${e.ton}`}>
            <span className="text-3xl font-extrabold">{e.n}</span>
            <span className="mt-1 text-xs font-semibold">{e.label}</span>
            {i < etapes.length - 1 ? <span className="absolute -right-2 top-1/2 z-10 -translate-y-1/2 text-brand-muted" aria-hidden="true">›</span> : null}
          </Link>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/stock/sorties?onglet=echouee" className={`rounded-xl border px-4 py-3 text-sm transition hover:shadow-sm ${p.retours_a_confirmer > 0 ? "border-red-200 bg-red-50 text-red-700" : "border-brand-line text-brand-ink"}`}>
          <span className="block text-xl font-extrabold">{p.retours_a_confirmer}</span>
          Retour(s) d’échec à confirmer
        </Link>
        <Link href="/stock/transferts?onglet=en_transit" className="rounded-xl border border-brand-line px-4 py-3 text-sm text-brand-ink transition hover:shadow-sm">
          <span className="block text-xl font-extrabold">{p.transferts_en_transit}</span>
          Transfert(s) en transit
        </Link>
      </div>
    </div>
  );
}

function Flux({ f }: { f: NonNullable<TableauDeBord["flux"]> }) {
  const tuiles = [
    { label: "Entrées", n: f.entrees, signe: "+", ton: "text-emerald-700" },
    { label: "Livraisons", n: f.livraisons, signe: "−", ton: "text-[color:var(--brand-blue-end)]" },
    { label: "Transferts", n: f.transferts, signe: "⇄", ton: "text-brand-ink" },
    { label: "Retours clients", n: f.retours_clients, signe: "↩", ton: "text-violet-700" },
    { label: "Échecs de livraison", n: f.echecs_livraison, signe: "!", ton: "text-amber-600" },
    { label: "Casse, perte, vol", n: f.pertes, signe: "×", ton: "text-red-600" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {tuiles.map((t) => (
        <div key={t.label} className="rounded-xl border border-brand-line px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">{t.label}</p>
          <p className={`mt-0.5 text-2xl font-extrabold ${t.ton}`}>
            <span className="mr-1 text-base font-bold opacity-60" aria-hidden="true">{t.signe}</span>
            {t.n}
          </p>
          <p className="text-[11px] text-brand-muted">unité(s)</p>
        </div>
      ))}
    </div>
  );
}

function Vignette({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="h-12 w-12 shrink-0 rounded-xl border border-brand-line object-cover" loading="lazy" />
  ) : (
    <span className="block h-12 w-12 shrink-0 rounded-xl bg-gray-100" />
  );
}

function Alertes({ a }: { a: NonNullable<TableauDeBord["alertes"]> }) {
  const groupe = (titre: string, total: number, lignes: ProduitAlerte[], ton: "rouge" | "orange") => (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-brand-ink">{titre}</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${total > 0 ? (ton === "rouge" ? "bg-red-500 text-white" : "bg-amber-500 text-white") : "bg-gray-100 text-gray-500"}`}>{total}</span>
      </div>
      {lignes.length === 0 ? (
        <p className="rounded-xl bg-gray-50 px-4 py-3 text-xs text-brand-muted">Aucun produit.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {lignes.map((p) => (
            <Link key={p.id} href={`/stock/produits/${p.id}`} className={`flex items-center gap-3 rounded-xl border p-2.5 transition hover:shadow-sm ${ton === "rouge" ? "border-red-100 bg-red-50/50" : "border-amber-100 bg-amber-50/50"}`}>
              <Vignette src={p.photo_url} />
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-semibold text-brand-ink">{p.nom}</span>
                <span className={`text-xs font-semibold ${ton === "rouge" ? "text-red-600" : "text-amber-700"}`}>
                  {p.disponible} dispo. · seuil {p.seuil_alerte}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
      {total > lignes.length ? <p className="mt-1 text-xs text-brand-muted">+ {total - lignes.length} autre(s)</p> : null}
    </div>
  );
  return (
    <div className="flex flex-col gap-5">
      {groupe("En rupture", a.ruptures_total, a.ruptures, "rouge")}
      {groupe("Stock faible (sous le seuil d’alerte)", a.stock_faible_total, a.stock_faible, "orange")}
    </div>
  );
}

function TopProduits({ lignes, marges }: { lignes: NonNullable<TableauDeBord["top_produits"]>; marges: boolean }) {
  if (lignes.length === 0) return <Vide>Aucune vente livrée sur la période.</Vide>;
  const max = Math.max(1, ...lignes.map((l) => l.chiffre_affaires));
  return (
    <ol className="flex flex-col gap-2">
      {lignes.map((l, i) => {
        const contenu = (
          <>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${i === 0 ? "bg-amber-400 text-white" : "bg-gray-100 text-brand-ink"}`}>{i + 1}</span>
            <Vignette src={l.photo_url} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 text-sm font-semibold text-brand-ink">{l.nom ?? "Produit"}</span>
              <span className="mt-1 block h-1.5 rounded-full bg-gray-100">
                <span className="block h-1.5 rounded-full bg-[color:var(--brand-blue-end)]" style={{ width: `${(l.chiffre_affaires / max) * 100}%` }} />
              </span>
              <span className="mt-1 block text-xs text-brand-muted">
                {l.unites} vendu(s)
                {marges && l.marge !== null ? <> · marge <span className={l.marge < 0 ? "text-red-600" : "text-emerald-700"}>{fcfa(l.marge)}</span></> : null}
              </span>
            </span>
            <span className="shrink-0 text-right text-sm font-bold text-brand-ink"><Montant v={l.chiffre_affaires} /></span>
          </>
        );
        return (
          <li key={l.id ?? i}>
            {l.id ? (
              <Link href={`/stock/produits/${l.id}`} className="flex items-center gap-3 rounded-xl border border-brand-line p-2.5 transition hover:shadow-sm">{contenu}</Link>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-brand-line p-2.5">{contenu}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Lieux({ lieux, prix, onChoisir }: { lieux: TableauDeBord["par_lieu"]; prix: boolean; onChoisir: (id: number) => void }) {
  if (lieux.length === 0) return <Vide>Aucun lieu actif. Créez l’entrepôt et les points relais dans Paramètres.</Vide>;
  const total = lieux.reduce((s, l) => s + l.unites, 0);
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {lieux.map((l) => {
        const part = total ? Math.round((l.unites / total) * 100) : 0;
        return (
          <CarteListe key={l.id} onClic={() => onChoisir(l.id)}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">{l.type === "entrepot" ? "Entrepôt" : "Point relais"}</p>
                <p className="truncate text-base font-bold text-brand-ink">{l.nom}</p>
              </div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${l.type === "entrepot" ? "bg-blue-50" : "bg-violet-50"}`} aria-hidden="true">
                {l.type === "entrepot" ? "🏭" : "🏪"}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-gray-50 py-2">
                <p className="text-lg font-extrabold text-brand-ink">{l.unites}</p>
                <p className="text-[10px] font-semibold uppercase text-brand-muted">Unités</p>
              </div>
              <div className="rounded-lg bg-emerald-50 py-2">
                <p className="text-lg font-extrabold text-emerald-700">{l.disponibles}</p>
                <p className="text-[10px] font-semibold uppercase text-emerald-700/80">Dispo.</p>
              </div>
              <div className="rounded-lg bg-amber-50 py-2">
                <p className="text-lg font-extrabold text-amber-700">{l.reservees}</p>
                <p className="text-[10px] font-semibold uppercase text-amber-700/80">Réservées</p>
              </div>
            </div>
            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-brand-muted">
                <span>{part} % du stock</span>
                {prix ? <Montant v={l.valeur} className="font-semibold text-brand-ink" /> : null}
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-gray-100">
                <div className="h-1.5 rounded-full bg-[color:var(--brand-blue-end)]" style={{ width: `${part}%` }} />
              </div>
            </div>
          </CarteListe>
        );
      })}
    </div>
  );
}

function Mouvements({ lignes }: { lignes: MouvementStock[] }) {
  if (lignes.length === 0) return <Vide>Aucun mouvement pour l’instant.</Vide>;
  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {lignes.map((m) => (
        <li key={m.id} className="flex items-start gap-3 rounded-xl border border-brand-line p-3">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[color:var(--brand-blue-end)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <p className="text-sm font-semibold text-brand-ink">
                {LIBELLES_MOUVEMENTS[m.type] ?? m.type}
                {m.quantite > 1 ? <span className="font-normal text-brand-muted"> × {m.quantite}</span> : null}
              </p>
              <p className="text-[11px] text-brand-muted">{dateHeure(m.date)}</p>
            </div>
            <p className="truncate text-sm text-brand-ink">
              {m.produit ? <Link href={`/stock/produits/${m.produit.id}`} className="hover:underline">{m.produit.nom}</Link> : "—"}
            </p>
            <p className="truncate text-xs text-brand-muted">
              {[m.de?.nom, m.vers?.nom].filter(Boolean).join(" → ") || "Lieu non renseigné"} · {m.fait_par}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
