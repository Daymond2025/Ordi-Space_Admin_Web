"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { fcfa } from "@/lib/stock";

/* Frais confirmés pour la comptabilité au passage « Livré et payé » (ou à l'annulation).
   Remplis tout seuls par le système, toujours modifiables. */

type Bonus = { nom: string; cout: number; livraison_offerte?: boolean };
export type Frais = {
  bonus: Bonus[];
  livraison_client: number | null;
  cout_livreur: number | null;
  commission_relais: number | null;
  frais_mobile_money: number;
  carton: number;
  montant_plus: number;
  perte_annulation: number | null;
  raison_annulation: string | null;
};
type Lecture = { confirme: boolean; frais: Frais; montant_total: number; montant_remise: number; frais_livraison: number; mode_paiement: string | null };

const n = (v: string) => Number(v.replace(/\s/g, "").replace(",", ".")) || 0;
const champ = "mt-1 h-10 w-full rounded-xl border border-brand-line bg-white px-3 text-sm";

function Champ({ label, valeur, onChange, aide }: { label: string; valeur: number | null; onChange: (v: number) => void; aide?: string }) {
  return (
    <label className="block text-xs font-medium text-brand-muted">
      {label}
      <input inputMode="numeric" className={champ} value={valeur ?? 0} onChange={(e) => onChange(n(e.target.value))} />
      {aide ? <span className="mt-0.5 block text-[11px] font-normal">{aide}</span> : null}
    </label>
  );
}

function FormFrais({ f, setF, annulation, lecture }: { f: Frais; setF: (f: Frais) => void; annulation: boolean; lecture: Lecture }) {
  const bonus = f.bonus.reduce((s, b) => s + (b.cout || 0), 0);
  const livCharge = (f.cout_livreur ?? 0) - (f.livraison_client ?? 0);
  if (annulation) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-brand-muted">Le produit revient en stock. Les frais déjà faits (livraison, mobile money…) ne reviennent pas : ils sont enlevés du bénéfice.</p>
        <Champ label="Frais déjà faits (FCFA)" valeur={f.perte_annulation} onChange={(v) => setF({ ...f, perte_annulation: v })} />
        <label className="block text-xs font-medium text-brand-muted">
          Raison
          <input className={champ} value={f.raison_annulation ?? ""} onChange={(e) => setF({ ...f, raison_annulation: e.target.value })} placeholder="Ex. : client absent" />
        </label>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-semibold text-brand-ink">Bonus offerts</p>
        {f.bonus.map((b, i) => (
          <div key={i} className="mt-1.5 flex items-center gap-2">
            <input className={`${champ} mt-0 flex-1`} value={b.nom} onChange={(e) => setF({ ...f, bonus: f.bonus.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)) })} />
            <input inputMode="numeric" className={`${champ} mt-0 w-28`} value={b.cout} onChange={(e) => setF({ ...f, bonus: f.bonus.map((x, j) => (j === i ? { ...x, cout: n(e.target.value) } : x)) })} aria-label="Coût" />
            <button type="button" className="text-xs font-semibold text-rose-600" onClick={() => setF({ ...f, bonus: f.bonus.filter((_, j) => j !== i) })}>
              Retirer
            </button>
          </div>
        ))}
        <button type="button" className="mt-1.5 text-xs font-semibold text-[color:var(--brand-blue-end)]" onClick={() => setF({ ...f, bonus: [...f.bonus, { nom: "", cout: 0 }] })}>
          + Ajouter un bonus
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Livraison payée par le client" valeur={f.livraison_client} onChange={(v) => setF({ ...f, livraison_client: v })} />
        <Champ label="Part du livreur" valeur={f.cout_livreur} onChange={(v) => setF({ ...f, cout_livreur: v })} aide={livCharge > 0 ? `${fcfa(livCharge)} à notre charge` : undefined} />
        <Champ label="Commission du point relais" valeur={f.commission_relais} onChange={(v) => setF({ ...f, commission_relais: v })} />
        <Champ label="Frais mobile money" valeur={f.frais_mobile_money} onChange={(v) => setF({ ...f, frais_mobile_money: v })} aide={lecture.mode_paiement === "mobile_money" ? "Payé par mobile money" : undefined} />
        <Champ label="Carton" valeur={f.carton} onChange={(v) => setF({ ...f, carton: v })} />
        <Champ label="Montant en plus (rare)" valeur={f.montant_plus} onChange={(v) => setF({ ...f, montant_plus: v })} />
      </div>
      <p className="rounded-xl bg-brand-surface px-3 py-2 text-xs text-brand-muted">
        Bonus {fcfa(bonus)} · La commission du commercial se modifie dans sa carte, plus bas.
      </p>
    </div>
  );
}

/** Fenêtre affichée avant « Livré et payé » ou « Annulée » : confirme les frais puis applique le statut. */
export function ConfirmerFrais({ token, commandeId, statut, onAnnuler, onConfirmer, enCours }: { token: string; commandeId: string | number; statut: "livree" | "annulee"; onAnnuler: () => void; onConfirmer: (f: Partial<Frais> | null) => void; enCours: boolean }) {
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [f, setF] = useState<Frais | null>(null);
  useEffect(() => {
    apiFetch<Lecture>(`/admin/commandes/${commandeId}/frais`, { token })
      .then((l) => {
        setLecture(l);
        setF(l.frais);
      })
      .catch(() => setLecture(null));
  }, [token, commandeId]);
  const annulation = statut === "annulee";
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 sm:place-items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onAnnuler()}>
      <div className="max-h-[92vh] w-full overflow-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl" role="dialog" aria-modal="true">
        <h3 className="text-base font-semibold text-brand-ink">{annulation ? "Annuler la commande" : "Livré et payé : confirmer les frais"}</h3>
        <p className="mt-1 text-xs text-brand-muted">{annulation ? "Notez les frais déjà faits pour la comptabilité." : "Ces frais se remplissent tout seuls. Vérifiez-les : ils entrent dans le bénéfice de la commande."}</p>
        <div className="mt-4">{!f || !lecture ? <p className="text-sm text-brand-muted">Chargement…</p> : <FormFrais f={f} setF={setF} annulation={annulation} lecture={lecture} />}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onAnnuler} className="h-10 rounded-xl px-4 text-xs font-semibold text-brand-muted">
            Retour
          </button>
          <button
            type="button"
            disabled={enCours || !f}
            onClick={() => onConfirmer(f ? (annulation ? { perte_annulation: f.perte_annulation ?? 0, raison_annulation: f.raison_annulation } : { ...f, bonus: f.bonus.filter((b) => b.nom.trim()), perte_annulation: undefined, raison_annulation: undefined }) : null)}
            className="h-10 rounded-xl bg-brand-ink px-5 text-xs font-semibold text-white disabled:opacity-40"
          >
            {enCours ? "Enregistrement…" : annulation ? "Annuler la commande" : "Confirmer « Livré et payé »"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Carte « Frais pour la comptabilité » d'une commande livrée ou annulée : modifiable. */
export function CarteFrais({ token, commandeId, annulee }: { token: string; commandeId: string | number; annulee: boolean }) {
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [f, setF] = useState<Frais | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    apiFetch<Lecture>(`/admin/commandes/${commandeId}/frais`, { token })
      .then((l) => {
        setLecture(l);
        setF(l.frais);
      })
      .catch(() => setLecture(null));
  }, [token, commandeId]);
  if (!lecture || !f) return null;
  const total = annulee ? (f.perte_annulation ?? 0) : f.bonus.reduce((s, b) => s + (b.cout || 0), 0) + f.frais_mobile_money + f.carton;
  async function enregistrer() {
    if (!f) return;
    setMsg(null);
    try {
      const l = await apiFetch<Lecture>(`/admin/commandes/${commandeId}/frais`, { method: "PUT", token, body: { frais: { ...f, bonus: f.bonus.filter((b) => b.nom.trim()) } } });
      setLecture(l);
      setOuvert(false);
      setMsg("Frais enregistrés.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Enregistrement impossible.");
    }
  }
  return (
    <section className="mt-6 rounded-2xl border border-brand-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-brand-ink">Frais pour la comptabilité</p>
          <p className="text-xs text-brand-muted">
            {lecture.confirme ? (annulee ? `Perte sur annulation : ${fcfa(total)}` : `Bonus, mobile money et carton : ${fcfa(total)}`) : "Pas encore confirmés : les valeurs du système sont utilisées."}
          </p>
        </div>
        <button type="button" onClick={() => setOuvert(!ouvert)} className="rounded-xl border border-brand-line px-3 py-2 text-xs font-semibold">
          {ouvert ? "Fermer" : "Modifier"}
        </button>
      </div>
      {ouvert ? (
        <div className="mt-4">
          <FormFrais f={f} setF={setF} annulation={annulee} lecture={lecture} />
          <button type="button" onClick={enregistrer} className="mt-4 h-10 rounded-xl bg-brand-ink px-5 text-xs font-semibold text-white">
            Enregistrer les frais
          </button>
        </div>
      ) : null}
      {msg ? <p className="mt-2 text-xs text-brand-muted">{msg}</p> : null}
    </section>
  );
}
