"use client";

import { useState, type ReactNode } from "react";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { XIcon } from "@/components/icons";
import { nomCommercial, type LignePerformance, type ObjectifsCategorie } from "@/lib/performanceCommerciaux";

const CHAMP = "h-11 w-full rounded-xl border border-brand-line px-3 text-sm";

function Cadre({ titre, sousTitre, onClose, children }: { titre: string; sousTitre: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-brand-ink">{titre}</h2>
            <p className="mt-1 text-xs text-brand-muted">{sousTitre}</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-muted" aria-label="Fermer">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Champ({ label, aide, children }: { label: string; aide?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-brand-ink">{label}</span>
      {children}
      {aide ? <span className="text-[11px] text-brand-muted">{aide}</span> : null}
    </label>
  );
}

/** Objectifs mensuels par défaut de chaque catégorie (PUT /admin/commerciaux/objectifs). */
export function ModaleObjectifsDefaut({ objectifs, token, onClose, onEnregistre }: { objectifs: ObjectifsCategorie; token: string; onClose: () => void; onEnregistre: () => void }) {
  const [valeurs, setValeurs] = useState({
    interne: { ventes: String(objectifs.interne.ventes), ca: String(objectifs.interne.ca || "") },
    independant: { ventes: String(objectifs.independant.ventes), ca: String(objectifs.independant.ca || "") },
  });
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  function changer(categorie: "interne" | "independant", champ: "ventes" | "ca", v: string) {
    setValeurs((x) => ({ ...x, [categorie]: { ...x[categorie], [champ]: v.replace(/[^\d]/g, "") } }));
  }

  async function enregistrer() {
    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch("/admin/commerciaux/objectifs", {
        method: "PUT",
        token,
        body: {
          interne: { ventes: Number(valeurs.interne.ventes || 0), ca: Number(valeurs.interne.ca || 0) },
          independant: { ventes: Number(valeurs.independant.ventes || 0), ca: Number(valeurs.independant.ca || 0) },
        },
      });
      onEnregistre();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'enregistrer les objectifs.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Cadre
      titre="Objectifs mensuels par défaut"
      sousTitre="Appliqués à chaque commercial de la catégorie, sauf objectif personnalisé. Ils sont ramenés à la période affichée (semaine, trimestre, année…). 0 = pas d'objectif."
      onClose={onClose}
    >
      {erreur ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{erreur}</p> : null}
      <div className="mt-5 grid gap-5">
        {(["interne", "independant"] as const).map((cat) => (
          <div key={cat} className="rounded-2xl border border-brand-line p-4">
            <p className="text-sm font-bold text-brand-ink">{cat === "interne" ? "Commerciaux internes" : "Commerciaux indépendants"}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Champ label="Ventes / mois">
                <input inputMode="numeric" value={valeurs[cat].ventes} onChange={(e) => changer(cat, "ventes", e.target.value)} className={CHAMP} />
              </Champ>
              <Champ label="Chiffre d'affaires / mois (F)">
                <input inputMode="numeric" value={valeurs[cat].ca} onChange={(e) => changer(cat, "ca", e.target.value)} placeholder="0 = aucun" className={CHAMP} />
              </Champ>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={enregistrer}
        disabled={enCours}
        className="bg-gradient-brand-blue mt-5 flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-white disabled:opacity-50"
      >
        {enCours ? "Enregistrement…" : "Enregistrer les objectifs"}
      </button>
    </Cadre>
  );
}

/** Objectif propre à un commercial (PATCH /admin/commerciaux/{id}/objectif) — vide = objectif de sa catégorie. */
export function ModaleObjectifCommercial({ ligne, token, onClose, onEnregistre }: { ligne: LignePerformance; token: string; onClose: () => void; onEnregistre: () => void }) {
  const [ventes, setVentes] = useState(ligne.objectif.personnalise && ligne.objectif.ventes_mensuel ? String(ligne.objectif.ventes_mensuel) : "");
  const [ca, setCa] = useState(ligne.objectif.personnalise && ligne.objectif.ca_mensuel ? String(ligne.objectif.ca_mensuel) : "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer(reinitialiser = false) {
    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/commerciaux/${ligne.user_id}/objectif`, {
        method: "PATCH",
        token,
        body: reinitialiser
          ? { objectif_ventes_mensuel: null, objectif_ca_mensuel: null }
          : { objectif_ventes_mensuel: ventes === "" ? null : Number(ventes), objectif_ca_mensuel: ca === "" ? null : Number(ca) },
      });
      onEnregistre();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'enregistrer l'objectif.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Cadre titre={`Objectif de ${nomCommercial(ligne)}`} sousTitre="Objectif mensuel personnalisé. Laissez vide pour reprendre l'objectif par défaut de sa catégorie." onClose={onClose}>
      {erreur ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{erreur}</p> : null}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Champ label="Ventes / mois" aide={ligne.objectif.personnalise ? undefined : `Actuel (catégorie) : ${ligne.objectif.ventes_mensuel ?? "aucun"}`}>
          <input inputMode="numeric" value={ventes} onChange={(e) => setVentes(e.target.value.replace(/[^\d]/g, ""))} className={CHAMP} />
        </Champ>
        <Champ
          label="Chiffre d'affaires / mois (F)"
          aide={ligne.objectif.personnalise ? undefined : `Actuel (catégorie) : ${ligne.objectif.ca_mensuel ? ligne.objectif.ca_mensuel.toLocaleString("fr-FR") + " F" : "aucun"}`}
        >
          <input inputMode="numeric" value={ca} onChange={(e) => setCa(e.target.value.replace(/[^\d]/g, ""))} className={CHAMP} />
        </Champ>
      </div>
      <div className="mt-5 flex gap-2">
        {ligne.objectif.personnalise ? (
          <button type="button" onClick={() => enregistrer(true)} disabled={enCours} className="h-11 flex-1 rounded-full border border-brand-line text-sm font-semibold text-brand-muted disabled:opacity-50">
            Revenir au défaut
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => enregistrer(false)}
          disabled={enCours}
          className="bg-gradient-brand-blue h-11 flex-1 rounded-full text-sm font-semibold text-white disabled:opacity-50"
        >
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </Cadre>
  );
}
