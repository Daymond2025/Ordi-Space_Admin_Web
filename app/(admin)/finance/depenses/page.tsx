"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete } from "@/lib/stock";
import { API_COMPTA, bornes, dateCourte, moisCourant, nomMois, usePeriodeSaisie, useRessource, type ChargeFixe, type Charges, type Operation, type Reglages } from "@/lib/compta-saisies";
import { BarrePeriode, Chargement, CptShell, F, I, Tuile, useAjout } from "@/components/comptabilite/cpt";
import { FormCharge, FormDepense, FormPayerCharge } from "@/components/comptabilite/formulaires";

export default function DepensesPage() {
  return (
    <Suspense fallback={null}>
      <Depenses />
    </Suspense>
  );
}

function Depenses() {
  const { token } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const vue = params.get("vue") === "fixes" ? "fixes" : "variables";
  const { data: reglages } = useRessource<Reglages>(token, `${API_COMPTA}/reglages`);
  const [ajoutDepense, setAjoutDepense] = useAjout("depense");
  const [ajoutCharge, setAjoutCharge] = useAjout("charge");

  return (
    <CptShell titre="Dépenses" sous="Les charges variables, par semaine. Les charges fixes, par mois.">
      <nav className="seg" style={{ width: "fit-content", marginTop: 8 }} aria-label="Type de dépenses">
        <button type="button" aria-pressed={vue === "variables"} onClick={() => router.replace(pathname, { scroll: false })}>
          Charges variables
        </button>
        <button type="button" aria-pressed={vue === "fixes"} onClick={() => router.replace(`${pathname}?vue=fixes`, { scroll: false })}>
          Charges fixes
        </button>
      </nav>
      {token ? (
        vue === "variables" ? (
          <Variables token={token} reglages={reglages} ajout={ajoutDepense} setAjout={setAjoutDepense} />
        ) : (
          <Fixes token={token} reglages={reglages} ajout={ajoutCharge} setAjout={setAjoutCharge} />
        )
      ) : null}
    </CptShell>
  );
}

function Variables({ token, reglages, ajout, setAjout }: { token: string; reglages: Reglages | null; ajout: boolean; setAjout: (v: boolean) => void }) {
  const [p, setP] = usePeriodeSaisie("semaine");
  const { data: ops, erreur, recharger } = useRessource<Operation[]>(token, `${API_COMPTA}/operations${chaineRequete({ ...bornes(p), nature: "depense" })}`);
  const total = (ops ?? []).reduce((s, o) => s + o.montant, 0);
  const parType = Object.entries((ops ?? []).reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.type ?? "Divers"]: (acc[o.type ?? "Divers"] ?? 0) + o.montant }), {})).sort((a, b) => b[1] - a[1]);
  async function supprimer(o: Operation) {
    if (!window.confirm(`Supprimer la dépense « ${o.libelle} » (${F(o.montant)}) ? Elle restera dans la trace des changements.`)) return;
    await apiFetch(`${API_COMPTA}/operations/${o.id}`, { method: "DELETE", token });
    recharger();
  }
  return (
    <>
      <BarrePeriode p={p} onChange={setP} />
      <div className="g4">
        <Tuile icone={I.rec} couleur="#d06a00" label="Charges variables" valeur={F(total)} aide={`${ops?.length ?? 0} dépense${(ops?.length ?? 0) > 1 ? "s" : ""}`} />
        {parType.slice(0, 3).map(([t, v]) => (
          <Tuile key={t} icone={I.rec} couleur="#4a6286" label={t} valeur={F(v)} aide={total ? `${Math.round((v / total) * 100)} % des dépenses` : undefined} />
        ))}
      </div>
      <section className="carte">
        <header>
          <h3>Dépenses notées</h3>
          <button type="button" className="btn pri mini" onClick={() => setAjout(true)}>
            Noter une dépense
          </button>
        </header>
        {!ops ? <Chargement erreur={erreur} /> : ops.length === 0 ? <p className="vide">Aucune dépense sur cette période.</p> : null}
        {ops?.map((o) => (
          <div key={o.id} className="ligne">
            <div>
              <div className="t">
                {o.libelle} {o.type && o.type !== o.libelle ? <span className="tag">{o.type}</span> : null}
              </div>
              <div className="d">
                {dateCourte(o.date)}
                {o.auteur ? ` · ${o.auteur}` : ""}
                {o.compte ? ` · ${o.compte}` : ""}
                {o.par ? ` · noté par ${o.par}` : ""}
                {o.recu ? (
                  <>
                    {" · "}
                    <a href={o.recu} target="_blank" rel="noreferrer" style={{ color: "var(--act)", fontWeight: 600 }}>
                      Reçu
                    </a>
                  </>
                ) : null}
              </div>
            </div>
            <div className="m moins">− {F(o.montant)}</div>
            <div className="act">
              <button type="button" className="btn mini rouge" onClick={() => supprimer(o)}>
                Supprimer
              </button>
            </div>
          </div>
        ))}
      </section>
      {ajout ? <FormDepense token={token} reglages={reglages} onFermer={() => setAjout(false)} onFait={() => { setAjout(false); recharger(); }} /> : null}
    </>
  );
}

function Fixes({ token, reglages, ajout, setAjout }: { token: string; reglages: Reglages | null; ajout: boolean; setAjout: (v: boolean) => void }) {
  const [mois, setMois] = useState(moisCourant());
  const { data, erreur, recharger } = useRessource<Charges>(token, `${API_COMPTA}/charges?mois=${mois}`);
  const [edition, setEdition] = useState<ChargeFixe | null>(null);
  const [paiement, setPaiement] = useState<{ charge: ChargeFixe; avance: boolean } | null>(null);
  const decale = (n: number) => {
    const d = new Date(`${mois}-01T00:00:00`);
    d.setMonth(d.getMonth() + n);
    setMois(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  async function supprimer(c: ChargeFixe) {
    if (!window.confirm(`Supprimer la charge fixe « ${c.libelle} » ? Les paiements déjà faits restent dans l'historique.`)) return;
    await apiFetch(`${API_COMPTA}/charges/${c.id}`, { method: "DELETE", token });
    recharger();
  }
  const fini = () => {
    setEdition(null);
    setPaiement(null);
    setAjout(false);
    recharger();
  };
  const actives = data?.charges.filter((c) => c.actif_ce_mois) ?? [];
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "14px 0 4px" }}>
        <button type="button" className="btn mini" aria-label="Mois précédent" onClick={() => decale(-1)}>
          <span style={{ width: 16, display: "grid" }}>{I.gauche}</span>
        </button>
        <b style={{ fontFamily: "var(--f-sora)", textTransform: "capitalize" }}>{nomMois(mois)}</b>
        <button type="button" className="btn mini" aria-label="Mois suivant" onClick={() => decale(1)}>
          <span style={{ width: 16, display: "grid" }}>{I.droite}</span>
        </button>
      </div>
      {!data ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <div className="g4">
            <Tuile icone={I.cal} couleur="#1769e6" label="Charges fixes du mois" valeur={F(data.total)} aide={`${actives.length} charge${actives.length > 1 ? "s" : ""}`} />
            <Tuile icone={I.wal} couleur="#c01f3c" label="Pas encore payé" valeur={F(data.reste)} />
            <Tuile icone={I.graph} couleur="#0a8a5f" label="Part des jours passés" valeur={F(data.prorata_jours_passes)} aide="Ce qui compte dans le résultat" />
          </div>
          <section className="carte">
            <header>
              <h3>Charges fixes</h3>
              <button type="button" className="btn pri mini" onClick={() => setAjout(true)}>
                Ajouter une charge fixe
              </button>
            </header>
            {data.charges.length === 0 ? <p className="vide">Aucune charge fixe. Ajoutez les salaires, le loyer, les abonnements…</p> : null}
            {data.charges.map((c) => (
              <div key={c.id} className="ligne" style={c.actif_ce_mois ? undefined : { opacity: 0.55 }}>
                <div>
                  <div className="t">
                    {c.libelle} {c.type ? <span className="tag">{c.type}</span> : null}
                  </div>
                  <div className="d">
                    {F(c.montant)} par mois
                    {c.beneficiaire ? ` · ${c.beneficiaire}` : ""}
                    {c.jour_paiement ? ` · le ${c.jour_paiement}` : ""}
                    {c.avances > 0 ? ` · avances ${F(c.avances)}` : ""}
                    {!c.actif_ce_mois ? " · pas ce mois-ci" : ""}
                  </div>
                </div>
                <div className="m">
                  {!c.actif_ce_mois ? null : c.paye ? (
                    <span className="tag v">Payé</span>
                  ) : (
                    <button type="button" className="btn mini" style={{ color: "#c01f3c" }} onClick={() => setPaiement({ charge: c, avance: false })}>
                      Pas encore payé · {F(c.reste)}
                    </button>
                  )}
                </div>
                <div className="act">
                  {c.salaire && c.actif_ce_mois && !c.paye ? (
                    <button type="button" className="btn mini" onClick={() => setPaiement({ charge: c, avance: true })}>
                      Donner une avance
                    </button>
                  ) : null}
                  <button type="button" className="btn mini" onClick={() => setEdition(c)}>
                    Modifier
                  </button>
                  <button type="button" className="btn mini rouge" onClick={() => supprimer(c)}>
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
      {ajout || edition ? <FormCharge token={token} reglages={reglages} charge={edition} onFermer={() => { setAjout(false); setEdition(null); }} onFait={fini} /> : null}
      {paiement ? <FormPayerCharge token={token} reglages={reglages} charge={paiement.charge} periode={mois} avance={paiement.avance} onFermer={() => setPaiement(null)} onFait={fini} /> : null}
    </>
  );
}
