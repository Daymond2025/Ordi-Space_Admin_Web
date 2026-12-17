"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { formaterDate, formaterPrix, type Pagination, type ProduitAssigne, type ProduitsAssignesCommercial } from "@/lib/types";
import { BagIcon, CheckIcon, PlusIcon, SearchIcon, XIcon } from "@/components/icons";

type ProduitChoix = {
  id: number;
  nom_produit: string;
  prix: number;
  prix_vente: number | null;
  quantite_stock: number;
  images: { url_image: string }[];
};

function Vignette({ src }: { src: string | null | undefined }) {
  return (
    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100">
      {src ? (
        <Image src={src} alt="" fill sizes="48px" className="object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-brand-muted">
          <BagIcon className="h-5 w-5" />
        </span>
      )}
    </div>
  );
}

/**
 * « Produits assignés » (fiche commercial Admin) — mêmes routes que le
 * Coordinateur. Chaque produit assigné s'affiche en carte sur l'accueil du
 * commercial, qui commande directement dessus ; il garde tout le catalogue.
 */
export function ProduitsAssignes({ commercialId, modifiable }: { commercialId: number; modifiable: boolean }) {
  const { token } = useAuth();
  const [donnees, setDonnees] = useState<ProduitsAssignesCommercial | null>(null);
  const [selecteur, setSelecteur] = useState(false);
  const [aRetirer, setARetirer] = useState<ProduitAssigne | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let annule = false;
    apiFetch<ProduitsAssignesCommercial>(`/coordinateur/commerciaux/${commercialId}/produits`, { token })
      .then((d) => {
        if (!annule) setDonnees(d);
      })
      .catch(() => {
        if (!annule) setDonnees({ produits: [] });
      });
    return () => {
      annule = true;
    };
  }, [token, commercialId]);

  async function retirer() {
    if (!token || !aRetirer || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      setDonnees(
        await apiFetch<ProduitsAssignesCommercial>(`/coordinateur/commerciaux/${commercialId}/produits/${aRetirer.produit_id}`, {
          method: "DELETE",
          token,
        }),
      );
      setARetirer(null);
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible de retirer ce produit.");
    } finally {
      setEnCours(false);
    }
  }

  const produits = donnees?.produits ?? [];

  return (
    <div className="rounded-2xl border border-brand-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-brand-ink">Produits assignés</p>
          <p className="mt-0.5 text-xs text-brand-muted">
            {donnees === null
              ? "Chargement…"
              : produits.length > 0
                ? `${produits.length} produit${produits.length > 1 ? "s" : ""} — affichés en cartes sur l'accueil du commercial, qui garde tout le catalogue`
                : "Aucun produit assigné — le commercial voit tout le catalogue"}
          </p>
        </div>
        {modifiable ? (
          <button
            type="button"
            onClick={() => setSelecteur(true)}
            className="bg-gradient-brand-blue flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Assigner des produits
          </button>
        ) : null}
      </div>

      {erreur ? <p className="mt-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-600">{erreur}</p> : null}

      {produits.length > 0 ? (
        <div className="mt-3 overflow-hidden rounded-xl border border-brand-line">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-brand-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">Produit</th>
                <th className="px-3 py-2 font-semibold">Prix</th>
                <th className="px-3 py-2 font-semibold">Stock</th>
                <th className="px-3 py-2 font-semibold">Assigné</th>
                {modifiable ? <th className="px-3 py-2" /> : null}
              </tr>
            </thead>
            <tbody>
              {produits.map((p) => (
                <tr key={p.produit_id} className="border-t border-brand-line">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-3">
                      <Vignette src={p.photo} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-brand-ink">{p.nom_produit}</p>
                        {p.fournisseur ? <p className="truncate text-xs text-brand-muted">{p.fournisseur}</p> : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 font-semibold text-brand-ink">{formaterPrix(p.prix_vente)} CFA</td>
                  <td className={`px-3 py-2 ${p.quantite_stock <= 0 ? "font-semibold text-rose-600" : "text-brand-ink"}`}>
                    {p.quantite_stock <= 0 ? "Rupture" : p.quantite_stock}
                  </td>
                  <td className="px-3 py-2 text-xs text-brand-muted">
                    {p.assigne_le ? formaterDate(p.assigne_le) : "—"}
                    {p.assigne_par ? <span className="block">par {p.assigne_par}</span> : null}
                  </td>
                  {modifiable ? (
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setARetirer(p)}
                        className="h-8 rounded-full bg-rose-50 px-3 text-xs font-semibold text-rose-600"
                      >
                        Désassigner
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {selecteur ? (
        <SelecteurProduits
          commercialId={commercialId}
          dejaAssignes={new Set(produits.map((p) => p.produit_id))}
          onFermer={() => setSelecteur(false)}
          onAssigne={(d) => {
            setDonnees(d);
            setSelecteur(false);
          }}
        />
      ) : null}

      {aRetirer ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setARetirer(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6">
            <p className="text-base font-bold text-brand-ink">Désassigner « {aRetirer.nom_produit} » ?</p>
            <p className="mt-2 text-sm text-brand-muted">
              Sa carte disparaîtra de l&apos;accueil du commercial s&apos;il n&apos;a encore aucune commande dessus. Il peut toujours le
              vendre depuis le catalogue, et ses commandes passées restent intactes.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setARetirer(null)}
                className="h-10 flex-1 rounded-full border border-brand-line text-xs font-semibold text-brand-muted"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={retirer}
                disabled={enCours}
                className="h-10 flex-1 rounded-full bg-rose-600 text-xs font-semibold text-white disabled:opacity-60"
              >
                {enCours ? "Retrait…" : "Désassigner"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SelecteurProduits({
  commercialId,
  dejaAssignes,
  onFermer,
  onAssigne,
}: {
  commercialId: number;
  dejaAssignes: Set<number>;
  onFermer: () => void;
  onAssigne: (d: ProduitsAssignesCommercial) => void;
}) {
  const { token } = useAuth();
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<ProduitChoix[] | null>(null);
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let annule = false;
    const minuteur = setTimeout(() => {
      const params = new URLSearchParams({ statut: "valide", per_page: "50" });
      if (recherche.trim()) params.set("recherche", recherche.trim());
      apiFetch<Pagination<ProduitChoix>>(`/produits?${params.toString()}`, { token })
        .then((page) => {
          if (!annule) setResultats(page.data);
        })
        .catch(() => {
          if (!annule) setResultats([]);
        });
    }, 300);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [token, recherche]);

  function basculer(id: number) {
    setSelection((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function valider() {
    if (!token || selection.size === 0 || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      onAssigne(
        await apiFetch<ProduitsAssignesCommercial>(`/coordinateur/commerciaux/${commercialId}/produits`, {
          method: "POST",
          token,
          body: { produit_ids: [...selection] },
        }),
      );
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Assignation impossible.");
      setEnCours(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onFermer}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white">
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <p className="text-base font-bold text-brand-ink">Assigner des produits</p>
          <button type="button" onClick={onFermer} aria-label="Fermer" className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5">
          <label className="flex h-10 items-center gap-2 rounded-xl border border-brand-line px-3">
            <SearchIcon className="h-4 w-4 text-brand-muted" />
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un produit publié"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>
        </div>
        <div className="mt-2 flex-1 overflow-y-auto px-5">
          {resultats === null ? (
            <p className="py-8 text-center text-sm text-brand-muted">Chargement…</p>
          ) : resultats.length === 0 ? (
            <p className="py-8 text-center text-sm text-brand-muted">Aucun produit trouvé.</p>
          ) : (
            resultats.map((p) => {
              const deja = dejaAssignes.has(p.id);
              const choisi = selection.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={deja}
                  onClick={() => basculer(p.id)}
                  className={`flex w-full items-center gap-3 border-b border-brand-line px-1 py-2.5 text-left disabled:opacity-60 ${
                    choisi ? "bg-[#F5F8FF]" : "hover:bg-slate-50"
                  }`}
                >
                  <Vignette src={p.images[0]?.url_image} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-brand-ink">{p.nom_produit}</p>
                    <p className="text-xs text-brand-muted">
                      {formaterPrix(p.prix_vente ?? p.prix)} CFA
                      {p.quantite_stock <= 0 ? <span className="ml-2 font-semibold text-rose-600">Rupture</span> : null}
                    </p>
                  </div>
                  {deja ? (
                    <span className="shrink-0 text-xs font-semibold text-emerald-600">Déjà assigné</span>
                  ) : (
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                        choisi ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300"
                      }`}
                    >
                      {choisi ? <CheckIcon className="h-3 w-3" /> : null}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
        <div className="px-5 pb-5 pt-3">
          {erreur ? <p className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">{erreur}</p> : null}
          <button
            type="button"
            onClick={valider}
            disabled={selection.size === 0 || enCours}
            className="bg-gradient-brand-blue h-10 w-full rounded-full text-sm font-semibold text-white disabled:opacity-50"
          >
            {enCours ? "Assignation…" : selection.size > 0 ? `Assigner ${selection.size} produit${selection.size > 1 ? "s" : ""}` : "Choisissez des produits"}
          </button>
        </div>
      </div>
    </div>
  );
}
