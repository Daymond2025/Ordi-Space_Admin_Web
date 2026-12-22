"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { fcfa, isoJour, TYPES_TRANSACTION, useOptionsStock, type TypeTransaction } from "@/lib/stock";
import { BoutonScanChamp, ChampScan } from "@/components/stock/Scanner";
import { Bouton, Carte, Champ, classeChamp, Erreur, messageErreur, Montant } from "@/components/stock/ui";

type ProduitChoix = { id: number; nom: string; suivi_serie: boolean; prix_vente: number | null; prix_achat: number | null };

export type LigneSaisie = {
  cle: string;
  stock_produit_id: string;
  numero_serie_fabricant: string;
  numero_revendeur: string;
  saisie_manuelle: boolean;
  photo_etiquette: string | null; // chemin déjà enregistré
  photo: File | null; // nouvelle photo
  quantite: string;
  prix_achat: string;
  prix_vente: string;
  frais_approche: string;
};

export type ValeursEntree = {
  id?: number;
  fournisseur_id: string;
  type_transaction: TypeTransaction | "";
  lieu_id: string;
  date_reception: string;
  reference_bon: string;
  bon_livraison: string | null;
  motif_refus?: string | null;
  lignes: LigneSaisie[];
};

let compteur = 0;
const nouvelleCle = () => `l${Date.now()}-${compteur++}`;

export const ligneVide = (p?: Partial<LigneSaisie>): LigneSaisie => ({
  cle: nouvelleCle(), stock_produit_id: "", numero_serie_fabricant: "", numero_revendeur: "", saisie_manuelle: false,
  photo_etiquette: null, photo: null, quantite: "1", prix_achat: "", prix_vente: "", frais_approche: "", ...p,
});

const normaliser = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

/** Formulaire d'entrée fournisseur (§3 du cahier des écrans) — brouillon ou envoi au DG. */
export function FormulaireEntree({ initial, onEnregistre }: { initial?: ValeursEntree; onEnregistre: (r: { id: number; statut: string }) => void }) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const [produits, setProduits] = useState<ProduitChoix[]>([]);
  const [v, setV] = useState<ValeursEntree>(
    initial ?? { fournisseur_id: "", type_transaction: "", lieu_id: "", date_reception: isoJour(new Date()), reference_bon: "", bon_livraison: null, lignes: [] },
  );
  const [bon, setBon] = useState<File | null>(null);
  const [serie, setSerie] = useState<{ produit: string; prix_achat: string; prix_vente: string; frais_approche: string } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<"brouillon" | "envoyer" | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<ProduitChoix[]>("/admin/stock/produits", { token }).then(setProduits).catch((e) => setErreur(messageErreur(e)));
  }, [token]);

  const produitDe = (id: string) => produits.find((p) => String(p.id) === id);
  const st = v.type_transaction === "sous_traitance";
  const lieuxActifs = options?.lieux.filter((l) => l.statut === "actif") ?? [];

  function maj<K extends keyof ValeursEntree>(k: K, val: ValeursEntree[K]) {
    setV((a) => ({ ...a, [k]: val }));
  }
  function majLigne(cle: string, p: Partial<LigneSaisie>) {
    setV((a) => ({ ...a, lignes: a.lignes.map((l) => (l.cle === cle ? { ...l, ...p } : l)) }));
  }
  function choisirProduit(cle: string, id: string) {
    const p = produitDe(id);
    majLigne(cle, { stock_produit_id: id, prix_vente: p?.prix_vente ? String(p.prix_vente) : "", prix_achat: p?.prix_achat ? String(p.prix_achat) : "", quantite: "1" });
  }

  // Numéros en double dans le formulaire lui-même.
  const doublons = useMemo(() => {
    const vus = new Map<string, number>();
    v.lignes.forEach((l) => [l.numero_serie_fabricant].filter(Boolean).forEach((n) => vus.set(normaliser(n), (vus.get(normaliser(n)) ?? 0) + 1)));
    return new Set([...vus].filter(([, n]) => n > 1).map(([c]) => c));
  }, [v.lignes]);

  function ajouterEnSerie(code: string) {
    if (!serie) return;
    const c = normaliser(code);
    if (v.lignes.some((l) => normaliser(l.numero_serie_fabricant) === c)) {
      setErreur(`Le numéro ${c} est déjà dans cette entrée.`);
      return;
    }
    setErreur(null);
    setV((a) => ({
      ...a,
      lignes: [...a.lignes, ligneVide({ stock_produit_id: serie.produit, numero_serie_fabricant: c, prix_achat: serie.prix_achat, prix_vente: serie.prix_vente, frais_approche: serie.frais_approche })],
    }));
  }

  // Contrôles d'une ligne (pour l'envoi au DG).
  function problemeLigne(l: LigneSaisie): string | null {
    const p = produitDe(l.stock_produit_id);
    if (!p) return "Choisissez le produit.";
    if (!(Number(l.prix_achat) > 0)) return "Prix d’achat obligatoire.";
    if (!(Number(l.prix_vente) > 0)) return "Prix de vente obligatoire.";
    if (p.suivi_serie && !st) {
      if (!l.numero_serie_fabricant.trim() && !l.numero_revendeur.trim()) return "Au moins un numéro de série.";
      if (doublons.has(normaliser(l.numero_serie_fabricant))) return "Numéro en double dans l’entrée.";
      if (l.saisie_manuelle && !l.photo && !l.photo_etiquette) return "Photo de l’étiquette obligatoire en saisie à la main.";
    } else if (!(Number(l.quantite) > 0)) return "Quantité obligatoire.";
    return null;
  }

  const enteteComplet = v.fournisseur_id && v.type_transaction && (st || v.lieu_id) && v.date_reception && (bon || v.bon_livraison);
  const lignesOk = v.lignes.length > 0 && v.lignes.every((l) => !problemeLigne(l));
  const pretEnvoi = Boolean(enteteComplet && lignesOk);
  const pretBrouillon = Boolean(v.fournisseur_id && v.type_transaction && v.date_reception && v.lignes.length > 0 && v.lignes.every((l) => l.stock_produit_id && Number(l.prix_achat) > 0 && Number(l.prix_vente) > 0));

  const qte = (l: LigneSaisie) => (produitDe(l.stock_produit_id)?.suivi_serie ? 1 : Number(l.quantite) || 0);
  const recap = v.lignes.reduce(
    (t, l) => ({
      articles: t.articles + qte(l),
      achat: t.achat + (Number(l.prix_achat) || 0) * qte(l),
      vente: t.vente + (Number(l.prix_vente) || 0) * qte(l),
      frais: t.frais + (Number(l.frais_approche) || 0) * qte(l),
    }),
    { articles: 0, achat: 0, vente: 0, frais: 0 },
  );
  const margePrevue = recap.vente - recap.achat - recap.frais;

  async function enregistrer(envoyer: boolean) {
    if (!token || (envoyer ? !pretEnvoi : !pretBrouillon)) return;
    setEnvoi(envoyer ? "envoyer" : "brouillon");
    setErreur(null);
    const fd = new FormData();
    fd.append("fournisseur_id", v.fournisseur_id);
    fd.append("type_transaction", v.type_transaction);
    if (!st && v.lieu_id) fd.append("lieu_id", v.lieu_id);
    fd.append("date_reception", v.date_reception);
    if (v.reference_bon) fd.append("reference_bon", v.reference_bon);
    if (bon) fd.append("bon_livraison", bon);
    fd.append("envoyer", envoyer ? "1" : "0");
    fd.append(
      "lignes",
      JSON.stringify(
        v.lignes.map((l) => ({
          stock_produit_id: Number(l.stock_produit_id),
          numero_serie_fabricant: l.numero_serie_fabricant || null,
          numero_revendeur: l.numero_revendeur || null,
          saisie_manuelle: l.saisie_manuelle,
          photo_etiquette: l.photo_etiquette,
          quantite: qte(l) || 1,
          prix_achat: Number(l.prix_achat),
          prix_vente: Number(l.prix_vente),
          frais_approche: Number(l.frais_approche) || 0,
        })),
      ),
    );
    v.lignes.forEach((l, i) => l.photo && fd.append(`photos_etiquette[${i}]`, l.photo));
    try {
      const r = await apiFetch<{ id: number; statut: string }>(v.id ? `/admin/stock/entrees/${v.id}` : "/admin/stock/entrees", { method: v.id ? "PUT" : "POST", token, body: fd });
      onEnregistre(r);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(null);
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-40">
      {v.motif_refus ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span className="font-bold">Refusée par le DG :</span> {v.motif_refus}
        </div>
      ) : null}

      {/* ------------------------------------------------ bloc 1 */}
      <Carte titre="1. Réception">
        <div className="grid gap-4 md:grid-cols-2">
          <Champ label="Fournisseur" requis>
            <select className={classeChamp} value={v.fournisseur_id} onChange={(e) => maj("fournisseur_id", e.target.value)}>
              <option value="">Choisir…</option>
              {options?.fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
          </Champ>
          <Champ label="Date de réception" requis>
            <input type="date" max={isoJour(new Date())} className={classeChamp} value={v.date_reception} onChange={(e) => maj("date_reception", e.target.value)} />
          </Champ>
        </div>
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-brand-ink">Type de transaction <span className="text-red-500">*</span></p>
          <div className="grid gap-3 md:grid-cols-3">
            {TYPES_TRANSACTION.map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => maj("type_transaction", t.id)}
                className={`rounded-2xl border-2 p-3 text-left transition ${v.type_transaction === t.id ? "border-[color:var(--brand-blue-end)] bg-blue-50" : "border-brand-line bg-white hover:border-gray-300"}`}
              >
                <span className="block text-sm font-bold text-brand-ink">{t.label}</span>
                <span className="mt-1 block text-xs text-brand-muted">{t.aide}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {st ? (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 md:col-span-1">Sous-traitance : la marchandise reste chez le fournisseur, aucun lieu d’arrivée.</div>
          ) : (
            <Champ label="Lieu d’arrivée" requis>
              <select className={classeChamp} value={v.lieu_id} onChange={(e) => maj("lieu_id", e.target.value)}>
                <option value="">Choisir…</option>
                {lieuxActifs.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
              </select>
            </Champ>
          )}
          <Champ label="Bon de livraison (photo ou PDF)" requis aide={v.bon_livraison && !bon ? "Un bon est déjà joint ; en choisir un autre le remplace." : "Obligatoire pour envoyer au DG."}>
            <input type="file" accept="image/*,application/pdf" capture="environment" className={classeChamp} onChange={(e) => setBon(e.target.files?.[0] ?? null)} />
          </Champ>
          <Champ label="Référence du bon">
            <input className={classeChamp} value={v.reference_bon} onChange={(e) => maj("reference_bon", e.target.value)} placeholder="BL-…" />
          </Champ>
        </div>
      </Carte>

      {/* ------------------------------------------------ bloc 2 */}
      <Carte
        titre={`2. Articles (${v.lignes.length})`}
        action={
          <div className="flex flex-wrap gap-2">
            <Bouton ton="neutre" onClick={() => setSerie(serie ? null : { produit: "", prix_achat: "", prix_vente: "", frais_approche: "" })}>
              {serie ? "Fermer l’entrée en série" : "Entrée en série"}
            </Bouton>
            <Bouton onClick={() => maj("lignes", [...v.lignes, ligneVide()])}>+ Ajouter un article</Bouton>
          </div>
        }
      >
        {serie ? (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-4">
            <p className="text-sm font-semibold text-brand-ink">Entrée en série : choisissez le modèle et les prix une seule fois, puis scannez les unités l’une après l’autre.</p>
            <div className="grid gap-3 md:grid-cols-4">
              <Champ label="Produit" requis>
                <select
                  className={classeChamp}
                  value={serie.produit}
                  onChange={(e) => {
                    const p = produitDe(e.target.value);
                    setSerie({ ...serie, produit: e.target.value, prix_vente: p?.prix_vente ? String(p.prix_vente) : serie.prix_vente, prix_achat: p?.prix_achat ? String(p.prix_achat) : serie.prix_achat });
                  }}
                >
                  <option value="">Choisir…</option>
                  {produits.filter((p) => p.suivi_serie).map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
                </select>
              </Champ>
              <Champ label="Prix d’achat" requis><input type="number" min={0} className={classeChamp} value={serie.prix_achat} onChange={(e) => setSerie({ ...serie, prix_achat: e.target.value })} /></Champ>
              <Champ label="Prix de vente" requis><input type="number" min={0} className={classeChamp} value={serie.prix_vente} onChange={(e) => setSerie({ ...serie, prix_vente: e.target.value })} /></Champ>
              <Champ label="Frais d’approche / unité"><input type="number" min={0} className={classeChamp} value={serie.frais_approche} onChange={(e) => setSerie({ ...serie, frais_approche: e.target.value })} /></Champ>
            </div>
            {serie.produit && Number(serie.prix_achat) > 0 && Number(serie.prix_vente) > 0 ? (
              <ChampScan onCode={ajouterEnSerie} continu grand libelle="Scanner en continu" />
            ) : (
              <p className="text-xs text-brand-muted">Renseignez le produit et les deux prix pour activer le scan.</p>
            )}
          </div>
        ) : null}

        {v.lignes.length === 0 ? (
          <p className="py-6 text-center text-sm text-brand-muted">Aucun article. Ajoutez un article ou utilisez l’entrée en série.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {v.lignes.map((l, i) => {
              const p = produitDe(l.stock_produit_id);
              const pa = Number(l.prix_achat) || 0;
              const pv = Number(l.prix_vente) || 0;
              const fr = Number(l.frais_approche) || 0;
              const marge = pa && pv ? pv - pa - fr : null;
              const perte = pa > 0 && pv > 0 && pv < pa;
              const pb = problemeLigne(l);
              return (
                <li key={l.cle} className={`rounded-2xl border p-4 ${perte ? "border-red-300 bg-red-50/40" : "border-brand-line"}`}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-brand-muted">Article {i + 1}</span>
                    <button type="button" className="text-xs font-semibold text-red-600" onClick={() => maj("lignes", v.lignes.filter((x) => x.cle !== l.cle))}>Retirer</button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-6">
                    <Champ label="Produit" requis className="md:col-span-2">
                      <select className={classeChamp} value={l.stock_produit_id} onChange={(e) => choisirProduit(l.cle, e.target.value)}>
                        <option value="">Choisir…</option>
                        {produits.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
                      </select>
                    </Champ>
                    {p?.suivi_serie && !st ? (
                      <>
                        <Champ label="N° de série fabricant" requis className="md:col-span-2">
                          <div className="flex gap-2">
                            <input
                              className={`${classeChamp} font-mono`}
                              value={l.numero_serie_fabricant}
                              onChange={(e) => majLigne(l.cle, { numero_serie_fabricant: e.target.value, saisie_manuelle: true })}
                            />
                            <BoutonScanChamp onCode={(c) => majLigne(l.cle, { numero_serie_fabricant: normaliser(c), saisie_manuelle: false })} />
                          </div>
                        </Champ>
                        <Champ label="N° revendeur" className="md:col-span-2">
                          <input className={`${classeChamp} font-mono`} value={l.numero_revendeur} onChange={(e) => majLigne(l.cle, { numero_revendeur: e.target.value })} />
                        </Champ>
                      </>
                    ) : p ? (
                      <Champ label="Quantité" requis>
                        <input type="number" min={1} className={classeChamp} value={l.quantite} onChange={(e) => majLigne(l.cle, { quantite: e.target.value })} />
                      </Champ>
                    ) : null}
                  </div>
                  {p?.suivi_serie && !st && l.saisie_manuelle ? (
                    <div className="mt-3">
                      <Champ label="Photo de l’étiquette (saisie à la main)" requis aide={l.photo_etiquette && !l.photo ? "Photo déjà jointe." : undefined}>
                        <input type="file" accept="image/*" capture="environment" className={classeChamp} onChange={(e) => majLigne(l.cle, { photo: e.target.files?.[0] ?? null })} />
                      </Champ>
                    </div>
                  ) : null}
                  <div className="mt-3 grid gap-3 md:grid-cols-4">
                    <Champ label="Prix d’achat" requis><input type="number" min={0} className={classeChamp} value={l.prix_achat} onChange={(e) => majLigne(l.cle, { prix_achat: e.target.value })} /></Champ>
                    <Champ label="Prix de vente" requis><input type="number" min={0} className={classeChamp} value={l.prix_vente} onChange={(e) => majLigne(l.cle, { prix_vente: e.target.value })} /></Champ>
                    <Champ label="Frais d’approche / unité"><input type="number" min={0} className={classeChamp} value={l.frais_approche} onChange={(e) => majLigne(l.cle, { frais_approche: e.target.value })} /></Champ>
                    <div className="flex flex-col justify-end">
                      <span className="text-xs font-semibold text-brand-muted">Marge prévue / unité</span>
                      <span className={`text-lg font-extrabold ${marge !== null && marge < 0 ? "text-red-600" : "text-emerald-700"}`}>{marge === null ? "—" : fcfa(marge)}</span>
                    </div>
                  </div>
                  {perte ? <p className="mt-2 text-sm font-semibold text-red-700">⚠ Prix de vente inférieur au prix d’achat : vente à perte, le DG devra le confirmer.</p> : null}
                  {pb && pb !== "Choisissez le produit." ? <p className="mt-2 text-xs text-amber-700">{pb}</p> : null}
                </li>
              );
            })}
          </ol>
        )}
      </Carte>

      <Erreur message={erreur} />

      {/* ------------------------------------------------ bloc 3 : récap fixe */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-line bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur print:hidden md:left-auto md:right-6 md:bottom-6 md:w-[560px] md:rounded-3xl md:border">
        <div className="grid grid-cols-4 gap-2 text-center">
          <div><p className="text-[11px] text-brand-muted">Articles</p><p className="font-extrabold text-brand-ink">{recap.articles}</p></div>
          <div><p className="text-[11px] text-brand-muted">Total achat</p><p className="text-sm font-extrabold text-brand-ink"><Montant v={recap.achat} /></p></div>
          <div><p className="text-[11px] text-brand-muted">Total vente</p><p className="text-sm font-extrabold text-brand-ink"><Montant v={recap.vente} /></p></div>
          <div><p className="text-[11px] text-brand-muted">Marge prévue</p><p className={`text-sm font-extrabold ${margePrevue < 0 ? "text-red-600" : "text-emerald-700"}`}><Montant v={margePrevue} /></p></div>
        </div>
        <div className="mt-3 flex gap-2">
          <Bouton ton="neutre" className="flex-1 justify-center" disabled={!pretBrouillon || envoi !== null} onClick={() => enregistrer(false)}>
            {envoi === "brouillon" ? "Patientez…" : "Enregistrer le brouillon"}
          </Bouton>
          <Bouton className="flex-1 justify-center" disabled={!pretEnvoi || envoi !== null} onClick={() => enregistrer(true)}>
            {envoi === "envoyer" ? "Patientez…" : "Envoyer au DG"}
          </Bouton>
        </div>
      </div>
    </div>
  );
}
