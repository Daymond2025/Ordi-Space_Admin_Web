"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { dateHeure, MOTIFS_TRANSFERT, rafraichirDroitsStock, type DroitsStock, type LieuCourt, type UniteCourte } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { ChampScan } from "@/components/stock/Scanner";
import { Badge, BadgeStatut, Bouton, Carte, Champ, classeChamp, Confirmation, EnTete, Erreur, FichierPrive, messageErreur, Montant, Succes, Texte } from "@/components/stock/ui";

type LigneT = UniteCourte & { etat_reception: string | null; motif_ecart: string | null; photo_ecart: string | null };
type Transfert = {
  id: number;
  numero: string;
  statut: string;
  de: LieuCourt | null;
  vers: LieuCourt | null;
  motif: string;
  transporte_par: string;
  cout_transport: number | null;
  cree_par: string;
  recu_par: string | null;
  date_depart: string;
  recu_le: string | null;
  lignes: LigneT[];
  peut_recevoir: boolean;
};
type Ecart = { etat: "manquant" | "abime"; motif: string; photo: File | null };

const sansCle = <T,>(o: Record<number, T>, k: number) => Object.fromEntries(Object.entries(o).filter(([c]) => Number(c) !== k)) as Record<number, T>;
const norm = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");
const ETATS_RECEPTION: Record<string, [string, "vert" | "rouge" | "orange"]> = { recu: ["Reçue", "vert"], manquant: ["Manquante", "rouge"], abime: ["Abîmée", "orange"] };

export default function FicheTransfert() {
  return (
    <GardeStock page="transferts">
      {(d) => (
        <Suspense>
          <Contenu droits={d} />
        </Suspense>
      )}
    </GardeStock>
  );
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const { token } = useAuth();
  const [t, setT] = useState<Transfert | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(params.get("ok") ? "Transfert parti. Le lieu d’arrivée doit le réceptionner en scannant chaque unité." : null);
  const [scannes, setScannes] = useState<number[]>([]);
  const [ecarts, setEcarts] = useState<Record<number, Ecart>>({});
  const [quantites, setQuantites] = useState<Record<number, string>>({});
  const [confirmer, setConfirmer] = useState(false);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<Transfert>(`/admin/stock/transferts/${id}`, { token }).then(setT).catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);
  useEffect(charger, [charger]);

  const series = useMemo(() => t?.lignes.filter((l) => l.produit?.suivi_serie) ?? [], [t]);
  const accessoires = useMemo(() => {
    const m = new Map<number, { id: number; nom: string; envoye: number; recu: number }>();
    t?.lignes.filter((l) => l.produit && !l.produit.suivi_serie).forEach((l) => {
      const p = l.produit!;
      const a = m.get(p.id) ?? { id: p.id, nom: p.nom, envoye: 0, recu: 0 };
      m.set(p.id, { ...a, envoye: a.envoye + 1, recu: a.recu + (l.etat_reception === "recu" ? 1 : 0) });
    });
    return [...m.values()];
  }, [t]);

  if (!t) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;

  const reception = t.peut_recevoir;
  const nonTraitees = series.filter((l) => !scannes.includes(l.id) && !ecarts[l.id]);
  const ecartsIncomplets = Object.values(ecarts).some((e) => e.motif.trim().length < 5 || !e.photo);
  const pret = nonTraitees.length === 0 && !ecartsIncomplets;

  function scanner(code: string) {
    if (!t) return;
    const c = norm(code);
    const l = series.find((x) => [x.numero_serie_fabricant, x.numero_revendeur].some((n) => n && n.toUpperCase() === c));
    if (!l) {
      setErreur(`L’unité ${c} ne fait pas partie de ce transfert.`);
      return;
    }
    setErreur(null);
    setScannes((s) => (s.includes(l.id) ? s : [...s, l.id]));
    setEcarts((s) => sansCle(s, l.id));
  }

  async function recevoir() {
    if (!token || !t || !pret) return;
    setEnCours(true);
    setErreur(null);
    const fd = new FormData();
    series.filter((l) => scannes.includes(l.id)).forEach((l) => fd.append("codes[]", l.numero_serie_fabricant ?? l.numero_revendeur ?? ""));
    Object.entries(quantites).forEach(([p, q]) => q !== "" && fd.append(`quantites[${p}]`, String(Number(q) || 0)));
    Object.entries(ecarts).forEach(([u, e]) => {
      fd.append(`ecarts[${u}][etat]`, e.etat);
      fd.append(`ecarts[${u}][motif]`, e.motif);
      if (e.photo) fd.append(`photos_ecart[${u}]`, e.photo);
    });
    try {
      const r = await apiFetch<{ statut: string }>(`/admin/stock/transferts/${t.id}/recevoir`, { method: "POST", token, body: fd });
      setConfirmer(false);
      setSucces(r.statut === "recu" ? "Réception confirmée : les unités sont en stock dans votre lieu." : "Réception enregistrée avec écart : une déclaration a été envoyée au DG pour validation.");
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
      <EnTete titre={`Transfert ${t.numero}`} retour={<Link href="/stock/transferts">← Transferts</Link>} />
      <Succes message={succes} />
      <Erreur message={erreur} />

      <Carte>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <BadgeStatut statut={t.statut} />
          <Badge ton="gris">{MOTIFS_TRANSFERT[t.motif] ?? t.motif}</Badge>
        </div>
        <p className="text-lg font-extrabold text-brand-ink">{t.de?.nom} → {t.vers?.nom}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
          <div><dt className="text-xs text-brand-muted">Parti le</dt><dd>{dateHeure(t.date_depart)}</dd></div>
          <div><dt className="text-xs text-brand-muted">Créé par</dt><dd>{t.cree_par}</dd></div>
          <div><dt className="text-xs text-brand-muted">Transporté par</dt><dd>{t.transporte_par}</dd></div>
          {droits.voit_prix_achat ? <div><dt className="text-xs text-brand-muted">Coût du transport</dt><dd><Montant v={t.cout_transport} /></dd></div> : null}
          <div><dt className="text-xs text-brand-muted">Reçu</dt><dd><Texte v={t.recu_le ? `${dateHeure(t.recu_le)} · ${t.recu_par ?? ""}` : null} /></dd></div>
        </dl>
      </Carte>

      {reception && series.length > 0 ? (
        <Carte titre={`Réception : scannez chaque unité (${scannes.length}/${series.length})`}>
          <ChampScan onCode={scanner} continu grand libelle="Scanner à la réception" />
        </Carte>
      ) : null}

      {series.length > 0 ? (
        <Carte titre="Unités suivies">
          <ul className="divide-y divide-brand-line">
            {series.map((l) => {
              const ok = scannes.includes(l.id);
              const e = ecarts[l.id];
              const etat = l.etat_reception ? ETATS_RECEPTION[l.etat_reception] : null;
              return (
                <li key={l.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex-1 text-sm">
                      <Link href={`/stock/unites/${l.id}`} className="font-semibold hover:underline">{l.produit?.nom}</Link>{" "}
                      <span className="font-mono text-xs text-brand-muted">{l.identifiant}</span>
                    </span>
                    {etat ? <Badge ton={etat[1]}>{etat[0]}</Badge> : null}
                    {reception ? (
                      ok ? <Badge ton="vert">✓ Scannée</Badge> : e ? (
                        <Bouton ton="neutre" onClick={() => setEcarts((s) => sansCle(s, l.id))}>Annuler l’écart</Bouton>
                      ) : (
                        <Bouton ton="rouge" onClick={() => setEcarts((x) => ({ ...x, [l.id]: { etat: "manquant", motif: "", photo: null } }))}>Signaler un écart</Bouton>
                      )
                    ) : null}
                  </div>
                  {l.motif_ecart ? <p className="mt-1 text-xs italic text-red-700">{l.motif_ecart}</p> : null}
                  {l.photo_ecart ? <FichierPrive chemin={l.photo_ecart} alt="Photo de l’écart" className="mt-2 h-24 rounded-lg" /> : null}
                  {reception && e ? (
                    <div className="mt-3 grid gap-3 rounded-xl bg-red-50 p-3 md:grid-cols-3">
                      <Champ label="Nature" requis>
                        <select className={classeChamp} value={e.etat} onChange={(x) => setEcarts((s) => ({ ...s, [l.id]: { ...e, etat: x.target.value as Ecart["etat"] } }))}>
                          <option value="manquant">Manquante</option>
                          <option value="abime">Abîmée</option>
                        </select>
                      </Champ>
                      <Champ label="Motif" requis>
                        <input className={classeChamp} value={e.motif} onChange={(x) => setEcarts((s) => ({ ...s, [l.id]: { ...e, motif: x.target.value } }))} />
                      </Champ>
                      <Champ label="Photo" requis>
                        <input type="file" accept="image/*" capture="environment" className={classeChamp} onChange={(x) => setEcarts((s) => ({ ...s, [l.id]: { ...e, photo: x.target.files?.[0] ?? null } }))} />
                      </Champ>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Carte>
      ) : null}

      {accessoires.length > 0 ? (
        <Carte titre="Accessoires">
          <div className="grid gap-3 md:grid-cols-2">
            {accessoires.map((a) =>
              reception ? (
                <Champ key={a.id} label={`${a.nom} — ${a.envoye} envoyé(s)`} aide="Quantité réellement reçue (vide = tout reçu).">
                  <input type="number" min={0} max={a.envoye} className={classeChamp} value={quantites[a.id] ?? ""} onChange={(e) => setQuantites((q) => ({ ...q, [a.id]: e.target.value }))} />
                </Champ>
              ) : (
                <p key={a.id} className="text-sm"><span className="font-semibold">{a.nom}</span> : {a.envoye} envoyé(s){t.statut !== "en_transit" ? `, ${a.recu} reçu(s)` : ""}</p>
              ),
            )}
          </div>
        </Carte>
      ) : null}

      {reception ? (
        <div className="flex flex-col items-end gap-2">
          {nonTraitees.length > 0 ? <p className="text-xs text-amber-700">{nonTraitees.length} unité(s) ni scannée(s) ni signalée(s) en écart.</p> : null}
          {ecartsIncomplets ? <p className="text-xs text-amber-700">Chaque écart demande un motif (5 caractères min.) et une photo.</p> : null}
          <Bouton ton="vert" className="px-6 py-3 text-base" disabled={!pret} onClick={() => setConfirmer(true)}>Confirmer la réception</Bouton>
        </div>
      ) : null}

      {confirmer ? (
        <Confirmation
          titre="Confirmer la réception"
          ton="vert"
          enCours={enCours}
          onFermer={() => setConfirmer(false)}
          onConfirmer={recevoir}
          message={
            Object.keys(ecarts).length > 0
              ? `${scannes.length} unité(s) reçue(s), ${Object.keys(ecarts).length} écart(s) signalé(s). Les écarts partent au DG pour validation.`
              : "Toutes les unités sont reçues. Elles entrent dans le stock de votre lieu."
          }
        />
      ) : null}
    </>
  );
}
