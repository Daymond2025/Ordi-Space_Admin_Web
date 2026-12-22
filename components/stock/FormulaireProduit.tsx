"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { ETATS, useOptionsStock } from "@/lib/stock";
import { Bouton, Champ, classeChamp, Erreur, messageErreur } from "./ui";

export type ValeursProduit = {
  id?: number;
  categorie_id: string;
  marque: string;
  modele: string;
  processeur: string;
  memoire_ram: string;
  stockage: string;
  ecran: string;
  etat: string;
  suivi_serie: boolean;
  garantie_mois: string;
  seuil_alerte: string;
  produit_id: string;
  photo_url?: string | null;
};

const VIDE: ValeursProduit = {
  categorie_id: "", marque: "", modele: "", processeur: "", memoire_ram: "", stockage: "", ecran: "",
  etat: "", suivi_serie: true, garantie_mois: "", seuil_alerte: "1", produit_id: "",
};

const RAM = ["4 Go", "8 Go", "16 Go", "32 Go"];
const STOCKAGES = ["128 Go SSD", "256 Go SSD", "512 Go SSD", "1 To SSD", "500 Go HDD", "1 To HDD"];

/** Formulaire « Nouveau produit » (modèle de catalogue) — prix, fournisseur et type sont portés par chaque entrée. */
export function FormulaireProduit({ initial, onEnregistre, onAnnuler }: { initial?: ValeursProduit; onEnregistre: (id: number) => void; onAnnuler?: () => void }) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const [v, setV] = useState<ValeursProduit>(initial ?? VIDE);
  const [photo, setPhoto] = useState<File | null>(null);
  const [autreMarque, setAutreMarque] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [rechercheCatalogue, setRechercheCatalogue] = useState("");
  const [catalogue, setCatalogue] = useState<{ id: number; nom: string; quantite_stock: number }[]>([]);

  const categorie = options?.categories.find((c) => String(c.id) === v.categorie_id);
  const estOrdinateur = !!categorie?.impose_serie && !/imprimante/i.test(categorie.nom);
  const suivi = estOrdinateur || v.suivi_serie;
  const maj = (champ: keyof ValeursProduit, valeur: string | boolean) => setV((a) => ({ ...a, [champ]: valeur }));

  useEffect(() => {
    if (!token || rechercheCatalogue.trim().length < 2) return;
    const t = setTimeout(() => {
      apiFetch<{ id: number; nom: string; quantite_stock: number }[]>(`/admin/stock/catalogue-vente?q=${encodeURIComponent(rechercheCatalogue)}`, { token })
        .then(setCatalogue)
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [token, rechercheCatalogue]);

  const complet =
    v.categorie_id && v.marque.trim() && v.modele.trim() && v.etat && v.garantie_mois !== "" && v.seuil_alerte !== "" &&
    (photo || initial?.photo_url) && (!estOrdinateur || (v.processeur.trim() && v.memoire_ram.trim() && v.stockage.trim()));

  async function enregistrer() {
    if (!token || !complet) return;
    setEnvoi(true);
    setErreur(null);
    const fd = new FormData();
    (["categorie_id", "marque", "modele", "processeur", "memoire_ram", "stockage", "ecran", "etat", "garantie_mois", "seuil_alerte", "produit_id"] as const).forEach((k) => {
      if (v[k] !== "") fd.append(k, String(v[k]));
    });
    fd.append("suivi_serie", suivi ? "1" : "0");
    if (photo) fd.append("photo", photo);
    try {
      const r = await apiFetch<{ id: number }>(initial?.id ? `/admin/stock/produits/${initial.id}` : "/admin/stock/produits", {
        method: initial?.id ? "PUT" : "POST",
        body: fd,
        token,
      });
      onEnregistre(r.id ?? initial?.id ?? 0);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Champ label="Catégorie" requis>
          <select className={classeChamp} value={v.categorie_id} onChange={(e) => maj("categorie_id", e.target.value)}>
            <option value="">Choisir…</option>
            {options?.categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Marque" requis>
          {autreMarque ? (
            <input className={classeChamp} value={v.marque} onChange={(e) => maj("marque", e.target.value)} placeholder="Nouvelle marque" autoFocus />
          ) : (
            <select
              className={classeChamp}
              value={v.marque}
              onChange={(e) => (e.target.value === "__autre" ? (setAutreMarque(true), maj("marque", "")) : maj("marque", e.target.value))}
            >
              <option value="">Choisir…</option>
              {options?.marques.map((m) => <option key={m} value={m}>{m}</option>)}
              {v.marque && !options?.marques.includes(v.marque) ? <option value={v.marque}>{v.marque}</option> : null}
              <option value="__autre">Autre (ajouter)…</option>
            </select>
          )}
        </Champ>
        <Champ label="Modèle" requis>
          <input className={classeChamp} value={v.modele} onChange={(e) => maj("modele", e.target.value)} placeholder="Ex. EliteBook 840 G6" />
        </Champ>
        <Champ label="État" requis>
          <select className={classeChamp} value={v.etat} onChange={(e) => maj("etat", e.target.value)}>
            <option value="">Choisir…</option>
            {Object.entries(ETATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Champ>
        <Champ label="Processeur" requis={estOrdinateur}>
          <input className={classeChamp} value={v.processeur} onChange={(e) => maj("processeur", e.target.value)} placeholder="Ex. Intel Core i5 8e gén." />
        </Champ>
        <Champ label="Mémoire vive" requis={estOrdinateur}>
          <select className={classeChamp} value={v.memoire_ram} onChange={(e) => maj("memoire_ram", e.target.value)}>
            <option value="">—</option>
            {RAM.map((r) => <option key={r} value={r}>{r}</option>)}
            {v.memoire_ram && !RAM.includes(v.memoire_ram) ? <option value={v.memoire_ram}>{v.memoire_ram}</option> : null}
          </select>
        </Champ>
        <Champ label="Stockage" requis={estOrdinateur}>
          <input className={classeChamp} list="stockages" value={v.stockage} onChange={(e) => maj("stockage", e.target.value)} placeholder="Ex. 256 Go SSD" />
          <datalist id="stockages">{STOCKAGES.map((s) => <option key={s} value={s} />)}</datalist>
        </Champ>
        <Champ label="Écran">
          <input className={classeChamp} value={v.ecran} onChange={(e) => maj("ecran", e.target.value)} placeholder="Ex. 14 pouces" />
        </Champ>
        <Champ label="Garantie" requis>
          <select className={classeChamp} value={v.garantie_mois} onChange={(e) => maj("garantie_mois", e.target.value)}>
            <option value="">Choisir…</option>
            {[0, 3, 6, 12].map((m) => <option key={m} value={m}>{m === 0 ? "Sans garantie" : `${m} mois`}</option>)}
          </select>
        </Champ>
        <Champ label="Seuil d’alerte" requis aide="Quantité sous laquelle l’alerte rupture s’affiche.">
          <input type="number" min={0} className={classeChamp} value={v.seuil_alerte} onChange={(e) => maj("seuil_alerte", e.target.value)} />
        </Champ>
        <Champ label="Suivi par numéro de série" requis aide={estOrdinateur ? "Imposé pour les ordinateurs et tablettes." : "Oui pour un article identifié à l’unité ; non pour un accessoire suivi en quantité."}>
          <div className="flex gap-2">
            {[true, false].map((o) => (
              <button
                key={String(o)}
                type="button"
                disabled={estOrdinateur}
                onClick={() => maj("suivi_serie", o)}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-semibold ${suivi === o ? "border-[color:var(--brand-blue-end)] bg-blue-50 text-[color:var(--brand-blue-end)]" : "border-brand-line text-brand-muted"} disabled:opacity-60`}
              >
                {o ? "Oui" : "Non"}
              </button>
            ))}
          </div>
        </Champ>
        <Champ label="Photo" requis={!initial?.photo_url} aide="JPG ou PNG, 5 Mo maximum.">
          <input type="file" accept="image/jpeg,image/png" className={classeChamp} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </Champ>
      </div>

      <Champ label="Produit déjà publié dans le catalogue de vente (facultatif)" aide="Reliez la fiche à un produit déjà en vente : « Publier » augmentera son stock au lieu d’en créer un nouveau.">
        {v.produit_id ? (
          <div className="flex items-center justify-between rounded-xl border border-brand-line px-3 py-2 text-sm">
            <span>Produit n°{v.produit_id} {catalogue.find((c) => String(c.id) === v.produit_id)?.nom ?? ""}</span>
            <button type="button" className="text-xs font-semibold text-red-600" onClick={() => maj("produit_id", "")}>Retirer</button>
          </div>
        ) : (
          <>
            <input className={classeChamp} value={rechercheCatalogue} onChange={(e) => setRechercheCatalogue(e.target.value)} placeholder="Rechercher un produit du catalogue…" />
            {rechercheCatalogue.trim().length >= 2 && catalogue.length > 0 ? (
              <ul className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-brand-line">
                {catalogue.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-blue-50" onClick={() => maj("produit_id", String(c.id))}>
                      {c.nom} <span className="text-xs text-brand-muted">(stock catalogue : {c.quantite_stock})</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </Champ>

      <Erreur message={erreur} />
      <div className="flex justify-end gap-2">
        {onAnnuler ? <Bouton ton="neutre" onClick={onAnnuler}>Annuler</Bouton> : null}
        <Bouton onClick={enregistrer} disabled={!complet || envoi}>{envoi ? "Enregistrement…" : "Enregistrer"}</Bouton>
      </div>
    </div>
  );
}
