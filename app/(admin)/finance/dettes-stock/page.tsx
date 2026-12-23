"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { dateJ, fcfa } from "@/lib/stock";
import { useCompta } from "@/lib/compta";
import { Badge, BoutonPrincipal, Carte, CarteChiffre, EnTete, Erreur, messageErreur } from "@/components/stock/ui";

type Dette = {
  id: number;
  origine: "achat" | "vente_depot" | "vente_sous_traitance";
  libelle: string;
  commande_id: number | null;
  montant: number;
  date: string | null;
  payee_le: string | null;
  mode_paiement: string | null;
  reference_paiement: string | null;
};
type Reponse = { total: number; fournisseurs: { fournisseur_id: number; nom: string; total: number; dettes: Dette[] }[] };

const ORIGINES: Record<Dette["origine"], { label: string; ton: "bleu" | "orange" | "vert" }> = {
  achat: { label: "Achat", ton: "bleu" },
  vente_depot: { label: "Dépôt-vente", ton: "orange" },
  vente_sous_traitance: { label: "Sous-traitance", ton: "vert" },
};
const MODES = ["Espèces", "Wave", "Orange Money", "MTN Money", "Moov Money", "Virement", "Chèque"];

/**
 * Dettes envers les fournisseurs du module stock : achats validés et ventes en
 * dépôt-vente ou sous-traitance de produits d'Ordi'Space. Les régler les fait
 * sortir des dettes et entrer en sortie d'argent dans la comptabilité.
 */
export default function DettesStockPage() {
  const { token } = useAuth();
  const [onglet, setOnglet] = useState<"due" | "payee">("due");
  const [version, setVersion] = useState(0);
  const { data, erreur } = useCompta<Reponse>(token, `/admin/comptabilite/dettes-stock?statut=${onglet}&v=${version}`);
  const [choisies, setChoisies] = useState<Set<number>>(new Set());
  const [mode, setMode] = useState(MODES[1]);
  const [reference, setReference] = useState("");
  const [date, setDate] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const toutes = data?.fournisseurs.flatMap((f) => f.dettes) ?? [];
  const totalChoisi = toutes.filter((d) => choisies.has(d.id)).reduce((s, d) => s + d.montant, 0);

  function basculer(ids: number[], cocher: boolean) {
    setChoisies((avant) => {
      const n = new Set(avant);
      ids.forEach((id) => (cocher ? n.add(id) : n.delete(id)));
      return n;
    });
  }

  async function regler() {
    if (!token || choisies.size === 0) return;
    setEnCours(true);
    setMessage(null);
    try {
      const r = await apiFetch<{ dettes_reglees: number; montant: number }>("/admin/comptabilite/dettes-stock/regler", {
        method: "POST",
        token,
        body: { dette_ids: [...choisies], mode_paiement: mode, reference_paiement: reference.trim() || null, date_paiement: date || null },
      });
      setMessage({ ok: true, texte: `${r.dettes_reglees} dette${r.dettes_reglees > 1 ? "s" : ""} réglée${r.dettes_reglees > 1 ? "s" : ""} pour ${fcfa(r.montant)}. Le paiement apparaît dans la trésorerie.` });
      setChoisies(new Set());
      setReference("");
      setVersion((v) => v + 1);
    } catch (e) {
      setMessage({ ok: false, texte: messageErreur(e) });
    } finally {
      setEnCours(false);
    }
  }

  const champ = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink";
  return (
    <div className="flex flex-col gap-5">
      <EnTete
        titre="Dettes fournisseurs du stock"
        description="Ce qu’Ordi’Space doit aux fournisseurs pour ses achats de stock et pour les ventes en dépôt-vente ou sous-traitance. Les ventes des produits reliés à un fournisseur se règlent depuis sa fiche."
      />

      <div className="flex gap-2">
        {(["due", "payee"] as const).map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => { setOnglet(o); setChoisies(new Set()); setMessage(null); }}
            className={`rounded-full px-4 py-2 text-xs font-semibold ${onglet === o ? "bg-[color:var(--brand-blue-end)] text-white" : "border border-brand-line bg-white text-brand-muted"}`}
          >
            {o === "due" ? "À régler" : "Réglées"}
          </button>
        ))}
      </div>

      <Erreur message={erreur} />
      {message ? (
        <p className={`rounded-xl px-4 py-3 text-sm font-semibold ${message.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>{message.texte}</p>
      ) : null}

      {!data ? (
        <p className="py-16 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <CarteChiffre titre={onglet === "due" ? "Total à régler" : "Total réglé"} ton={onglet === "due" ? "orange" : "vert"} valeur={fcfa(data.total)} />
            <CarteChiffre titre="Fournisseurs" valeur={data.fournisseurs.length} />
            {onglet === "due" ? <CarteChiffre titre="Sélectionné" valeur={fcfa(totalChoisi)} sous={`${choisies.size} dette${choisies.size > 1 ? "s" : ""}`} /> : null}
          </div>

          {onglet === "due" && choisies.size > 0 ? (
            <Carte titre="Enregistrer le règlement">
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-brand-ink">
                  Moyen de paiement
                  <select className={champ} value={mode} onChange={(e) => setMode(e.target.value)}>
                    {MODES.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-brand-ink">
                  Référence (facultatif)
                  <input className={champ} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} placeholder="N° de transaction" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-brand-ink">
                  Date du paiement
                  <input type="date" className={champ} value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
                </label>
                <BoutonPrincipal type="button" onClick={regler} disabled={enCours}>
                  {enCours ? "Enregistrement…" : `Régler ${fcfa(totalChoisi)}`}
                </BoutonPrincipal>
              </div>
            </Carte>
          ) : null}

          {data.fournisseurs.length === 0 ? (
            <p className="py-12 text-center text-sm text-brand-muted">{onglet === "due" ? "Aucune dette à régler." : "Aucun règlement enregistré."}</p>
          ) : (
            data.fournisseurs.map((f) => {
              const ids = f.dettes.map((d) => d.id);
              const tout = ids.every((id) => choisies.has(id));
              return (
                <Carte
                  key={f.fournisseur_id}
                  titre={<span>{f.nom} <span className="text-brand-muted">· {fcfa(f.total)}</span></span>}
                  action={onglet === "due" ? (
                    <button type="button" onClick={() => basculer(ids, !tout)} className="text-xs font-semibold text-[color:var(--brand-blue-end)] hover:underline">
                      {tout ? "Tout désélectionner" : "Tout sélectionner"}
                    </button>
                  ) : null}
                >
                  <ul className="divide-y divide-brand-line">
                    {f.dettes.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                        {onglet === "due" ? (
                          <input type="checkbox" className="h-4 w-4" checked={choisies.has(d.id)} onChange={(e) => basculer([d.id], e.target.checked)} aria-label={`Sélectionner ${d.libelle}`} />
                        ) : null}
                        <Badge ton={ORIGINES[d.origine]?.ton ?? "bleu"}>{ORIGINES[d.origine]?.label ?? d.origine}</Badge>
                        <span className="min-w-0 flex-1">
                          <span className="text-brand-ink">{d.libelle}</span>
                          <span className="block text-xs text-brand-muted">
                            {onglet === "due"
                              ? `Depuis le ${dateJ(d.date)}`
                              : `Réglée le ${dateJ(d.payee_le)}${d.mode_paiement ? ` · ${d.mode_paiement}` : ""}${d.reference_paiement ? ` · ${d.reference_paiement}` : ""}`}
                            {d.commande_id ? <> · <Link href={`/clients/commandes/${d.commande_id}`} className="text-[color:var(--brand-blue-end)] hover:underline">voir la commande</Link></> : null}
                          </span>
                        </span>
                        <span className="font-semibold text-brand-ink">{fcfa(d.montant)}</span>
                      </li>
                    ))}
                  </ul>
                </Carte>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
