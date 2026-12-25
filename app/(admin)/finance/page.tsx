"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/context/AuthContext";
import { chaineRequete } from "@/lib/stock";
import {
  API_COMPTA,
  LIBELLE_ACTION,
  LIBELLE_NATURE,
  bornes,
  dateCourte,
  libelle,
  usePeriodeSaisie,
  useRessource,
  type Accueil,
  type Operation,
  type Reglages,
  type Trace,
  type Verification,
} from "@/lib/compta-saisies";
import { ArtPortefeuille, BarrePeriode, Chargement, CptShell, F, I, Tuile, Trait, signe, useAjout } from "@/components/comptabilite/cpt";
import { FormDepense, FormSecuriser, FormVerifier } from "@/components/comptabilite/formulaires";
import { SyntheseResultats, exporterBilan } from "@/components/comptabilite/resultats";

const VUES = [
  { id: "ensemble", label: "Vue d'ensemble", icone: I.graph },
  { id: "comptes", label: "Disposition des comptes", icone: I.wal },
  { id: "resultats", label: "Nos résultats", icone: I.graph },
  { id: "historique", label: "Historique", icone: I.hist },
];

export default function AccueilComptabilitePage() {
  return (
    <Suspense fallback={null}>
      <AccueilComptabilite />
    </Suspense>
  );
}

function AccueilComptabilite() {
  const { token } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const vue = VUES.some((v) => v.id === params.get("vue")) ? (params.get("vue") as string) : "ensemble";
  const [p, setP] = usePeriodeSaisie("semaine");
  const b = bornes(p);
  const { data: a, erreur, recharger } = useRessource<Accueil>(token, `${API_COMPTA}/accueil${chaineRequete(b)}`);
  const { data: reglages } = useRessource<Reglages>(token, `${API_COMPTA}/reglages`);
  const [depense, setDepense] = useAjout("depense");
  const [verifier, setVerifier] = useAjout("verifier");
  const [securiser, setSecuriser] = useAjout("securiser");
  const allerVue = (id: string) => router.replace(`${pathname}${id === "ensemble" ? "" : `?vue=${id}`}`, { scroll: false });
  const fait = (fermer: (v: boolean) => void) => () => {
    fermer(false);
    recharger();
  };

  return (
    <CptShell titre={null} sous="Toutes les données viennent de la plateforme et de vos saisies">
      {!a ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <section className="hero">
            <div>
              <h2>
                Tout ce <em>qu&apos;on a</em>
              </h2>
              <Trait />
              <div className={`num${a.tout_ce_quon_a < 0 ? " neg" : ""}`}>{signe(a.tout_ce_quon_a)}</div>
              <p className="sous">Argent disponible, montant sécurisé et produits, moins ce qu&apos;on doit payer</p>
              <div className="secu">
                <i>{I.cad}</i>
                <div>
                  <small>Montant sécurisé</small>
                  <b>{F(a.montant_securise)}</b>
                </div>
                <button type="button" className="btn pri mini" onClick={() => setSecuriser(true)}>
                  Sécuriser un montant
                </button>
              </div>
            </div>
            <div className="art">
              <ArtPortefeuille />
            </div>
          </section>

          <div className="g4" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            <button type="button" className="tuile" style={{ "--c": "#d06a00", alignItems: "center", border: 0 } as React.CSSProperties} onClick={() => setDepense(true)}>
              <i className="ico">{I.rec}</i>
              <span>Dépense</span>
            </button>
            <button type="button" className="tuile" style={{ "--c": "#0a8a5f", alignItems: "center", border: 0 } as React.CSSProperties} onClick={() => setVerifier(true)}>
              <i className="ico">{I.ok}</i>
              <span>Vérifier</span>
            </button>
            <button type="button" className="tuile" style={{ "--c": "#1769e6", alignItems: "center", border: 0 } as React.CSSProperties} onClick={() => setSecuriser(true)}>
              <i className="ico">{I.cad}</i>
              <span>Sécuriser</span>
            </button>
            <Link href="/finance/investissements?ajout=investissement" className="tuile" style={{ "--c": "#6246ea", alignItems: "center" } as React.CSSProperties}>
              <i className="ico">{I.box}</i>
              <span>Investir</span>
            </Link>
          </div>

          <nav className="seg vues" aria-label="Vues de l'accueil">
            {VUES.map((v) => (
              <button key={v.id} type="button" aria-pressed={vue === v.id} onClick={() => allerVue(v.id)}>
                {v.label}
              </button>
            ))}
          </nav>

          {vue === "ensemble" ? <VueEnsemble a={a} periode={libelle(p)} /> : null}
          {vue === "comptes" ? <VueComptes a={a} token={token} onVerifier={() => setVerifier(true)} /> : null}
          {vue === "resultats" ? (
            <section className="carte">
              <header>
                <div>
                  <h3>Nos résultats</h3>
                  <p className="mut petit">Les ventes livrées et payées, les frais, les dépenses et ce qu&apos;on a gagné</p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="btn mini" onClick={() => window.print()}>
                    Bilan PDF
                  </button>
                  <button type="button" className="btn mini" onClick={() => exporterBilan(a, libelle(p))}>
                    Bilan Excel
                  </button>
                </div>
              </header>
              <BarrePeriode p={p} onChange={setP} />
              <SyntheseResultats a={a} />
              <p className="mut petit" style={{ marginTop: 12 }}>
                {a.chiffres.commandes_livrees} commande{a.chiffres.commandes_livrees > 1 ? "s" : ""} livrée{a.chiffres.commandes_livrees > 1 ? "s" : ""} et payée{a.chiffres.commandes_livrees > 1 ? "s" : ""} ·{" "}
                <Link href="/finance/ventes" style={{ color: "var(--act)", fontWeight: 600 }}>
                  Bénéfice de chaque commande
                </Link>{" "}
                ·{" "}
                <Link href="/finance/resultat" style={{ color: "var(--act)", fontWeight: 600 }}>
                  Compte de résultat détaillé
                </Link>
              </p>
            </section>
          ) : null}
          {vue === "historique" ? <VueHistorique token={token} p={p} setP={setP} /> : null}
        </>
      )}

      {depense && token ? <FormDepense token={token} reglages={reglages} onFermer={() => setDepense(false)} onFait={fait(setDepense)} /> : null}
      {verifier && token && a ? <FormVerifier token={token} reglages={reglages} attendu={a.argent_disponible.montant} onFermer={() => setVerifier(false)} onFait={fait(setVerifier)} /> : null}
      {securiser && token && a ? (
        <FormSecuriser token={token} reglages={reglages} disponible={a.argent_disponible.montant} securise={a.montant_securise} onFermer={() => setSecuriser(false)} onFait={fait(setSecuriser)} />
      ) : null}
    </CptShell>
  );
}

function VueEnsemble({ a, periode }: { a: Accueil; periode: string }) {
  const c = a.chiffres;
  return (
    <>
      <div className="g4">
        <Tuile icone={I.wal} couleur="#0a8a5f" label="Argent disponible" valeur={signe(a.argent_disponible.montant)} aide="Sur tous les comptes et en espèces" href="/finance?vue=comptes" />
        <Tuile icone={I.graph} couleur="#1769e6" label="Chiffre d'affaires" valeur={F(c.chiffre_affaires_net)} aide={`Vendu, livré et payé · ${c.commandes_livrees} commande${c.commandes_livrees > 1 ? "s" : ""}`} href="/finance/ventes" />
        <Tuile icone={I.box} couleur="#6246ea" label="Argent dans les produits" valeur={F(a.argent_produits.total)} aide="Pas encore vendu, toujours à nous" href="/finance/investissements" />
        <Tuile icone={I.rec} couleur="#c01f3c" label="Argent qu'on doit payer" valeur={F(a.a_payer.total)} aide="Commissions, livraisons, fournisseurs, charges" href="/finance/a-payer" />
      </div>
      <SyntheseResultats a={a} />
      <p className="mut petit" style={{ marginTop: 10 }}>
        Résultats : <span style={{ textTransform: "capitalize" }}>{periode}</span>. Changez de période dans « Nos résultats ».{" "}
        <Link href="/finance/analyse" style={{ color: "var(--act)", fontWeight: 600 }}>
          Graphiques sur 12 mois
        </Link>
      </p>
    </>
  );
}

function VueComptes({ a, token, onVerifier }: { a: Accueil; token: string | null; onVerifier: () => void }) {
  const { data: verifs } = useRessource<Verification[]>(token, `${API_COMPTA}/verifications`);
  const d = a.argent_disponible.derniere_verification;
  return (
    <>
      <section className="carte">
        <header>
          <div>
            <h3>Disposition des comptes</h3>
            <p className="mut petit">
              {d ? `Dernier comptage le ${dateCourte(d.date)} (${F(d.montant)}), plus les opérations notées depuis.` : "Aucun comptage pour le moment : écrivez l'argent de chaque compte pour démarrer."}
            </p>
          </div>
          <button type="button" className="btn pri mini" onClick={onVerifier}>
            Vérifier mon argent
          </button>
        </header>
        {a.disposition.comptes.map((c) => (
          <div key={c.id} className="ligne">
            <div>
              <div className="t">{c.nom}</div>
              <div className="d">{c.compte === null ? "Pas encore compté" : `Compté : ${F(c.compte)}`}</div>
            </div>
            <div className="m">{signe(c.montant)}</div>
          </div>
        ))}
        {Math.abs(a.disposition.non_reparti) >= 1 ? (
          <div className="ligne">
            <div>
              <div className="t">Pas encore réparti</div>
              <div className="d">Ventes, retraits et paiements enregistrés par la plateforme depuis le dernier comptage</div>
            </div>
            <div className="m">{signe(a.disposition.non_reparti)}</div>
          </div>
        ) : null}
        <div className="ligne">
          <div className="t">Argent disponible</div>
          <div className="m grad" style={{ fontSize: 20 }}>{signe(a.argent_disponible.montant)}</div>
        </div>
        <p className="note">L&apos;argent des comptes est écrit à la main : il n&apos;y a aucun lien avec la banque ou le mobile money.</p>
      </section>
      <section className="carte">
        <h3>Vérifications</h3>
        {!verifs ? <p className="mut">Chargement…</p> : verifs.length === 0 ? <p className="vide" style={{ marginTop: 12 }}>Aucune vérification.</p> : null}
        {verifs?.map((v) => (
          <div key={v.id} className="ligne">
            <div>
              <div className="t">{dateCourte(v.date)} · {v.par ?? "—"}</div>
              <div className="d">Compté {F(v.total_compte)} · On devrait avoir {F(v.attendu)}{v.note ? ` · ${v.note}` : ""}</div>
            </div>
            <div className="m">
              {v.ecart === null || Math.abs(v.ecart) < 1 ? <span className="tag v">Juste</span> : v.ecart < 0 ? <span className="tag r">Manque {F(-v.ecart)}</span> : <span className="tag o">{F(v.ecart)} en trop</span>}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

function VueHistorique({ token, p, setP }: { token: string | null; p: ReturnType<typeof usePeriodeSaisie>[0]; setP: (p: ReturnType<typeof usePeriodeSaisie>[0]) => void }) {
  const { data: ops } = useRessource<Operation[]>(token, `${API_COMPTA}/operations${chaineRequete(bornes(p))}`);
  const { data: traces } = useRessource<Trace[]>(token, `${API_COMPTA}/traces`);
  return (
    <div className="grille2">
      <section className="carte">
        <header>
          <h3>Argent entré et sorti</h3>
          <Link href="/finance/journal" className="btn mini">
            Journal complet
          </Link>
        </header>
        <BarrePeriode p={p} onChange={setP} />
        <p className="mut petit">Les saisies à la main. Les ventes et paiements de la plateforme sont dans le journal complet.</p>
        {!ops ? <p className="mut">Chargement…</p> : ops.length === 0 ? <p className="vide" style={{ marginTop: 12 }}>Rien sur cette période.</p> : null}
        {ops?.map((o) => (
          <div key={o.id} className="ligne">
            <div>
              <div className="t">{o.libelle}</div>
              <div className="d">
                {LIBELLE_NATURE[o.nature]} · {dateCourte(o.date)}
                {o.compte ? ` · ${o.compte}` : ""}
                {o.par ? ` · par ${o.par}` : ""}
              </div>
            </div>
            <div className={`m ${o.sens > 0 ? "plus" : o.sens < 0 ? "moins" : ""}`}>
              {o.sens > 0 ? "+ " : o.sens < 0 ? "− " : ""}
              {F(o.montant)}
            </div>
          </div>
        ))}
      </section>
      <section className="carte">
        <h3>Trace des changements</h3>
        <p className="mut petit">Qui, quand, l&apos;ancien et le nouveau montant.</p>
        {!traces ? <p className="mut">Chargement…</p> : traces.length === 0 ? <p className="vide" style={{ marginTop: 12 }}>Aucun changement.</p> : null}
        {traces?.map((t) => (
          <div key={t.id} className="ligne">
            <div>
              <div className="t">{t.libelle}</div>
              <div className="d">
                <span className="tag">{LIBELLE_ACTION[t.action] ?? t.action}</span> {dateCourte(t.date)} · {new Date(t.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · {t.par ?? "—"}
              </div>
            </div>
            <div className="m petit">
              {t.ancien_montant !== null && t.nouveau_montant !== null ? (
                <>
                  <s className="mut">{F(t.ancien_montant)}</s> → {F(t.nouveau_montant)}
                </>
              ) : t.nouveau_montant !== null ? (
                F(t.nouveau_montant)
              ) : t.ancien_montant !== null ? (
                <s className="mut">{F(t.ancien_montant)}</s>
              ) : null}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
