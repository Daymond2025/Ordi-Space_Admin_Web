"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { API_COMPTA, dateCourte, nomMois, useRessource, type APayer, type PartAPayer, type Reglages } from "@/lib/compta-saisies";
import { Chargement, CptShell, F, I, Tuile, useAjout } from "@/components/comptabilite/cpt";
import { FormDette, FormMarquerPaye, FormPayerCharge } from "@/components/comptabilite/formulaires";
import { BoutonPayerFournisseur } from "@/components/BoutonPayerFournisseur";

const GROUPES: Record<string, string> = { relais: "Points relais", livreur: "Livreurs" };
const OBJET: Record<string, string> = { commission_relais: "Commission", livraison: "Livraison" };
/** Blocs payés fournisseur par fournisseur depuis cette page. */
const PAYABLES = ["fournisseurs", "achats_stock"];
/** Portefeuilles payés en validant les demandes de retrait. */
const RETRAITS: Record<string, string> = { commerciaux: "/commerciaux/retraits", apporteurs: "/livreurs/retraits" };

export default function APayerPage() {
  return (
    <Suspense fallback={null}>
      <APayerContenu />
    </Suspense>
  );
}

function APayerContenu() {
  const { token } = useAuth();
  const { data, erreur, recharger } = useRessource<APayer>(token, `${API_COMPTA}/a-payer`);
  const { data: reglages } = useRessource<Reglages>(token, `${API_COMPTA}/reglages`);
  const [ajoutDette, setAjoutDette] = useAjout("dette");
  const [parts, setParts] = useState<PartAPayer[] | null>(null);
  const [dette, setDette] = useState<APayer["dettes"][number] | null>(null);
  const [charge, setCharge] = useState<APayer["charges"][number] | null>(null);
  const fini = () => {
    setParts(null);
    setDette(null);
    setCharge(null);
    setAjoutDette(false);
    recharger();
  };

  const parPersonne = Object.values(
    (data?.parts ?? []).reduce<Record<string, { groupe: string; nom: string; parts: PartAPayer[] }>>((acc, p) => {
      const k = `${p.groupe}|${p.beneficiaire}`;
      (acc[k] ??= { groupe: p.groupe, nom: p.beneficiaire, parts: [] }).parts.push(p);
      return acc;
    }, {}),
  ).sort((a, b) => b.parts.reduce((s, x) => s + x.montant, 0) - a.parts.reduce((s, x) => s + x.montant, 0));
  const totalGroupe = (g: string) => (data?.parts ?? []).filter((p) => p.groupe === g).reduce((s, p) => s + p.montant, 0);
  const portefeuilles = data?.portefeuilles.reduce((s, b) => s + b.montant, 0) ?? 0;
  const total = data ? data.total_parts + data.total_charges + data.total_dettes + portefeuilles : 0;

  async function supprimerDette(d: APayer["dettes"][number]) {
    if (!token || !window.confirm(`Retirer « ${d.libelle} » des sommes à payer ?`)) return;
    await apiFetch(`${API_COMPTA}/dettes/${d.id}`, { method: "DELETE", token });
    recharger();
  }

  return (
    <CptShell titre="À payer" sous="Les commissions, les livraisons, les fournisseurs et les charges pas encore payées">
      {!data ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <div className="g4">
            <Tuile icone={I.wal} plein="linear-gradient(130deg,#c9184a,#e2486a)" label="Total à payer" valeur={F(total)} aide={`${data.parts.length + data.charges.length + data.dettes.length} paiement${data.parts.length + data.charges.length + data.dettes.length > 1 ? "s" : ""} à faire`} />
            <Tuile icone={I.main} couleur="#6246ea" label="Commissions et livraisons" valeur={F(data.total_parts)} aide={`${parPersonne.length} personne${parPersonne.length > 1 ? "s" : ""}`} />
            <Tuile icone={I.box} couleur="#1769e6" label="Fournisseurs et portefeuilles" valeur={F(portefeuilles)} aide="Payés par retrait ou règlement" />
            <Tuile icone={I.cal} couleur="#d06a00" label="Charges et autres sommes" valeur={F(data.total_charges + data.total_dettes)} />
          </div>

          <div className="g4" style={{ marginTop: 0 }}>
            {Object.entries(GROUPES).map(([g, l]) => (
              <Tuile key={g} icone={I.main} couleur="#4a6286" label={l} valeur={F(totalGroupe(g))} />
            ))}
          </div>

          <section className="carte">
            <header>
              <div>
                <h3>Commissions et livraisons</h3>
                <p className="mut petit">Ventes livrées et payées depuis le {dateCourte(data.date_depart)}. Si le point relais ou le livreur a déjà gardé sa part, marquez-la aussi « payé ».</p>
              </div>
            </header>
            {parPersonne.length === 0 ? <p className="vide">Rien à payer pour le moment.</p> : null}
            {parPersonne.map((g) => {
              const t = g.parts.reduce((s, p) => s + p.montant, 0);
              return (
                <details key={`${g.groupe}${g.nom}`} className="ligne" style={{ display: "block" }}>
                  <summary style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto auto", gap: 12, alignItems: "center", cursor: "pointer", listStyle: "none" }}>
                    <div>
                      <div className="t">{g.nom}</div>
                      <div className="d">
                        {GROUPES[g.groupe] ?? g.groupe} · {g.parts.length} commande{g.parts.length > 1 ? "s" : ""}
                      </div>
                    </div>
                    <div className="m">{F(t)}</div>
                    <button type="button" className="btn pri mini" onClick={(e) => { e.preventDefault(); setParts(g.parts); }}>
                      Tout payer
                    </button>
                  </summary>
                  {g.parts.map((p) => (
                    <div key={`${p.commande_id}${p.objet}`} className="ligne" style={{ paddingLeft: 12 }}>
                      <div>
                        <div className="t">
                          {OBJET[p.objet]} ·{" "}
                          <Link href={`/clients/commandes/${p.commande_id}`} style={{ color: "var(--act)" }}>
                            commande #{p.commande_id}
                          </Link>
                        </div>
                        <div className="d">
                          {dateCourte(p.date)}
                          {p.client ? ` · ${p.client}` : ""}
                        </div>
                      </div>
                      <div className="m">
                        {F(p.montant)}{" "}
                        <button type="button" className="btn mini" onClick={() => setParts([p])}>
                          Marquer payé
                        </button>
                      </div>
                    </div>
                  ))}
                </details>
              );
            })}
          </section>

          <div className="grille2">
            <section className="carte">
              <header>
                <h3>Charges pas encore payées</h3>
                <Link href="/finance/depenses?vue=fixes" className="btn mini">
                  Charges fixes
                </Link>
              </header>
              {data.charges.length === 0 ? <p className="vide">Toutes les charges sont payées.</p> : null}
              {data.charges.map((c) => (
                <div key={`${c.charge_fixe_id}${c.periode}`} className="ligne">
                  <div>
                    <div className="t">{c.libelle}</div>
                    <div className="d" style={{ textTransform: "none" }}>
                      {nomMois(c.periode)}
                      {c.avances > 0 ? ` · avances ${F(c.avances)}` : ""}
                      {c.beneficiaire ? ` · ${c.beneficiaire}` : ""}
                    </div>
                  </div>
                  <div className="m">
                    {F(c.reste)}{" "}
                    <button type="button" className="btn mini" onClick={() => setCharge(c)}>
                      Payer
                    </button>
                  </div>
                </div>
              ))}
            </section>

            <section className="carte">
              <header>
                <h3>Autres sommes à payer</h3>
                <button type="button" className="btn pri mini" onClick={() => setAjoutDette(true)}>
                  Ajouter une somme à payer
                </button>
              </header>
              {data.dettes.length === 0 ? <p className="vide">Aucune autre somme à payer.</p> : null}
              {data.dettes.map((d) => (
                <div key={d.id} className="ligne">
                  <div>
                    <div className="t">{d.libelle}</div>
                    <div className="d">
                      {d.beneficiaire ? `${d.beneficiaire} · ` : ""}
                      {d.echeance ? `avant le ${dateCourte(d.echeance)}` : `depuis le ${dateCourte(d.date)}`}
                      {d.reste < d.montant ? ` · ${F(d.montant - d.reste)} déjà payé` : ""}
                    </div>
                  </div>
                  <div className="m">{F(d.reste)}</div>
                  <div className="act">
                    <button type="button" className="btn mini" onClick={() => setDette(d)}>
                      Payer
                    </button>
                    <button type="button" className="btn mini rouge" onClick={() => supprimerDette(d)}>
                      Retirer
                    </button>
                  </div>
                </div>
              ))}
            </section>
          </div>

          <section className="carte">
            <header>
              <div>
                <h3>Fournisseurs et portefeuilles</h3>
                <p className="mut petit">Payez chaque fournisseur ici (ventes à reverser et dettes du stock en une fois). Commerciaux et apporteurs : en validant leurs retraits.</p>
              </div>
              <Link href="/finance/engagements" className="btn mini">
                Détail
              </Link>
            </header>
            {data.portefeuilles.map((b) =>
              PAYABLES.includes(b.cle) ? (
                // Fournisseurs : un bouton « Payer » par fournisseur (portefeuille + dettes du stock en une fois).
                <details key={b.cle} className="ligne" style={{ display: "block" }} open={b.lignes.length > 0}>
                  <summary style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 12, alignItems: "center", cursor: "pointer", listStyle: "none" }}>
                    <div>
                      <div className="t">{b.libelle}</div>
                      <div className="d">{b.lignes.length} fournisseur{b.lignes.length > 1 ? "s" : ""}</div>
                    </div>
                    <div className="m">{F(b.montant)}</div>
                  </summary>
                  {b.lignes.map((l) => (
                    <div key={l.id} className="ligne" style={{ paddingLeft: 12 }}>
                      <div>
                        <div className="t">
                          <Link href={`/fournisseurs/${l.id}`} style={{ color: "var(--act)" }}>
                            {l.nom ?? "Fournisseur"}
                          </Link>
                        </div>
                      </div>
                      <div className="m" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {F(l.montant)}
                        <BoutonPayerFournisseur fournisseurId={l.id} nom={l.nom} montant={l.montant} onPaye={recharger} className="btn pri mini" />
                      </div>
                    </div>
                  ))}
                </details>
              ) : (
                <div key={b.cle} className="ligne">
                  <div>
                    <div className="t">{b.libelle}</div>
                    <div className="d">
                      {b.lignes.slice(0, 3).map((l) => `${l.nom} ${F(l.montant)}`).join(" · ")}
                      {b.lignes.length > 3 ? ` · +${b.lignes.length - 3}` : ""}
                    </div>
                  </div>
                  <div className="m">{F(b.montant)}</div>
                  {RETRAITS[b.cle] && b.montant > 0 ? (
                    <div className="act">
                      <Link href={RETRAITS[b.cle]} className="btn pri mini">
                        Payer les retraits
                      </Link>
                    </div>
                  ) : null}
                </div>
              ),
            )}
          </section>
        </>
      )}

      {token && parts ? <FormMarquerPaye token={token} reglages={reglages} parts={parts} onFermer={() => setParts(null)} onFait={fini} /> : null}
      {token && dette ? <FormMarquerPaye token={token} reglages={reglages} dette={dette} onFermer={() => setDette(null)} onFait={fini} /> : null}
      {token && charge ? (
        <FormPayerCharge token={token} reglages={reglages} charge={{ id: charge.charge_fixe_id, libelle: charge.libelle, reste: charge.reste }} periode={charge.periode} avance={false} onFermer={() => setCharge(null)} onFait={fini} />
      ) : null}
      {token && ajoutDette ? <FormDette token={token} reglages={reglages} onFermer={() => setAjoutDette(false)} onFait={fini} /> : null}
    </CptShell>
  );
}
