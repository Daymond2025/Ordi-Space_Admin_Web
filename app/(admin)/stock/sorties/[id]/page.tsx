"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { dateHeure, duree, fcfa, rafraichirDroitsStock, STATUTS_UNITE, useOptionsStock, type UniteCourte } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { ChampScan } from "@/components/stock/Scanner";
import { Badge, BadgeStatut, Bouton, Carte, Champ, classeChamp, Confirmation, EnTete, Erreur, messageErreur, Modale, Montant, Succes, Texte } from "@/components/stock/ui";

type Sortie = {
  id: number;
  commande_id: number;
  heure_validation: string | null;
  minutes_ecoulees: number | null;
  en_retard: boolean;
  lieu: { id: number; nom: string } | null;
  commune_client: string | null;
  circuit: "direct" | "commercial";
  commercial: string | null;
  statut: string;
  sortie_sans_scan: boolean;
  retour_confirme: boolean;
  statut_commande: string | null;
  client: string | null;
  adresse: string | null;
  frais_client: number | null;
  cout_livreur: number | null;
  livreur: string | null;
  livreur_id: number | null;
  controles: Record<string, boolean> | null;
  motif_echec: string | null;
  cout_course_echec: number | null;
  motif_changement_lieu: string | null;
  unites: UniteCourte[];
  prete_le: string | null;
  remise_le: string | null;
  peut_changer_lieu: boolean;
};

const CONTROLES: Record<string, string> = {
  teste: "Testé et fonctionnel",
  chargeur: "Chargeur présent",
  logiciels: "Logiciels installés",
  emballage: "Emballage en bon état",
};
const MOTIFS_ECHEC: Record<string, string> = {
  client_absent: "Client absent",
  client_refuse: "Client a refusé",
  adresse_introuvable: "Adresse introuvable",
  autre: "Autre",
};
const norm = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");
const correspond = (u: UniteCourte, c: string) => [u.numero_serie_fabricant, u.numero_revendeur].some((n) => n && n.toUpperCase() === c);

export default function FicheSortie() {
  return <GardeStock page="sorties">{() => <Contenu />}</GardeStock>;
}

function Contenu() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const [s, setS] = useState<Sortie | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [scannes, setScannes] = useState<number[]>([]);
  const [controles, setControles] = useState<Record<string, boolean>>({});
  const [remise, setRemise] = useState<{ livreur_id: string; frais_client: string; cout_livreur: string } | null>(null);
  const [fenetre, setFenetre] = useState<"livree" | "echec" | "lieu" | null>(null);
  const [echec, setEchec] = useState({ motif: "", cout_course: "" });
  const [lieu, setLieu] = useState({ lieu_id: "", motif: "" });
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<Sortie>(`/admin/stock/sorties/${id}`, { token })
      .then((x) => {
        setS(x);
        setScannes([]);
        setRemise({ livreur_id: x.livreur_id ? String(x.livreur_id) : "", frais_client: x.frais_client !== null ? String(x.frais_client) : "", cout_livreur: "" });
      })
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);
  useEffect(charger, [charger]);

  if (!s || !remise) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;

  const suivies = s.unites.filter((u) => u.produit?.suivi_serie);
  const aScanner = s.statut === "a_preparer" ? suivies.filter((u) => u.statut === "reserve") : s.statut === "echouee" && !s.retour_confirme ? suivies.filter((u) => u.statut === "retour_attendu") : [];
  const tousScannes = aScanner.every((u) => scannes.includes(u.id));
  const controlesOk = Object.keys(CONTROLES).every((k) => controles[k]);
  const surcout = remise.cout_livreur !== "" ? Math.max(0, (Number(remise.cout_livreur) || 0) - (Number(remise.frais_client) || 0)) : null;

  function scanner(code: string) {
    const c = norm(code);
    const u = aScanner.find((x) => correspond(x, c));
    if (!u) {
      setErreur(s?.statut === "a_preparer" ? `Mauvaise unité : ${c} n’est pas l’unité réservée pour cette commande.` : `L’unité ${c} n’est pas attendue en retour.`);
      return;
    }
    setErreur(null);
    setScannes((x) => (x.includes(u.id) ? x : [...x, u.id]));
  }

  async function action(chemin: string, body: Record<string, unknown>, message: string) {
    if (!token || !s) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/stock/sorties/${s.id}/${chemin}`, { method: "POST", token, body });
      setFenetre(null);
      setSucces(message);
      rafraichirDroitsStock(token);
      charger();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnCours(false);
    }
  }

  const codesScannes = () => aScanner.filter((u) => scannes.includes(u.id)).map((u) => u.numero_serie_fabricant ?? u.numero_revendeur ?? "");

  return (
    <>
      <EnTete
        titre={`Commande #${s.commande_id}`}
        retour={<Link href="/stock/sorties">← Sorties et retours</Link>}
        action={s.peut_changer_lieu ? <Bouton ton="neutre" onClick={() => setFenetre("lieu")}>Changer de lieu</Bouton> : undefined}
      />
      <Succes message={succes} />
      <Erreur message={erreur} />

      <Carte>
        <div className="mb-3 flex flex-wrap gap-2">
          <BadgeStatut statut={s.statut} />
          {s.en_retard ? <Badge ton="rouge">En retard : {duree(s.minutes_ecoulees)}</Badge> : null}
          {s.sortie_sans_scan ? <Badge ton="orange">Sortie sans scan</Badge> : null}
          {s.circuit === "commercial" ? <Badge ton="bleu">Commercial : {s.commercial}</Badge> : <Badge ton="gris">Circuit direct</Badge>}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
          <div><dt className="text-xs text-brand-muted">Client</dt><dd className="font-semibold"><Texte v={s.client} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Commune</dt><dd><Texte v={s.commune_client} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Adresse</dt><dd><Texte v={s.adresse} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Lieu de sortie</dt><dd><Texte v={s.lieu?.nom} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Validée</dt><dd><Texte v={dateHeure(s.heure_validation)} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Prête</dt><dd><Texte v={dateHeure(s.prete_le)} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Remise au livreur</dt><dd><Texte v={s.remise_le ? `${dateHeure(s.remise_le)} · ${s.livreur ?? ""}` : null} /></dd></div>
          {s.cout_livreur !== null ? <div><dt className="text-xs text-brand-muted">Coût livreur / frais client</dt><dd><Montant v={s.cout_livreur} /> / <Montant v={s.frais_client} /></dd></div> : null}
        </dl>
        {s.motif_changement_lieu ? <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs">Lieu changé : {s.motif_changement_lieu}</p> : null}
        {s.motif_echec ? <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Échec : {MOTIFS_ECHEC[s.motif_echec] ?? s.motif_echec} · course : {fcfa(s.cout_course_echec) ?? "—"}</p> : null}
      </Carte>

      <Carte titre="Articles">
        <ul className="divide-y divide-brand-line">
          {s.unites.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="flex-1">
                <Link href={`/stock/unites/${u.id}`} className="font-semibold hover:underline">{u.produit?.nom}</Link>{" "}
                {u.produit?.suivi_serie ? <span className="font-mono text-xs text-brand-muted">{u.identifiant}</span> : null}
              </span>
              <Badge ton={STATUTS_UNITE[u.statut]?.ton ?? "gris"}>{STATUTS_UNITE[u.statut]?.label ?? u.statut}</Badge>
              {aScanner.some((x) => x.id === u.id) ? scannes.includes(u.id) ? <Badge ton="vert">✓ Scannée</Badge> : <Badge ton="orange">À scanner</Badge> : null}
            </li>
          ))}
        </ul>
      </Carte>

      {/* ------------------------------------------------ préparation */}
      {s.statut === "a_preparer" ? (
        <Carte titre="Préparer le colis">
          {aScanner.length > 0 ? (
            <div className="mb-4">
              <p className="mb-2 text-sm text-brand-muted">Scannez l’unité réservée : une autre unité est refusée.</p>
              <ChampScan onCode={scanner} continu grand libelle="Scanner l’unité" />
            </div>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(CONTROLES).map(([k, label]) => (
              <label key={k} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${controles[k] ? "border-emerald-300 bg-emerald-50" : "border-brand-line"}`}>
                <input type="checkbox" className="h-5 w-5" checked={Boolean(controles[k])} onChange={(e) => setControles((c) => ({ ...c, [k]: e.target.checked }))} />
                {label} <span className="text-red-500">*</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <Bouton
              ton="vert"
              className="px-6 py-3 text-base"
              disabled={!tousScannes || !controlesOk || enCours}
              onClick={() => action("preparer", { codes: codesScannes(), controles }, "Colis prêt : il attend le livreur.")}
            >
              {enCours ? "Patientez…" : "Prêt"}
            </Bouton>
          </div>
        </Carte>
      ) : null}

      {/* ------------------------------------------------ remise au livreur */}
      {s.statut === "prete" ? (
        <Carte titre="Remettre au livreur">
          <div className="grid gap-4 md:grid-cols-3">
            <Champ label="Livreur" requis>
              <select className={classeChamp} value={remise.livreur_id} onChange={(e) => setRemise({ ...remise, livreur_id: e.target.value })}>
                <option value="">Choisir…</option>
                {options?.livreurs.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
              </select>
            </Champ>
            <Champ label="Frais payés par le client">
              <input type="number" min={0} className={classeChamp} value={remise.frais_client} onChange={(e) => setRemise({ ...remise, frais_client: e.target.value })} />
            </Champ>
            <Champ label="Coût réel demandé par le livreur" requis>
              <input type="number" min={0} className={classeChamp} value={remise.cout_livreur} onChange={(e) => setRemise({ ...remise, cout_livreur: e.target.value })} />
            </Champ>
          </div>
          {surcout !== null ? (
            <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${surcout > 0 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
              {surcout > 0 ? `Surcoût de livraison à la charge d’Ordi’Space : ${fcfa(surcout)}` : "Aucun surcoût : les frais du client couvrent la course."}
            </p>
          ) : null}
          <div className="mt-4 flex justify-end">
            <Bouton
              className="px-6 py-3 text-base"
              disabled={!remise.livreur_id || remise.cout_livreur === "" || enCours}
              onClick={() =>
                action(
                  "remettre",
                  { livreur_id: Number(remise.livreur_id), frais_client: remise.frais_client === "" ? null : Number(remise.frais_client), cout_livreur: Number(remise.cout_livreur) },
                  "Colis remis au livreur.",
                )
              }
            >
              Remettre au livreur
            </Bouton>
          </div>
        </Carte>
      ) : null}

      {s.statut === "chez_livreur" ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Bouton ton="rouge" className="px-6 py-3 text-base" onClick={() => setFenetre("echec")}>Échec de livraison</Bouton>
          <Bouton ton="vert" className="px-6 py-3 text-base" onClick={() => setFenetre("livree")}>Livrée</Bouton>
        </div>
      ) : null}

      {/* ------------------------------------------------ retour après échec */}
      {s.statut === "echouee" && !s.retour_confirme ? (
        <Carte titre="Confirmer le retour au lieu d’origine">
          {aScanner.length > 0 ? <ChampScan onCode={scanner} continu grand libelle="Scanner le retour" /> : <p className="text-sm text-brand-muted">Aucune unité suivie à scanner.</p>}
          <div className="mt-4 flex justify-end">
            <Bouton ton="vert" disabled={!tousScannes || enCours} onClick={() => action("retour", { codes: codesScannes() }, "Retour confirmé : les unités sont de nouveau dans le lieu.")}>
              Confirmer le retour
            </Bouton>
          </div>
        </Carte>
      ) : null}

      {fenetre === "livree" ? (
        <Confirmation
          titre="Confirmer la livraison"
          ton="vert"
          enCours={enCours}
          onFermer={() => setFenetre(null)}
          onConfirmer={() => action("livree", {}, "Commande livrée : vente enregistrée, garantie démarrée et marge calculée.")}
          message="La commande passe « livrée » : commissions, garantie et marge réelle du colis sont calculées."
        />
      ) : null}
      {fenetre === "echec" ? (
        <Confirmation
          titre="Échec de livraison"
          ton="rouge"
          enCours={enCours}
          desactive={!echec.motif || echec.cout_course === ""}
          onFermer={() => setFenetre(null)}
          onConfirmer={() => action("echec", { motif: echec.motif, cout_course: Number(echec.cout_course) }, "Échec enregistré : le retour doit être confirmé par scan.")}
          message="Les unités repartent vers le lieu d’origine ; le coût de la course s’ajoute à leurs coûts."
        >
          <div className="grid gap-3">
            <Champ label="Motif" requis>
              <select className={classeChamp} value={echec.motif} onChange={(e) => setEchec({ ...echec, motif: e.target.value })}>
                <option value="">Choisir…</option>
                {Object.entries(MOTIFS_ECHEC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Champ>
            <Champ label="Coût de la course non payée" requis aide="0 si aucun.">
              <input type="number" min={0} className={classeChamp} value={echec.cout_course} onChange={(e) => setEchec({ ...echec, cout_course: e.target.value })} />
            </Champ>
          </div>
        </Confirmation>
      ) : null}
      {fenetre === "lieu" ? (
        <Modale titre="Changer le lieu de sortie" onFermer={() => setFenetre(null)}>
          <div className="grid gap-3">
            <Champ label="Nouveau lieu" requis>
              <select className={classeChamp} value={lieu.lieu_id} onChange={(e) => setLieu({ ...lieu, lieu_id: e.target.value })}>
                <option value="">Choisir…</option>
                {options?.lieux.filter((l) => l.statut === "actif" && l.id !== s.lieu?.id).map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
              </select>
            </Champ>
            <Champ label="Motif" requis>
              <textarea className={classeChamp} rows={3} value={lieu.motif} onChange={(e) => setLieu({ ...lieu, motif: e.target.value })} />
            </Champ>
            <div className="flex justify-end gap-2">
              <Bouton ton="neutre" onClick={() => setFenetre(null)}>Annuler</Bouton>
              <Bouton
                disabled={!lieu.lieu_id || lieu.motif.trim().length < 5 || enCours}
                onClick={() => action("changer-lieu", { lieu_id: Number(lieu.lieu_id), motif: lieu.motif }, "Lieu de sortie modifié : la réservation a été déplacée.")}
              >
                Changer
              </Bouton>
            </div>
          </div>
        </Modale>
      ) : null}
    </>
  );
}
