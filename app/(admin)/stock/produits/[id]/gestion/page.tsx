"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  dateHeure,
  dateJ,
  ETATS,
  libelleType,
  LIBELLES_MOUVEMENTS,
  pct,
  rafraichirDroitsStock,
  STATUTS_UNITE,
  useOptionsStock,
  type DroitsStock,
  type MouvementStock,
  type UniteCourte,
} from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { FormulaireProduit } from "@/components/stock/FormulaireProduit";
import { ChampScan } from "@/components/stock/Scanner";
import { Badge, Bouton, BoutonPrincipal, Carte, Champ, classeChamp, EnTete, Erreur, messageErreur, Modale, Montant, Onglets, Succes, Tableau, Texte } from "@/components/stock/ui";

type Fiche = {
  produit: {
    id: number; nom: string; photo_url: string | null; categorie_id: number | null; categorie_nom: string | null; marque: string; modele: string;
    processeur: string | null; memoire_ram: string | null; stockage: string | null; ecran: string | null; etat: string; suivi_serie: boolean;
    catalogues: string[] | null; garantie_mois: number; seuil_alerte: number; produit_id: number | null;
  };
  reference: { type_transaction: string | null; fournisseur: string | null; prix_achat: number | null; prix_vente: number | null; source: "stock" | "catalogue" | null };
  catalogue_non_identifie: number;
  catalogue_vente: { id: number; nom: string; quantite_stock: number } | null;
  par_lieu: { id: number; nom: string; type: string; physique: number; reserve: number; disponible: number; publie: number; publie_oui: boolean; valeur?: number }[];
  unites: UniteCourte[];
  mouvements: MouvementStock[];
  peut_distribuer: boolean;
  peut_modifier: boolean;
};

export default function FicheProduitStock() {
  return <GardeStock page="produits">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<"lieux" | "unites" | "mouvements">("lieux");
  // Ouverture directe depuis la fiche du gestionnaire de stock (?action=distribuer ou modifier).
  const action = useSearchParams().get("action");
  const [distribuer, setDistribuer] = useState(action === "distribuer");
  const [modifier, setModifier] = useState(action === "modifier");
  const [succes, setSucces] = useState<string | null>(null);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<Fiche>(`/admin/stock/produits/${id}`, { token }).then(setFiche).catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);
  useEffect(charger, [charger]);

  if (!fiche) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;
  const p = fiche.produit;
  const r = fiche.reference;
  const marge = r.prix_achat !== null && r.prix_vente !== null ? r.prix_vente - r.prix_achat : null;
  const nonPubliees = fiche.par_lieu.reduce((t, l) => t + l.disponible - l.publie, 0);

  return (
    <>
      <EnTete
        titre={p.nom}
        retour={<Link href={`/stock/produits/${id}`}>← Fiche du produit</Link>}
        action={
          <>
            {fiche.peut_modifier ? <Bouton ton="neutre" onClick={() => setModifier(true)}>Modifier</Bouton> : null}
            {fiche.peut_distribuer ? <BoutonPrincipal onClick={() => setDistribuer(true)} className="px-6 py-2.5 text-base">Distribuer</BoutonPrincipal> : null}
          </>
        }
      />
      <Succes message={succes} />
      <Erreur message={erreur} />

      <Carte>
        <div className="flex flex-col gap-5 sm:flex-row">
          {p.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.photo_url} alt={p.nom} className="h-40 w-40 shrink-0 rounded-2xl border border-brand-line object-cover" />
          ) : (
            <div className="h-40 w-40 shrink-0 rounded-2xl bg-gray-100" />
          )}
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Badge ton="bleu">{ETATS[p.etat] ?? p.etat}</Badge>
              {r.type_transaction ? <Badge ton="gris">{libelleType(r.type_transaction)}</Badge> : null}
              {p.suivi_serie ? <Badge ton="gris">Suivi par n° de série</Badge> : <Badge ton="gris">Suivi en quantité</Badge>}
              {nonPubliees > 0 ? <Badge ton="orange">{nonPubliees} unité(s) non publiée(s)</Badge> : null}
              {fiche.catalogue_non_identifie > 0 ? <Badge ton="gris">{fiche.catalogue_non_identifie} au catalogue, sans n° de série saisi</Badge> : null}
            </div>
            {r.source === "catalogue" ? (
              <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
                Fournisseur et prix repris du catalogue : aucune entrée de stock n’a encore été validée pour ce produit. Saisissez une entrée pour identifier les appareils par numéro de série.
              </p>
            ) : null}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
              <div><dt className="text-xs text-brand-muted">Fournisseur</dt><dd className="font-semibold"><Texte v={r.fournisseur} /></dd></div>
              {droits.voit_prix_achat ? <div><dt className="text-xs text-brand-muted">Prix d’achat</dt><dd className="font-semibold"><Montant v={r.prix_achat} /></dd></div> : null}
              <div><dt className="text-xs text-brand-muted">Prix de vente</dt><dd className="font-semibold"><Montant v={r.prix_vente} /></dd></div>
              {droits.voit_prix_achat ? (
                <div>
                  <dt className="text-xs text-brand-muted">Marge d’entrée</dt>
                  <dd className="font-semibold"><Montant v={marge} /> {marge !== null && r.prix_vente ? <span className="text-xs text-brand-muted">({pct(Math.round((marge / r.prix_vente) * 1000) / 10)})</span> : null}</dd>
                </div>
              ) : null}
              <div><dt className="text-xs text-brand-muted">Catégorie</dt><dd><Texte v={p.categorie_nom} /></dd></div>
              <div><dt className="text-xs text-brand-muted">Garantie</dt><dd>{p.garantie_mois ? `${p.garantie_mois} mois` : "Sans garantie"}</dd></div>
              <div><dt className="text-xs text-brand-muted">Seuil d’alerte</dt><dd>{p.seuil_alerte}</dd></div>
              <div>
                <dt className="text-xs text-brand-muted">Catalogue de vente</dt>
                <dd>{fiche.catalogue_vente ? `Publié (stock catalogue : ${fiche.catalogue_vente.quantite_stock})` : "Non publié"}</dd>
              </div>
            </dl>
          </div>
        </div>
      </Carte>

      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "lieux", label: "Stock par lieu" },
          ...(p.suivi_serie ? [{ id: "unites" as const, label: `Unités (${fiche.unites.length})` }] : []),
          { id: "mouvements", label: "Mouvements" },
        ]}
      />

      {onglet === "lieux" ? (
        <Tableau
          lignes={fiche.par_lieu}
          cle={(l) => l.id}
          vide="Aucun lieu actif."
          colonnes={[
            { titre: "Lieu", rendu: (l) => <span className="font-semibold">{l.nom}</span> },
            { titre: "Physique", classe: "text-right", rendu: (l) => l.physique },
            { titre: "Réservé", classe: "text-right", rendu: (l) => l.reserve },
            { titre: "Disponible", carte: "pied" as const, classe: "text-right", rendu: (l) => <Badge ton={l.disponible > 0 ? "vert" : "rouge"}>{l.disponible}</Badge> },
            { titre: "Publié", rendu: (l) => (l.physique === 0 ? <span className="text-xs text-brand-muted">—</span> : l.disponible > 0 && l.publie < l.disponible ? <Badge ton="orange">Non ({l.disponible - l.publie})</Badge> : <Badge ton="vert">Oui</Badge>) },
            ...(droits.voit_prix_achat ? [{ titre: "Valeur", carte: "pied" as const, classe: "text-right", rendu: (l: Fiche["par_lieu"][number]) => <Montant v={l.valeur ?? null} /> }] : []),
          ]}
        />
      ) : null}

      {onglet === "unites" ? (
        <Tableau
          lignes={fiche.unites}
          cle={(u) => u.id}
          onClic={(u) => router.push(`/stock/unites/${u.id}`)}
          vide="Aucune unité pour ce produit."
          colonnes={[
            { titre: "Numéro de série", carte: "titre" as const, rendu: (u) => <span className="font-mono text-xs font-semibold">{u.identifiant}</span> },
            { titre: "Lieu actuel", rendu: (u) => <Texte v={u.lieu?.nom} /> },
            { titre: "Statut", carte: "statut" as const, rendu: (u) => <Badge ton={STATUTS_UNITE[u.statut]?.ton ?? "gris"}>{STATUTS_UNITE[u.statut]?.label ?? u.statut}</Badge> },
            { titre: "Date d’entrée", rendu: (u) => <Texte v={dateJ(u.date_entree)} /> },
            ...(droits.voit_prix_achat ? [{ titre: "Coûts antérieurs", classe: "text-right", rendu: (u: UniteCourte) => <Montant v={u.couts_anterieurs} /> }] : []),
          ]}
        />
      ) : null}

      {onglet === "mouvements" ? (
        <Tableau
          lignes={fiche.mouvements}
          cle={(m) => m.id}
          vide="Aucun mouvement."
          colonnes={[
            { titre: "Date", rendu: (m) => dateHeure(m.date) },
            { titre: "Type", rendu: (m) => LIBELLES_MOUVEMENTS[m.type] ?? m.type },
            { titre: "Unité", rendu: (m) => <Texte v={m.unite?.identifiant} /> },
            { titre: "Quantité", classe: "text-right", rendu: (m) => m.quantite },
            { titre: "Lieu", rendu: (m) => <Texte v={[m.de?.nom, m.vers?.nom].filter(Boolean).join(" → ") || null} /> },
            { titre: "Auteur", rendu: (m) => m.fait_par },
          ]}
        />
      ) : null}

      {distribuer ? (
        <FenetreDistribuer
          fiche={fiche}
          onFermer={() => setDistribuer(false)}
          onFait={(m) => {
            setDistribuer(false);
            setSucces(m);
            rafraichirDroitsStock(token);
            charger();
          }}
        />
      ) : null}
      {modifier ? (
        <Modale titre="Modifier le produit" onFermer={() => setModifier(false)} large>
          <p className="mb-4 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">Le prix d’achat n’est jamais modifiable ici : il est porté et verrouillé par chaque entrée validée.</p>
          <FormulaireProduit
            initial={{
              id: p.id, categorie_id: String(p.categorie_id ?? ""), marque: p.marque, modele: p.modele, processeur: p.processeur ?? "",
              memoire_ram: p.memoire_ram ?? "", stockage: p.stockage ?? "", ecran: p.ecran ?? "", etat: p.etat, suivi_serie: p.suivi_serie,
              garantie_mois: String(p.garantie_mois), seuil_alerte: String(p.seuil_alerte), produit_id: p.produit_id ? String(p.produit_id) : "", photo_url: p.photo_url,
            }}
            onEnregistre={() => {
              setModifier(false);
              setSucces("Fiche produit mise à jour.");
              charger();
            }}
            onAnnuler={() => setModifier(false)}
          />
        </Modale>
      ) : null}
    </>
  );
}

const CATALOGUES = [
  { id: "commerciaux", label: "Application commerciaux" },
  { id: "livreurs", label: "Application livreurs" },
  { id: "client", label: "Application client" },
  { id: "site", label: "Site" },
];

/** Fenêtre « Distribuer » : publier sur les catalogues choisis et/ou transférer vers un point relais. */
function FenetreDistribuer({ fiche, onFermer, onFait }: { fiche: Fiche; onFermer: () => void; onFait: (message: string) => void }) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const p = fiche.produit;
  const entrepot = fiche.par_lieu.find((l) => l.type === "entrepot") ?? fiche.par_lieu[0];
  const [publier, setPublier] = useState(true);
  const [catalogues, setCatalogues] = useState<string[]>(p.catalogues?.length ? p.catalogues : ["commerciaux", "livreurs", "client", "site"]);
  const [transferer, setTransferer] = useState(false);
  const [depart, setDepart] = useState(entrepot ? String(entrepot.id) : "");
  const [arrivee, setArrivee] = useState("");
  const [transporteur, setTransporteur] = useState("");
  const [coches, setCoches] = useState<number[]>([]);
  const [scannes, setScannes] = useState<string[]>([]);
  const [quantite, setQuantite] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const disponibles = fiche.unites.filter((u) => u.statut === "en_stock" && String(u.lieu?.id) === depart);
  const nonPubliees = fiche.par_lieu.reduce((t, l) => t + l.disponible - l.publie, 0);
  const tousScannes = coches.every((id) => {
    const u = disponibles.find((x) => x.id === id);
    return u && scannes.some((c) => [u.numero_serie_fabricant, u.numero_revendeur].filter(Boolean).map((x) => x!.toUpperCase()).includes(c.toUpperCase().replace(/\s+/g, "")));
  });
  const transfertPret = !transferer || (arrivee && arrivee !== depart && transporteur.trim() && (p.suivi_serie ? coches.length > 0 && tousScannes : Number(quantite) > 0));
  const publierPret = !publier || catalogues.length > 0;
  const pret = (publier || transferer) && transfertPret && publierPret;

  function scanner(code: string) {
    const c = code.trim().toUpperCase().replace(/\s+/g, "");
    const u = disponibles.find((x) => [x.numero_serie_fabricant, x.numero_revendeur].filter(Boolean).map((v) => v!.toUpperCase()).includes(c));
    if (!u) {
      setErreur(`Le numéro ${code} ne correspond à aucune unité disponible dans le lieu de départ.`);
      return;
    }
    setErreur(null);
    setScannes((s) => (s.includes(c) ? s : [...s, c]));
    setCoches((s) => (s.includes(u.id) ? s : [...s, u.id]));
  }

  async function confirmer() {
    if (!token || !pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await apiFetch<{ publiees: number; transfert: { id: number; numero: string } | null }>(`/admin/stock/produits/${p.id}/distribuer`, {
        method: "POST",
        token,
        body: {
          publier, catalogues, transferer,
          lieu_depart_id: transferer ? Number(depart) : null, lieu_arrivee_id: transferer ? Number(arrivee) : null,
          unites: coches, codes: scannes, quantite: Number(quantite) || 0, transporte_par: transporteur,
        },
      });
      onFait([publier ? `${r.publiees} unité(s) publiée(s).` : "", r.transfert ? `Transfert ${r.transfert.numero} parti : à réceptionner au point relais.` : ""].filter(Boolean).join(" "));
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Modale titre="Distribuer" onFermer={onFermer} large>
      <div className="flex flex-col gap-5">
        <label className="flex items-start gap-3 rounded-2xl border border-brand-line p-4">
          <input type="checkbox" checked={publier} onChange={(e) => setPublier(e.target.checked)} className="mt-1 h-4 w-4" />
          <span className="flex-1">
            <span className="block font-bold text-brand-ink">1. Publier</span>
            <span className="block text-xs text-brand-muted">
              {nonPubliees} unité(s) en stock non publiée(s). {fiche.catalogue_vente ? "Le produit existe déjà au catalogue : seul son stock disponible augmente." : "Le produit sera créé dans le catalogue de vente."}
            </span>
            {publier ? (
              <span className="mt-3 grid grid-cols-2 gap-2">
                {CATALOGUES.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={catalogues.includes(c.id)} onChange={(e) => setCatalogues((s) => (e.target.checked ? [...s, c.id] : s.filter((x) => x !== c.id)))} />
                    {c.label}
                  </label>
                ))}
              </span>
            ) : null}
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl border border-brand-line p-4">
          <input type="checkbox" checked={transferer} onChange={(e) => setTransferer(e.target.checked)} className="mt-1 h-4 w-4" />
          <span className="block flex-1 font-bold text-brand-ink">2. Transférer vers un point relais</span>
        </label>
        {transferer ? (
          <div className="-mt-3 flex flex-col gap-4 rounded-2xl border border-t-0 border-brand-line p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Champ label="Depuis" requis>
                <select className={classeChamp} value={depart} onChange={(e) => (setDepart(e.target.value), setCoches([]), setScannes([]))}>
                  {fiche.par_lieu.map((l) => <option key={l.id} value={l.id}>{l.nom} ({l.disponible})</option>)}
                </select>
              </Champ>
              <Champ label="Point relais destinataire" requis>
                <select className={classeChamp} value={arrivee} onChange={(e) => setArrivee(e.target.value)}>
                  <option value="">Choisir…</option>
                  {options?.lieux.filter((l) => l.statut === "actif" && String(l.id) !== depart).map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
                </select>
              </Champ>
              <Champ label="Transporté par" requis>
                <input className={classeChamp} value={transporteur} onChange={(e) => setTransporteur(e.target.value)} placeholder="Nom du livreur ou de l’agent" />
              </Champ>
            </div>
            {p.suivi_serie ? (
              <>
                <ChampScan onCode={scanner} continu />
                <ul className="max-h-60 divide-y divide-brand-line overflow-y-auto rounded-xl border border-brand-line">
                  {disponibles.length === 0 ? <li className="px-3 py-4 text-center text-sm text-brand-muted">Aucune unité disponible dans ce lieu.</li> : null}
                  {disponibles.map((u) => {
                    const scanne = scannes.some((c) => [u.numero_serie_fabricant, u.numero_revendeur].filter(Boolean).map((x) => x!.toUpperCase()).includes(c));
                    return (
                      <li key={u.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <input type="checkbox" checked={coches.includes(u.id)} onChange={(e) => setCoches((s) => (e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id)))} />
                        <span className="flex-1 font-mono text-xs">{u.identifiant}</span>
                        {coches.includes(u.id) ? scanne ? <Badge ton="vert">Scannée</Badge> : <Badge ton="orange">À scanner</Badge> : null}
                      </li>
                    );
                  })}
                </ul>
                {coches.length > 0 && !tousScannes ? <p className="text-xs text-amber-700">Scannez chaque unité cochée avant de transférer.</p> : null}
              </>
            ) : (
              <Champ label="Quantité" requis aide={`${disponibles.length} disponible(s) dans ce lieu.`}>
                <input type="number" min={1} max={disponibles.length} className={classeChamp} value={quantite} onChange={(e) => setQuantite(e.target.value)} />
              </Champ>
            )}
          </div>
        ) : null}

        <Erreur message={erreur} />
        <div className="flex justify-end gap-2">
          <Bouton ton="neutre" onClick={onFermer}>Annuler</Bouton>
          <Bouton onClick={confirmer} disabled={!pret || envoi}>
            {envoi ? "Patientez…" : publier && transferer ? "Publier et transférer" : transferer ? "Transférer" : "Publier"}
          </Bouton>
        </div>
      </div>
    </Modale>
  );
}
