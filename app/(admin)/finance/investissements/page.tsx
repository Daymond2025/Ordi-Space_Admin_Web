"use client";

import { Suspense, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { API_COMPTA, dateCourte, useRessource, type Investissement, type Investissements, type Reglages } from "@/lib/compta-saisies";
import { Chargement, CptShell, F, I, Tuile, signe, useAjout } from "@/components/comptabilite/cpt";
import { FormInvestissement, FormMouvementInvestissement } from "@/components/comptabilite/formulaires";

export default function InvestissementsPage() {
  return (
    <Suspense fallback={null}>
      <InvestissementsContenu />
    </Suspense>
  );
}

function InvestissementsContenu() {
  const { token } = useAuth();
  const { data, erreur, recharger } = useRessource<Investissements>(token, `${API_COMPTA}/investissements`);
  const { data: reglages } = useRessource<Reglages>(token, `${API_COMPTA}/reglages`);
  const [ajout, setAjout] = useAjout("investissement");
  const [mvt, setMvt] = useState<{ inv: Investissement; sorte: "retour" | "perte" } | null>(null);
  const [filtre, setFiltre] = useState<"tous" | "en_cours" | "termine">("tous");
  const fini = () => {
    setAjout(false);
    setMvt(null);
    recharger();
  };
  async function supprimer(i: Investissement) {
    if (!token || !window.confirm(`Supprimer l'investissement « ${i.libelle} » ? Il restera dans la trace des changements.`)) return;
    await apiFetch(`${API_COMPTA}/investissements/${i.id}`, { method: "DELETE", token });
    recharger();
  }
  const liste = (data?.investissements ?? []).filter((i) => filtre === "tous" || (filtre === "termine" ? i.termine : !i.termine));
  const t = data?.totaux;

  return (
    <CptShell titre="Investissements" sous="L'argent mis dans les produits, les sacs, les cartons ou autre chose, et ce qui est revenu">
      {!data || !t ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <div className="g4">
            <Tuile icone={I.box} plein="linear-gradient(130deg,#0b3fd4,#2b8df5)" label="Investissement sortant" valeur={F(t.sortant)} aide="L'argent qu'on a mis" />
            <Tuile icone={I.wal} couleur="#0a8a5f" label="Investissement entrant" valeur={F(t.entrant)} aide="L'argent obtenu grâce aux ventes" />
            <Tuile icone={I.graph} couleur="#6246ea" label="Retour sur investissement" valeur={signe(t.benefice)} aide="Le bénéfice sur ce qu'on a vendu" />
            <Tuile icone={I.cad} couleur="#d06a00" label="Investissement en cours" valeur={F(t.en_cours)} aide={t.perdu > 0 ? `Perdu : ${F(t.perdu)}` : "Pas encore vendu, toujours à nous"} />
          </div>
          <section className="carte">
            <header>
              <div className="seg" role="group" aria-label="Filtre">
                {(["tous", "en_cours", "termine"] as const).map((f) => (
                  <button key={f} type="button" aria-pressed={filtre === f} onClick={() => setFiltre(f)}>
                    {f === "tous" ? "Tous" : f === "en_cours" ? "En cours" : "Terminés"}
                  </button>
                ))}
              </div>
              <button type="button" className="btn pri mini" onClick={() => setAjout(true)}>
                Ajouter un investissement
              </button>
            </header>
            <p className="mut petit">Chaque arrivage du stock acheté par Ordi&apos;Space devient un investissement. Les plus anciens arrivages sont vendus en premier.</p>
            {liste.length === 0 ? <p className="vide" style={{ marginTop: 12 }}>Aucun investissement.</p> : null}
            {liste.map((i) => {
              const part = i.sortant > 0 ? Math.min(100, Math.round(((i.sortant - i.en_cours - i.perdu) / i.sortant) * 100)) : 0;
              return (
                <div key={i.id} className="ligne">
                  <div>
                    <div className="t">
                      {i.libelle} <span className={`tag${i.origine === "stock" ? " k" : ""}`}>{i.type}</span>{" "}
                      {i.termine ? <span className="tag v">Terminé</span> : null}
                      {i.perdu > 0 ? <span className="tag r">Perdu {F(i.perdu)}</span> : null}
                    </div>
                    <div className="d">
                      {dateCourte(i.date)}
                      {i.quantite ? ` · ${i.quantite} unité${i.quantite > 1 ? "s" : ""}` : ""}
                      {i.reference ? ` · ${i.reference}` : ""}
                      {i.fournisseur ? ` · ${i.fournisseur}` : ""}
                      {i.stock_produit ? ` · relié à ${i.stock_produit}` : ""}
                      {i.date_retour_prevue ? ` · retour prévu le ${dateCourte(i.date_retour_prevue)}` : ""}
                    </div>
                    <div className="d" style={{ marginTop: 4 }}>
                      Mis {F(i.sortant)} · Revenu {F(i.entrant)} · Bénéfice {signe(i.benefice)} · En cours {F(i.en_cours)}
                    </div>
                    <div className="barre" style={{ marginTop: 6, maxWidth: 360 }} title={`${part} % vendu ou revenu`}>
                      <i style={{ width: `${part}%` }} />
                    </div>
                  </div>
                  <div className="m">{F(i.sortant)}</div>
                  {i.origine === "manuel" ? (
                    <div className="act">
                      {!i.stock_produit_id ? (
                        <button type="button" className="btn mini" onClick={() => setMvt({ inv: i, sorte: "retour" })}>
                          Argent revenu
                        </button>
                      ) : null}
                      <button type="button" className="btn mini" onClick={() => setMvt({ inv: i, sorte: "perte" })}>
                        Déclarer une perte
                      </button>
                      <button type="button" className="btn mini rouge" onClick={() => supprimer(i)}>
                        Supprimer
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </section>
        </>
      )}
      {token && ajout ? <FormInvestissement token={token} reglages={reglages} onFermer={() => setAjout(false)} onFait={fini} /> : null}
      {token && mvt ? <FormMouvementInvestissement token={token} reglages={reglages} investissement={mvt.inv} sorte={mvt.sorte} onFermer={() => setMvt(null)} onFait={fini} /> : null}
    </CptShell>
  );
}
