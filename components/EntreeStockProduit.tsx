"use client";

import { Listbox } from "@/components/Listbox";
import type { OptionsStock } from "@/lib/stock";

/**
 * Produit d'Ordi'Space (aucun fournisseur au catalogue) : le prix d'achat, le
 * fournisseur d'achat, le lieu et la quantité génèrent l'entrée de stock
 * « achat-vente » — coût connu en comptabilité, dette d'achat suivie, unités
 * tracées. Voir StockEntreeProduitService côté backend.
 */
export type EntreeStock = {
  active: boolean;
  fournisseurId: string;
  lieuId: string;
  fraisApproche: string;
  referenceBon: string;
  bon: File | null;
  numerosSerie: string[];
};

export const ENTREE_STOCK_VIDE: EntreeStock = {
  active: true,
  fournisseurId: "",
  lieuId: "",
  fraisApproche: "",
  referenceBon: "",
  bon: null,
  numerosSerie: [],
};

const CHAMP = "h-11 w-full rounded-xl border border-brand-line px-3 text-sm";
const MAX_NUMEROS = 100;

const SERIE = /ordinateur|portable|laptop|desktop|tablette|pc\b|macbook|imprimante/i;
const ACCESSOIRE = /sac|chargeur|souris|clavier|batterie|câble|cable/i;

/** Même règle que le backend (StockRepriseService::suiviSerie) : un appareil = un numéro de série. */
export function suiviSerie(categorie: string, nom: string): boolean {
  return SERIE.test(categorie) || (SERIE.test(nom) && !ACCESSOIRE.test(categorie));
}

/** L'admin peut saisir l'entrée : accès au module Stock en tant que DG ou gestionnaire. */
export function peutSaisirEntree(options: OptionsStock | null): boolean {
  return options?.role === "dg" || options?.role === "gestionnaire";
}

/** Message bloquant, ou null si l'entrée peut partir. */
export function erreurEntreeStock(e: EntreeStock, quantite: number, prixAchat: number): string | null {
  if (!e.active) return null;
  if (!e.fournisseurId) return "Choisissez le fournisseur chez qui le produit a été acheté.";
  if (!e.lieuId) return "Choisissez le lieu de stockage.";
  if (!(quantite >= 1)) return "Indiquez la quantité reçue (au moins 1) pour l’entrée en stock.";
  if (!(prixAchat > 0)) return "Le prix d’achat doit être supérieur à 0 pour l’entrée en stock.";
  return null;
}

export function entreeStockVersFormData(donnees: FormData, e: EntreeStock, serie: boolean, quantite: number) {
  if (!e.active) return;
  donnees.append("entree_stock[fournisseur_id]", e.fournisseurId);
  donnees.append("entree_stock[lieu_id]", e.lieuId);
  if (e.fraisApproche) donnees.append("entree_stock[frais_approche]", e.fraisApproche);
  if (e.referenceBon.trim()) donnees.append("entree_stock[reference_bon]", e.referenceBon.trim());
  if (serie) {
    e.numerosSerie.slice(0, quantite).forEach((n, i) => donnees.append(`entree_stock[numeros_serie][${i}]`, n.trim()));
  }
  if (e.bon) donnees.append("bon_livraison_stock", e.bon);
}

/** Ce qui se passera à la création, selon ce qui est rempli. */
function issue(e: EntreeStock, serie: boolean, quantite: number, estDG: boolean, venteAPerte: boolean): string {
  const numerosComplets = !serie || e.numerosSerie.slice(0, quantite).filter((n) => n.trim()).length >= quantite;
  if (!e.bon || !numerosComplets) {
    const manque = [!e.bon ? "le bon de livraison" : null, !numerosComplets ? "les numéros de série" : null].filter(Boolean).join(" et ");
    return `Entrée créée en brouillon : la gestionnaire complétera ${manque} dans Stock › Entrées, puis l’enverra au DG.`;
  }
  if (estDG && !venteAPerte) return "Vous êtes DG : l’entrée sera validée et publiée aussitôt. La dette d’achat apparaîtra dans Finance › Dettes fournisseurs du stock.";
  if (estDG) return "Prix de vente sous le prix d’achat : l’entrée sera envoyée en validation, confirmez la vente à perte dans Stock › Entrées.";
  return "L’entrée sera envoyée au DG pour validation ; les unités seront publiées sur ce produit dès sa validation.";
}

export function SectionEntreeStock({
  valeurs,
  onChange,
  options,
  quantite,
  serie,
  venteAPerte,
}: {
  valeurs: EntreeStock;
  onChange: (v: EntreeStock) => void;
  options: OptionsStock;
  quantite: number;
  serie: boolean;
  venteAPerte: boolean;
}) {
  const maj = (champ: Partial<EntreeStock>) => onChange({ ...valeurs, ...champ });
  const nbNumeros = Math.min(Math.max(0, Math.floor(quantite) || 0), MAX_NUMEROS);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-brand-line bg-[#F7F9FC] p-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={valeurs.active} onChange={(ev) => maj({ active: ev.target.checked })} className="mt-1 h-4 w-4" />
        <span>
          <span className="block text-sm font-bold text-brand-ink">Enregistrer l’entrée en stock (achat d’Ordi’Space)</span>
          <span className="block text-xs text-brand-muted">
            Le prix ci-dessus est le prix d’achat unitaire et le stock la quantité reçue : le coût est suivi en comptabilité et chaque unité est tracée.
          </span>
        </span>
      </label>

      {valeurs.active ? (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-brand-muted">Acheté chez (fournisseur)</span>
              <Listbox
                value={valeurs.fournisseurId}
                onChange={(v) => maj({ fournisseurId: v })}
                placeholder="Choisir…"
                options={options.fournisseurs.map((f) => ({ value: String(f.id), label: f.nom }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-brand-muted">Lieu de stockage</span>
              <Listbox
                value={valeurs.lieuId}
                onChange={(v) => maj({ lieuId: v })}
                placeholder="Choisir…"
                options={options.lieux.filter((l) => l.statut === "actif").map((l) => ({ value: String(l.id), label: l.nom }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-brand-muted">Frais d’approche par unité (CFA)</span>
              <input type="number" min="0" value={valeurs.fraisApproche} onChange={(ev) => maj({ fraisApproche: ev.target.value })} className={CHAMP} placeholder="Transport, douane… (optionnel)" />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-brand-muted">Référence du bon (optionnel)</span>
              <input value={valeurs.referenceBon} onChange={(ev) => maj({ referenceBon: ev.target.value })} className={CHAMP} maxLength={80} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-brand-muted">Bon de livraison (PDF ou photo)</span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png"
              onChange={(ev) => maj({ bon: ev.target.files?.[0] ?? null })}
              className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-semibold"
            />
          </div>

          {serie ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-brand-muted">
                Numéros de série fabricant ({nbNumeros} appareil{nbNumeros > 1 ? "s" : ""})
              </span>
              {nbNumeros === 0 ? (
                <p className="text-xs text-brand-muted">Indiquez d’abord la quantité.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {Array.from({ length: nbNumeros }, (_, i) => (
                    <input
                      key={i}
                      value={valeurs.numerosSerie[i] ?? ""}
                      onChange={(ev) => {
                        const numeros = [...valeurs.numerosSerie];
                        numeros[i] = ev.target.value;
                        maj({ numerosSerie: numeros });
                      }}
                      className={CHAMP}
                      placeholder={`Appareil ${i + 1}`}
                      maxLength={100}
                    />
                  ))}
                </div>
              )}
              {quantite > MAX_NUMEROS ? (
                <p className="text-xs text-amber-700">Au-delà de {MAX_NUMEROS} appareils, complétez les numéros dans Stock › Entrées.</p>
              ) : null}
            </div>
          ) : null}

          <p className="rounded-xl bg-white px-3 py-2 text-xs text-brand-ink">
            {issue(valeurs, serie, quantite, options.role === "dg", venteAPerte)}
          </p>
        </>
      ) : (
        <p className="text-xs text-amber-700">
          Sans entrée, le stock n’est pas tracé et le coût d’achat reste celui du catalogue : la gestionnaire devra saisir l’entrée plus tard.
        </p>
      )}
    </div>
  );
}
