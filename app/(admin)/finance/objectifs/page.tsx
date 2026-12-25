"use client";

import { Suspense } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { API_COMPTA, dateCourte, nomMois, useRessource, type Objectif } from "@/lib/compta-saisies";
import { Chargement, CptShell, F, I, useAjout } from "@/components/comptabilite/cpt";
import { FormObjectif } from "@/components/comptabilite/formulaires";

export default function ObjectifsPage() {
  return (
    <Suspense fallback={null}>
      <ObjectifsContenu />
    </Suspense>
  );
}

function ObjectifsContenu() {
  const { token } = useAuth();
  const { data, erreur, recharger } = useRessource<Objectif[]>(token, `${API_COMPTA}/objectifs`);
  const [ajout, setAjout] = useAjout("objectif");
  async function supprimer(o: Objectif) {
    if (!token || !window.confirm(`Supprimer l'objectif « ${o.libelle} » ?`)) return;
    await apiFetch(`${API_COMPTA}/objectifs/${o.id}`, { method: "DELETE", token });
    recharger();
  }
  return (
    <CptShell titre="Objectifs" sous="Le montant qu'on veut atteindre, découpé en semaines (du lundi au dimanche)">
      {!data ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
            <button type="button" className="btn pri" onClick={() => setAjout(true)}>
              {I.cible} Ajouter un objectif
            </button>
          </div>
          {data.length === 0 ? (
            <p className="vide" style={{ marginTop: 18 }}>
              Aucun objectif. Choisissez « vendre » ou « gagner », le montant et le nombre de mois : l&apos;application le découpe en semaines.
            </p>
          ) : null}
          {data.map((o) => {
            const parMois = o.semaines.reduce<Record<string, Objectif["semaines"]>>((acc, s) => ({ ...acc, [s.mois]: [...(acc[s.mois] ?? []), s] }), {});
            const enCours = o.semaines.find((s) => s.etat === "en_cours");
            return (
              <section key={o.id} className="carte">
                <header>
                  <div>
                    <h3>
                      {o.libelle} <span className={`tag ${o.sorte === "vendre" ? "k" : "v"}`}>{o.sorte === "vendre" ? "Vendre" : "Gagner"}</span>
                    </h3>
                    <p className="mut petit">
                      Du {dateCourte(o.debut)} au {dateCourte(o.fin)} · {o.mois} mois · {o.semaines.length} semaines
                    </p>
                  </div>
                  <button type="button" className="btn mini rouge" onClick={() => supprimer(o)}>
                    Supprimer
                  </button>
                </header>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
                  <b className="grad" style={{ fontFamily: "var(--f-sora)", fontSize: 28 }}>{F(o.realise)}</b>
                  <span className="mut">
                    sur {F(o.montant)} · {o.progression} %
                  </span>
                </div>
                <div className="barre" style={{ marginTop: 8, height: 14 }}>
                  <i style={{ width: `${o.progression}%` }} />
                </div>
                {enCours ? (
                  <p className="note b">
                    Cette semaine : il faut <b>{F(enCours.cible)}</b>, déjà <b>{F(enCours.realise ?? 0)}</b>.
                  </p>
                ) : null}
                {Object.entries(parMois).map(([mois, semaines]) => (
                  <div key={mois} style={{ marginTop: 14 }}>
                    <p style={{ fontWeight: 700, textTransform: "capitalize", fontFamily: "var(--f-sora)", fontSize: 14 }}>{nomMois(mois)}</p>
                    {semaines.map((s, i) => {
                      const pc = s.cible > 0 && s.realise !== null ? Math.min(100, Math.round((s.realise / s.cible) * 100)) : 0;
                      return (
                        <div key={s.debut} className="ligne">
                          <div>
                            <div className="t">
                              Semaine {i + 1}{" "}
                              {s.etat === "en_cours" ? <span className="tag k">En cours</span> : s.etat === "passee" ? (pc >= 100 ? <span className="tag v">Atteint</span> : <span className="tag o">Manque {F(s.cible - (s.realise ?? 0))}</span>) : null}
                            </div>
                            <div className="d">
                              {dateCourte(s.debut)} – {dateCourte(s.fin)}
                            </div>
                            {s.realise !== null ? (
                              <div className="barre" style={{ marginTop: 6, maxWidth: 320 }}>
                                <i style={{ width: `${pc}%` }} />
                              </div>
                            ) : null}
                          </div>
                          <div className="m">
                            {s.realise !== null ? `${F(s.realise)} / ` : ""}
                            {F(s.cible)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </section>
            );
          })}
        </>
      )}
      {token && ajout ? <FormObjectif token={token} reglages={null} onFermer={() => setAjout(false)} onFait={() => { setAjout(false); recharger(); }} /> : null}
    </CptShell>
  );
}
