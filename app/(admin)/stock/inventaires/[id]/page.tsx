"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { rafraichirDroitsStock, type DroitsStock, type LieuCourt } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { ChampScan } from "@/components/stock/Scanner";
import { Badge, BadgeStatut, Bouton, Carte, Champ, classeChamp, Confirmation, EnTete, Erreur, messageErreur, Montant, Succes, Tableau } from "@/components/stock/ui";

type LigneResultat = {
  stock_produit_id: number;
  produit: string | null;
  theorique: number;
  compte: number;
  ecart: number;
  ecart_valeur: number | null;
  identifiants_manquants?: string[];
};
type Inventaire = {
  id: number;
  lieu: LieuCourt | null;
  statut: string;
  scannes: { code: string; unite_id: number | null; produit: string | null; inconnu: boolean }[];
  accessoires: { id: number; nom: string; compte: number }[];
  resultat: {
    lignes: LigneResultat[];
    total_unites: number;
    total_valeur: number | null;
    hors_lieu: { identifiant: string; produit: string; statut: string; lieu: string | null }[];
    inconnus: string[];
  } | null;
  peut_envoyer: boolean;
};

export default function FicheInventaire() {
  return <GardeStock page="declarations">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [inv, setInv] = useState<Inventaire | null>(null);
  const [quantites, setQuantites] = useState<Record<number, string>>({});
  const [dernier, setDernier] = useState<{ code: string; message: string | null } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [fenetre, setFenetre] = useState<"terminer" | "envoyer" | null>(null);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<Inventaire>(`/admin/stock/inventaires/${id}`, { token })
      .then((x) => {
        setInv(x);
        setQuantites(Object.fromEntries(x.accessoires.map((a) => [a.id, a.compte ? String(a.compte) : ""])));
      })
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);
  useEffect(charger, [charger]);

  if (!inv) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;
  const enComptage = inv.statut === "en_cours";

  async function compter(body: Record<string, unknown>) {
    if (!token || !inv) return null;
    setErreur(null);
    try {
      return await apiFetch<{ message: string | null; nombre_scannes: number }>(`/admin/stock/inventaires/${inv.id}/compter`, { method: "POST", token, body });
    } catch (e) {
      setErreur(messageErreur(e));
      return null;
    }
  }

  async function scanner(code: string) {
    const r = await compter({ code });
    if (r) {
      setDernier({ code, message: r.message });
      charger();
    }
  }

  async function etape(chemin: "terminer" | "envoyer") {
    if (!token || !inv) return;
    setEnCours(true);
    setErreur(null);
    try {
      if (chemin === "terminer") {
        const ok = await compter({ quantites: Object.fromEntries(Object.entries(quantites).map(([k, v]) => [k, Number(v) || 0])) });
        if (!ok) return;
      }
      await apiFetch(`/admin/stock/inventaires/${inv.id}/${chemin}`, { method: "POST", token });
      setFenetre(null);
      setSucces(chemin === "terminer" ? "Comptage terminé : voici les écarts." : "Écarts envoyés au DG : chaque écart devient une correction à valider.");
      rafraichirDroitsStock(token);
      charger();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <EnTete titre={`Inventaire · ${inv.lieu?.nom ?? ""}`} retour={<Link href="/stock/declarations">← Déclarations et inventaire</Link>} action={<BadgeStatut statut={inv.statut} />} />
      <Succes message={succes} />
      <Erreur message={erreur} />

      {enComptage ? (
        <>
          <Carte titre={`Comptage : ${inv.scannes.length} unité(s) scannée(s)`}>
            <p className="mb-3 text-sm text-brand-muted">Scannez chaque appareil présent physiquement. La quantité attendue n’est pas affichée pendant le comptage.</p>
            <ChampScan onCode={scanner} continu grand libelle="Scanner" />
            {dernier ? (
              <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${dernier.message?.includes("inconnu") ? "bg-red-50 text-red-700" : dernier.message === "Déjà scanné." ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                {dernier.code} : {dernier.message}
              </p>
            ) : null}
            {inv.scannes.length > 0 ? (
              <ul className="mt-4 max-h-72 divide-y divide-brand-line overflow-y-auto rounded-xl border border-brand-line">
                {[...inv.scannes].reverse().map((s) => (
                  <li key={s.code} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="font-mono text-xs">{s.code}</span>
                    <span className="flex-1 text-brand-muted">{s.produit ?? ""}</span>
                    {s.inconnu ? <Badge ton="rouge">Inconnu</Badge> : null}
                    <button type="button" className="text-xs font-semibold text-red-600" onClick={async () => (await compter({ retirer_code: s.code })) && charger()}>Retirer</button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Carte>
          {inv.accessoires.length > 0 ? (
            <Carte titre="Accessoires comptés">
              <div className="grid gap-3 md:grid-cols-3">
                {inv.accessoires.map((a) => (
                  <Champ key={a.id} label={a.nom}>
                    <input type="number" min={0} className={classeChamp} value={quantites[a.id] ?? ""} onChange={(e) => setQuantites((q) => ({ ...q, [a.id]: e.target.value }))} />
                  </Champ>
                ))}
              </div>
            </Carte>
          ) : null}
          <div className="flex justify-end">
            <Bouton className="px-6 py-3 text-base" onClick={() => setFenetre("terminer")}>Terminer le comptage</Bouton>
          </div>
        </>
      ) : null}

      {inv.resultat ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Carte>
              <p className="text-xs text-brand-muted">Écart total (unités)</p>
              <p className={`text-2xl font-extrabold ${inv.resultat.total_unites < 0 ? "text-red-600" : inv.resultat.total_unites > 0 ? "text-amber-600" : "text-emerald-700"}`}>
                {inv.resultat.total_unites > 0 ? "+" : ""}{inv.resultat.total_unites}
              </p>
            </Carte>
            {droits.voit_prix_achat ? (
              <Carte>
                <p className="text-xs text-brand-muted">Écart total (valeur d’achat)</p>
                <p className={`text-2xl font-extrabold ${(inv.resultat.total_valeur ?? 0) < 0 ? "text-red-600" : "text-brand-ink"}`}><Montant v={inv.resultat.total_valeur} /></p>
              </Carte>
            ) : null}
          </div>
          <Tableau
            lignes={inv.resultat.lignes}
            cle={(l) => l.stock_produit_id}
            classeLigne={(l) => (l.ecart < 0 ? "bg-red-50" : l.ecart > 0 ? "bg-amber-50" : "")}
            colonnes={[
              {
                titre: "Produit",
                rendu: (l) => (
                  <span>
                    <span className="font-semibold">{l.produit}</span>
                    {l.identifiants_manquants?.length ? <span className="block font-mono text-xs text-red-700">Manquants : {l.identifiants_manquants.join(", ")}</span> : null}
                  </span>
                ),
              },
              { titre: "Théorique", classe: "text-right", rendu: (l) => l.theorique },
              { titre: "Compté", classe: "text-right", rendu: (l) => l.compte },
              { titre: "Écart", carte: "statut" as const, classe: "text-right", rendu: (l) => <Badge ton={l.ecart === 0 ? "vert" : l.ecart < 0 ? "rouge" : "orange"}>{l.ecart > 0 ? "+" : ""}{l.ecart}</Badge> },
              ...(droits.voit_prix_achat ? [{ titre: "Écart (FCFA)", carte: "pied" as const, classe: "text-right", rendu: (l: LigneResultat) => <Montant v={l.ecart_valeur} /> }] : []),
            ]}
          />
          {inv.resultat.hors_lieu.length > 0 ? (
            <Carte titre="Unités scannées qui ne devraient pas être ici">
              <ul className="text-sm">
                {inv.resultat.hors_lieu.map((h) => <li key={h.identifiant}><span className="font-mono">{h.identifiant}</span> · {h.produit} · enregistrée {h.lieu ? `à ${h.lieu}` : "sans lieu"} ({h.statut})</li>)}
              </ul>
            </Carte>
          ) : null}
          {inv.resultat.inconnus.length > 0 ? (
            <Carte titre="Numéros inconnus du système"><p className="font-mono text-sm">{inv.resultat.inconnus.join(", ")}</p></Carte>
          ) : null}
          {inv.peut_envoyer ? (
            <div className="flex justify-end">
              <Bouton ton="vert" className="px-6 py-3 text-base" onClick={() => setFenetre("envoyer")}>Envoyer au DG</Bouton>
            </div>
          ) : null}
        </>
      ) : null}

      {fenetre === "terminer" ? (
        <Confirmation
          titre="Terminer le comptage"
          enCours={enCours}
          onFermer={() => setFenetre(null)}
          onConfirmer={() => etape("terminer")}
          message={`${inv.scannes.length} unité(s) scannée(s). Une fois terminé, le comptage ne peut plus être modifié et les écarts sont calculés.`}
        />
      ) : null}
      {fenetre === "envoyer" ? (
        <Confirmation
          titre="Envoyer au DG"
          ton="vert"
          enCours={enCours}
          onFermer={() => setFenetre(null)}
          onConfirmer={() => etape("envoyer")}
          message="Chaque écart devient une déclaration de correction que le DG valide ou refuse. Le lieu est ensuite débloqué."
        />
      ) : null}
    </>
  );
}
