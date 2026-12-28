"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { formaterPrix } from "@/lib/types";

type Anomalie = {
  id: number;
  nom: string;
  solde: number;
  controle: { solde_selon_historique: number; ecart_solde: number; retraits_payes_non_deduits: number; solde_negatif: boolean };
};

/**
 * Contrôle des portefeuilles des commerciaux (GET /admin/commerciaux/portefeuilles/controle) :
 * un retrait payé doit être déduit, et le solde doit égaler l'historique. Chaque
 * écart est expliqué et peut être corrigé (inscrit au journal).
 */
export function ControlePortefeuilles({ token, version = 0, onCorrige }: { token: string; version?: number; onCorrige?: () => void }) {
  const [res, setRes] = useState<{ coherent: boolean; anomalies: Anomalie[] } | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [n, setN] = useState(0);

  useEffect(() => {
    let annule = false;
    apiFetch<{ coherent: boolean; anomalies: Anomalie[] }>("/admin/commerciaux/portefeuilles/controle", { token })
      .then((d) => !annule && setRes(d))
      .catch(() => !annule && setRes(null));
    return () => {
      annule = true;
    };
  }, [token, version, n]);

  const corriger = useCallback(
    async (a: Anomalie) => {
      const apres = a.controle.solde_selon_historique - a.controle.retraits_payes_non_deduits;
      if (!confirm(`Corriger le portefeuille de ${a.nom} ? Son solde passera de ${formaterPrix(a.solde)} F à ${formaterPrix(apres)} F. La correction est inscrite au journal.`)) return;
      setEnCours(a.id);
      try {
        await apiFetch(`/admin/commerciaux/${a.id}/portefeuille/corriger`, { method: "POST", token });
        setMessage(`Portefeuille de ${a.nom} corrigé.`);
        setN((x) => x + 1);
        onCorrige?.();
      } catch (e) {
        setMessage(e instanceof ApiRequestError ? e.message : "Correction impossible.");
      } finally {
        setEnCours(null);
      }
    },
    [token, onCorrige],
  );

  if (!res) return null;
  if (res.coherent) {
    return (
      <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
        ✓ Portefeuilles contrôlés : chaque retrait payé est bien déduit et chaque solde correspond à son historique.
        {message ? ` ${message}` : ""}
      </p>
    );
  }

  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
      <p className="text-sm font-bold text-rose-800">Écart dans {res.anomalies.length} portefeuille(s) de commerciaux</p>
      {message ? <p className="mt-1 text-xs text-rose-700">{message}</p> : null}
      <ul className="mt-2 flex flex-col gap-2">
        {res.anomalies.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-xs">
            <div>
              <Link href={`/commerciaux/${a.id}`} className="font-bold text-brand-ink hover:underline">
                {a.nom || `Commercial #${a.id}`}
              </Link>
              <span className="text-brand-muted"> · solde affiché {formaterPrix(a.solde)} F</span>
              <ul className="mt-0.5 list-disc pl-4 text-rose-700">
                {a.controle.retraits_payes_non_deduits > 0 ? <li>{formaterPrix(a.controle.retraits_payes_non_deduits)} F de retraits payés jamais déduits de son portefeuille</li> : null}
                {Math.abs(a.controle.ecart_solde) >= 0.01 ? (
                  <li>
                    Le solde ne correspond pas à son historique ({formaterPrix(a.controle.solde_selon_historique)} F selon les mouvements)
                  </li>
                ) : null}
                {a.controle.solde_negatif ? <li>Solde négatif : une commission a été reprise après un retrait déjà payé (à récupérer sur ses prochaines commissions)</li> : null}
              </ul>
            </div>
            {a.controle.retraits_payes_non_deduits > 0 || Math.abs(a.controle.ecart_solde) >= 0.01 ? (
              <button
                type="button"
                onClick={() => corriger(a)}
                disabled={enCours === a.id}
                className="rounded-full bg-rose-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60"
              >
                {enCours === a.id ? "Correction…" : "Corriger"}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
