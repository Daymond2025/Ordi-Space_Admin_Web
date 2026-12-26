"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { GardeStock } from "@/components/stock/GardeStock";
import { useRessource } from "@/lib/compta-saisies";
import { API_STOCK, ETATS_PRODUIT, ETIQUETTES, jourCourt, n, STATUTS_PRODUIT, type Etiquette, type Fiche, type UniteLigne } from "@/lib/stock-gestion";
import { Bord, Dessin, F, Historique, I, LigneUnite, StkShell, Trait } from "@/components/stock-gestion/stk";
import { Chargement, Formulaire, Panneau } from "@/components/comptabilite/cpt";

type Onglet = "stats" | "serie" | "infos" | "hist";
type Action = "numeros" | "defectueux" | "remettre" | "perte" | "echange" | { modifier: UniteLigne } | null;

/** Fiche d'un produit : photo, nom, prix, disponibles, puis quatre onglets. */
export default function FicheProduit() {
  return <GardeStock page="produits">{(d) => (d.role === "responsable_relais" ? <VersAncienne /> : <Contenu />)}</GardeStock>;
}

/** Le responsable de point relais garde la fiche limitée à son lieu. */
function VersAncienne() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => router.replace(`/stock/produits/${id}/gestion`), [id, router]);
  return null;
}

function Contenu() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const { data, erreur, recharger } = useRessource<Fiche>(token, `${API_STOCK}/produits/${id}`);
  const [onglet, setOnglet] = useState<Onglet>("stats");
  const [vue, setVue] = useState(0);
  const [action, setAction] = useState<Action>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!data) return <StkShell><Chargement erreur={erreur} /></StkShell>;
  const p = data.produit;
  const c = data.compteurs;
  const d = data.droits;
  const photo = p.photos[Math.min(vue, Math.max(0, p.photos.length - 1))];
  const cles = [p.categorie, p.marque, ETATS_PRODUIT[p.etat] ?? p.etat, p.processeur, p.memoire_ram && `RAM ${p.memoire_ram}`, p.stockage, p.ecran, p.garantie_mois ? `Garantie ${p.garantie_mois} mois` : null].filter(Boolean) as string[];
  const fini = (texte: string) => {
    setAction(null);
    setMessage(texte);
    recharger();
  };
  const ong = (k: Onglet, l: string) => (
    <button type="button" aria-pressed={onglet === k} onClick={() => setOnglet(k)}>
      {l}
    </button>
  );

  return (
    <StkShell>
      <div className="haut">
        <Link href="/stock/notre-stock" className="btn">
          Retour
        </Link>
        <div className="seg" role="group" aria-label="Affichage">
          {ong("stats", "Statistiques")}
          {ong("serie", "Stock")}
          {ong("infos", "Informations")}
          {ong("hist", "Historique")}
        </div>
      </div>

      <section className="hero">
        <div>
          <h2>{p.nom}</h2>
          <Trait />
          <div className="cles">
            {cles.map((x) => (
              <span key={x} className="tag">
                {x}
              </span>
            ))}
          </div>
          <div className="duo">
            <div>
              <b className="num">{c.prix_vente ? F(c.prix_vente) : "—"}</b>
              <span>Prix de vente</span>
            </div>
            <div>
              <b className="num">{n(c.disponibles)}</b>
              <span>Disponibles{c.reserves ? `, ${n(c.reserves)} réservés` : ""}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {d.peut_distribuer ? (
              <Link href={`/stock/produits/${p.id}/gestion?action=distribuer`} className="btn pri fl">
                Distribuer
                <i>{I.fleche}</i>
              </Link>
            ) : null}
            {d.peut_entree ? (
              <Link href="/stock/entrees/nouvelle" className="btn">
                Ajouter du stock
              </Link>
            ) : null}
          </div>
        </div>
        <div className="art">
          {photo ? (
            <div style={{ width: "100%" }}>
              <div className="gp">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt={p.nom} />
              </div>
              {p.photos.length > 1 ? (
                <div className="min">
                  {p.photos.map((x, k) => (
                    <button key={x} type="button" aria-pressed={x === photo} aria-label={`Voir la photo ${k + 1}`} onClick={() => setVue(k)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={x} alt="" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <Dessin categorie={p.categorie} />
          )}
        </div>
      </section>

      {message ? <p className="note b" role="status">{message}</p> : null}

      {onglet === "stats" ? <Statistiques data={data} onAction={setAction} /> : null}
      {onglet === "serie" ? <Series data={data} onAction={setAction} /> : null}
      {onglet === "infos" ? <Informations data={data} /> : null}
      {onglet === "hist" ? <Historique liste={data.historique} avecNom={false} pas={20} /> : null}

      {action ? <Actions data={data} action={action} onFermer={() => setAction(null)} onFini={fini} /> : null}
    </StkShell>
  );
}

// ------------------------------------------------------------ Statistiques

function Statistiques({ data, onAction }: { data: Fiche; onAction: (a: Action) => void }) {
  const c = data.compteurs;
  const d = data.droits;
  const s = STATUTS_PRODUIT[c.statut ?? "ok"];
  const avecNumero = (e: Etiquette) => data.unites.filter((u) => u.id && u.etiquette === e).length;
  const marge = c.prix_vente && c.prix_fournisseur ? c.prix_vente - c.prix_fournisseur : null;
  return (
    <>
      <div className="acts">
        <div>
          {d.peut_actions ? (
            <>
              <button type="button" className="btn" disabled={!avecNumero("stock")} onClick={() => onAction("defectueux")}>
                Défectueux
              </button>
              {c.defectueux ? (
                <button type="button" className="btn" onClick={() => onAction("remettre")}>
                  Remettre en stock
                </button>
              ) : null}
              <button type="button" className="btn" disabled={!avecNumero("vendu")} onClick={() => onAction("echange")}>
                Échange
              </button>
              <button type="button" className="btn" disabled={!avecNumero("stock") && !c.defectueux} onClick={() => onAction("perte")}>
                Perte
              </button>
            </>
          ) : (
            <Link href="/stock/declarations" className="btn">
              Déclarer une casse ou une perte
            </Link>
          )}
        </div>
        <div>
          {c.chez_fournisseur ? <span className="tag b">Sous-traitance</span> : <span className={`tag ${s.ton}`}>{s.label}</span>}
          <span className={`tag ${c.publie ? "k" : ""}`}>{c.publie ? "Au catalogue" : "Hors catalogue"}</span>
        </div>
      </div>
      {d.peut_actions && c.depot_sans_numero > 0 && !avecNumero("stock") ? (
        <p className="note">Pour déclarer un défaut ou une perte, enregistrez d&apos;abord les numéros de série des unités (onglet Stock).</p>
      ) : null}

      <Bord c={c} voitArgent={d.voit_argent} />

      <div className="deux">
        <section className="carte">
          <header>
            <h3>Catalogue en ligne</h3>
          </header>
          {data.catalogue ? (
            <>
              <div className="rg">
                <span>Produits en ligne</span>
                <b>{n(c.catalogue)}</b>
              </div>
              <div className="rg">
                <span>Prix au catalogue</span>
                <b>{F(data.catalogue.prix_vente)}</b>
              </div>
              <div className="rg">
                <span>État de l&apos;annonce</span>
                <b>{data.catalogue.actif ? "Publiée" : "Retirée"}</b>
              </div>
              {data.catalogue.catalogues.length ? (
                <div className="rg">
                  <span>Catalogues</span>
                  <b>{data.catalogue.catalogues.join(", ")}</b>
                </div>
              ) : null}
            </>
          ) : (
            <p className="mut">Pas encore distribué</p>
          )}
        </section>
        <section className="carte">
          <header>
            <h3>Points relais</h3>
          </header>
          {data.points_relais.length ? (
            data.points_relais.map((r) => (
              <div key={r.id} className="rg">
                <span>{r.nom}</span>
                <b>
                  {n(r.chez_eux)} chez eux · {n(r.vendus)} vendus
                </b>
              </div>
            ))
          ) : (
            <p className="mut">Pas encore distribué</p>
          )}
        </section>
      </div>

      {d.voit_argent && c.prix_vente ? (
        <section className="carte">
          <header>
            <h3>Le calcul du bénéfice</h3>
          </header>
          <div className="calc">
            <div>
              <span>Prix de vente</span>
              <span>{F(c.prix_vente)}</span>
            </div>
            <div>
              <span>Prix fournisseur (moyenne pondérée du stock au dépôt)</span>
              <span>{c.prix_fournisseur !== null && c.prix_fournisseur !== undefined ? `− ${F(c.prix_fournisseur)}` : "À compléter"}</span>
            </div>
            <div className="tot">
              <span>Marge avant bonus et commissions</span>
              <span className={marge !== null && marge < 0 ? "moins" : ""}>{marge !== null ? F(marge) : "—"}</span>
            </div>
          </div>
          <p className="mut petit" style={{ marginTop: 8 }}>
            Les bonus et la commission sont pris sur la marge d&apos;Ordi&apos;Space ; le client paie le prix affiché. Le bénéfice de chaque vente est calculé à la livraison.
          </p>
        </section>
      ) : null}
    </>
  );
}

// ----------------------------------------------------------- Stock (numéros)

function Series({ data, onAction }: { data: Fiche; onAction: (a: Action) => void }) {
  const [filtre, setFiltre] = useState<Etiquette | "">("");
  const [q, setQ] = useState("");
  const [tout, setTout] = useState(false);
  const nb = (e?: Etiquette) => data.unites.filter((u) => !e || u.etiquette === e).reduce((t, u) => t + (u.nombre ?? 1), 0);
  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.unites.filter((u) => (!filtre || u.etiquette === filtre) && (!t || [u.numero, u.client, u.telephone].join(" ").toLowerCase().includes(t)));
  }, [data, filtre, q]);
  const etiquettes = (Object.keys(ETIQUETTES) as Etiquette[]).filter((e) => e === "stock" || e === "vendu" || nb(e) > 0);
  const sans = data.compteurs.depot_sans_numero;

  return (
    <section className="carte">
      <header>
        <h2>Stock</h2>
        {data.droits.peut_numeros ? (
          <button type="button" className="btn pri" disabled={!sans} onClick={() => onAction("numeros")}>
            Ajouter des numéros
          </button>
        ) : null}
      </header>
      {sans ? <p className="mut">{n(sans)} au dépôt sans numéro de série</p> : null}
      <div className="puces" role="group" aria-label="Filtrer les unités">
        <button type="button" aria-pressed={filtre === ""} onClick={() => setFiltre("")}>
          Tous {n(nb())}
        </button>
        {etiquettes.map((e) => (
          <button key={e} type="button" aria-pressed={filtre === e} onClick={() => setFiltre(e)}>
            {e === "vendu" ? "Vendus" : ETIQUETTES[e].label} {n(nb(e))}
          </button>
        ))}
      </div>
      <input className="champ" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Numéro de série, client ou téléphone" aria-label="Rechercher une unité" />
      <div style={{ marginTop: 6 }}>
        {liste.length ? (
          (tout ? liste : liste.slice(0, 30)).map((u, i) => (
            <LigneUnite
              key={u.id ?? `v${i}`}
              u={u}
              photo={data.produit.photos[0]}
              categorie={data.produit.categorie}
              action={
                u.id && u.numero && data.droits.peut_numeros ? (
                  <button type="button" className="btn mini" onClick={() => onAction({ modifier: u })}>
                    Modifier
                  </button>
                ) : null
              }
            />
          ))
        ) : (
          <p className="mut" style={{ paddingTop: 14 }}>
            Aucun numéro enregistré
          </p>
        )}
        {liste.length > 30 ? (
          <button type="button" className="btn mini" style={{ marginTop: 10 }} onClick={() => setTout(!tout)}>
            {tout ? "Réduire" : `Tout afficher (${n(liste.length)})`}
          </button>
        ) : null}
      </div>
    </section>
  );
}

// ------------------------------------------------------------- Informations

function Ligne({ l, v }: { l: string; v: ReactNode }) {
  return (
    <div className="rg">
      <span>{l}</span>
      <b className={v ? "" : "mut"}>{v || "Non renseigné"}</b>
    </div>
  );
}

function Informations({ data }: { data: Fiche }) {
  const p = data.produit;
  const c = data.compteurs;
  const voit = data.droits.voit_argent;
  return (
    <>
      <section className="carte">
        <header>
          <h3>Photos</h3>
        </header>
        {p.photos.length ? (
          <div className="gal">
            {p.photos.map((x, k) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={x} src={x} alt={`Photo ${k + 1} de ${p.nom}`} />
            ))}
          </div>
        ) : (
          <p className="mut">Aucune photo</p>
        )}
      </section>
      <div className="haut" style={{ marginTop: 22 }}>
        <h2>Informations</h2>
        {data.droits.peut_modifier ? (
          <Link href={`/stock/produits/${p.id}/gestion?action=modifier`} className="btn pri">
            Modifier
          </Link>
        ) : null}
      </div>
      <div className="infos">
        <section className="carte">
          <header>
            <h3>Identité</h3>
          </header>
          <Ligne l="Nom" v={p.nom} />
          <Ligne l="Catégorie" v={p.categorie} />
          <Ligne l="Marque" v={p.marque} />
          <Ligne l="Modèle" v={p.modele} />
          <Ligne l="État" v={ETATS_PRODUIT[p.etat] ?? p.etat} />
          <Ligne l="Fournisseur" v={p.fournisseur ?? (c.type_transaction === "achat_vente" ? "Ordi'Space (acheté)" : null)} />
        </section>
        <section className="carte">
          <header>
            <h3>Caractéristiques</h3>
          </header>
          <Ligne l="Processeur" v={p.processeur} />
          <Ligne l="Mémoire RAM" v={p.memoire_ram} />
          <Ligne l="Stockage" v={p.stockage} />
          <Ligne l="Taille d'écran" v={p.ecran} />
        </section>
        <section className="carte">
          <header>
            <h3>Prix</h3>
          </header>
          <Ligne l="Prix fournisseur" v={voit ? (c.prix_fournisseur ? F(c.prix_fournisseur) : null) : "Réservé"} />
          <Ligne l="Prix de vente" v={c.prix_vente ? F(c.prix_vente) : null} />
          <Ligne l="Marge" v={voit ? (c.prix_vente && c.prix_fournisseur ? F(c.prix_vente - c.prix_fournisseur) : null) : "Réservé"} />
        </section>
        <section className="carte">
          <header>
            <h3>Garantie et suivi</h3>
          </header>
          <Ligne l="Garantie" v={p.garantie_mois ? `${p.garantie_mois} mois` : data.catalogue?.garantie_mois ? `${data.catalogue.garantie_mois} mois` : "Aucune"} />
          <Ligne l="Suivi par numéro de série" v={p.suivi_serie ? "Oui" : "Non"} />
          <Ligne l="Alerte stock bas" v={`${n(p.seuil_alerte)} restants`} />
          <Ligne l="Date d'ajout" v={jourCourt(p.cree_le)} />
        </section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ actions

function Actions({ data, action, onFermer, onFini }: { data: Fiche; action: NonNullable<Action>; onFermer: () => void; onFini: (t: string) => void }) {
  const { token } = useAuth();
  const base = `${API_STOCK}/produits/${data.produit.id}`;
  const poster = (chemin: string, body: unknown, method: "POST" | "PUT" = "POST") => apiFetch(chemin, { token: token ?? undefined, method, body });

  if (typeof action === "object") {
    return <ModifierNumero u={action.modifier} onFermer={onFermer} onEnvoyer={async (numero) => { await poster(`${API_STOCK}/unites/${action.modifier.id}/numero`, { numero }, "PUT"); onFini("Numéro modifié"); }} />;
  }
  if (action === "numeros") {
    return (
      <Panneau titre="Ajouter des numéros" aide={`${data.produit.nom}, ${n(data.compteurs.depot_sans_numero)} au dépôt sans numéro`} onFermer={onFermer}>
        <FormNumeros
          prixConnu={data.compteurs.prix_fournisseur !== null || !data.droits.voit_argent}
          onAnnuler={onFermer}
          onEnvoyer={async (numeros, prix) => {
            const r = await poster(`${base}/numeros`, { numeros, prix_fournisseur: prix }) as { enregistres: number };
            onFini(r.enregistres > 1 ? `${r.enregistres} numéros enregistrés` : "Numéro enregistré");
          }}
        />
      </Panneau>
    );
  }
  if (action === "echange") {
    return (
      <Panneau titre="Échange client" aide="L'appareil rendu devient défectueux ; le client en reçoit un autre." onFermer={onFermer}>
        <FormEchange
          data={data}
          onAnnuler={onFermer}
          onEnvoyer={async (v) => {
            await apiFetch(`${API_STOCK}/echange`, { token: token ?? undefined, method: "POST", body: v });
            onFini("Échange enregistré");
          }}
        />
      </Panneau>
    );
  }
  const titres = { defectueux: "Déclarer défectueux", remettre: "Remettre en stock", perte: "Déclarer une perte" } as const;
  return (
    <Panneau titre={titres[action]} aide={data.produit.nom} onFermer={onFermer}>
      <FormUnites
        data={data}
        action={action}
        onAnnuler={onFermer}
        onEnvoyer={async (v) => {
          await poster(`${base}/${action}`, v);
          onFini({ defectueux: "Unité(s) déclarée(s) défectueuse(s)", remettre: "Unité(s) remise(s) en stock", perte: "Perte enregistrée" }[action]);
        }}
      />
    </Panneau>
  );
}

function FormNumeros({ prixConnu, onEnvoyer, onAnnuler }: { prixConnu: boolean; onEnvoyer: (numeros: string[], prix: number | null) => Promise<void>; onAnnuler: () => void }) {
  const [texte, setTexte] = useState("");
  const [prix, setPrix] = useState("");
  const numeros = [...new Set(texte.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))];
  return (
    <Formulaire libelleOk={numeros.length > 1 ? `Enregistrer ${numeros.length} numéros` : "Enregistrer"} onAnnuler={onAnnuler} onEnvoyer={() => onEnvoyer(numeros, prix ? Number(prix) : null)}>
      <label>
        Numéros de série (un par ligne ; une douchette ou un scanner saisit directement ici)
        <textarea rows={6} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Un numéro par ligne" required autoFocus />
      </label>
      {!prixConnu ? (
        <label>
          Prix fournisseur (FCFA)
          <input type="number" inputMode="numeric" min="1" step="1" value={prix} onChange={(e) => setPrix(e.target.value)} required />
        </label>
      ) : null}
      <p className="mut">Un numéro est unique dans tout le stock. Les unités du catalogue déjà en ligne gardent leur place : elles ne sont pas comptées deux fois.</p>
    </Formulaire>
  );
}

function ModifierNumero({ u, onEnvoyer, onFermer }: { u: UniteLigne; onEnvoyer: (n: string) => Promise<void>; onFermer: () => void }) {
  const [v, setV] = useState(u.numero ?? "");
  return (
    <Panneau titre={u.numero ?? "Numéro de série"} aide="Change le numéro de cette unité, pas les quantités du stock." onFermer={onFermer}>
      <Formulaire onAnnuler={onFermer} onEnvoyer={() => onEnvoyer(v)}>
        <label>
          Numéro de série
          <input value={v} onChange={(e) => setV(e.target.value)} required autoFocus />
        </label>
      </Formulaire>
    </Panneau>
  );
}

function FormUnites({ data, action, onEnvoyer, onAnnuler }: { data: Fiche; action: "defectueux" | "remettre" | "perte"; onEnvoyer: (v: object) => Promise<void>; onAnnuler: () => void }) {
  const [source, setSource] = useState<"depot" | "defectueux">(action === "remettre" ? "defectueux" : "depot");
  const etiquette: Etiquette = action === "remettre" || source === "defectueux" ? "defectueux" : "stock";
  const candidates = data.unites.filter((u) => u.id && u.etiquette === etiquette);
  const [choix, setChoix] = useState<number[]>([]);
  const [quantite, setQuantite] = useState("1");
  const [motif, setMotif] = useState("");
  return (
    <Formulaire
      libelleOk="Valider"
      onAnnuler={onAnnuler}
      onEnvoyer={() => onEnvoyer({ unites: choix, quantite: choix.length ? undefined : Number(quantite), motif: motif || undefined, source })}
    >
      {action === "perte" && data.compteurs.defectueux ? (
        <label>
          Unités perdues
          <select value={source} onChange={(e) => { setSource(e.target.value as "depot" | "defectueux"); setChoix([]); }}>
            <option value="depot">Au dépôt</option>
            <option value="defectueux">Défectueuses ({n(data.compteurs.defectueux)})</option>
          </select>
        </label>
      ) : null}
      {candidates.length ? (
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6, maxHeight: 220, overflow: "auto" }}>
          <legend className="mut" style={{ marginBottom: 6 }}>Cochez les unités, ou indiquez seulement une quantité (les plus anciennes d&apos;abord)</legend>
          {candidates.map((u) => (
            <label key={u.id} className="case">
              <input type="checkbox" checked={choix.includes(u.id!)} onChange={(e) => setChoix(e.target.checked ? [...choix, u.id!] : choix.filter((x) => x !== u.id))} />
              {u.numero ?? `Unité sans numéro (${jourCourt(u.enregistre_le) ?? "—"})`}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="err">Aucune unité enregistrée ne correspond. Ajoutez d&apos;abord les numéros de série.</p>
      )}
      {!choix.length ? (
        <label>
          Quantité
          <input type="number" min="1" max={candidates.length || 1} step="1" value={quantite} onChange={(e) => setQuantite(e.target.value)} required />
        </label>
      ) : null}
      {action !== "remettre" ? (
        <label>
          Raison
          <input value={motif} onChange={(e) => setMotif(e.target.value)} required minLength={3} placeholder={action === "perte" ? "Ex. volé, tombé, irréparable" : "Ex. écran cassé, ne démarre pas"} />
        </label>
      ) : null}
      {action === "perte" && data.droits.voit_argent && data.compteurs.prix_fournisseur ? (
        <p className="mut">L&apos;argent est perdu au prix fournisseur : environ {F(data.compteurs.prix_fournisseur * (choix.length || Number(quantite) || 1))}. La perte apparaît aussi dans la comptabilité.</p>
      ) : null}
      {action === "defectueux" ? <p className="mut">L&apos;unité quitte le stock vendable et le catalogue ; elle y revient avec « Remettre en stock » si elle est réparée.</p> : null}
    </Formulaire>
  );
}

function FormEchange({ data, onEnvoyer, onAnnuler }: { data: Fiche; onEnvoyer: (v: { rendue: string; donnee: string; motif: string }) => Promise<void>; onAnnuler: () => void }) {
  const vendues = data.unites.filter((u) => u.id && u.etiquette === "vendu");
  const dispo = data.unites.filter((u) => u.id && u.etiquette === "stock");
  const [rendue, setRendue] = useState(vendues[0]?.id ? String(vendues[0].id) : "");
  const [donnee, setDonnee] = useState(dispo[0]?.id ? String(dispo[0].id) : "");
  const [autre, setAutre] = useState("");
  const [motif, setMotif] = useState("");
  return (
    <Formulaire libelleOk="Valider l'échange" onAnnuler={onAnnuler} onEnvoyer={() => onEnvoyer({ rendue, donnee: autre.trim() || donnee, motif })}>
      <label>
        Appareil rendu par le client
        <select value={rendue} onChange={(e) => setRendue(e.target.value)} required>
          {vendues.map((u) => (
            <option key={u.id} value={u.id!}>
              {u.numero ?? `Unité ${u.id}`} — {u.client ?? (u.commande_id ? `commande #${u.commande_id}` : "client")}
            </option>
          ))}
        </select>
      </label>
      <label>
        Appareil donné en échange
        <select value={donnee} onChange={(e) => setDonnee(e.target.value)} disabled={!!autre.trim()}>
          {dispo.map((u) => (
            <option key={u.id} value={u.id!}>
              {u.numero ?? `Unité ${u.id}`}
            </option>
          ))}
          {!dispo.length ? <option value="">Aucune unité de ce produit au dépôt</option> : null}
        </select>
      </label>
      <label>
        Ou numéro de série d&apos;un autre produit
        <input value={autre} onChange={(e) => setAutre(e.target.value)} placeholder="Scanner ou saisir le numéro" />
      </label>
      <label>
        Problème constaté
        <input value={motif} onChange={(e) => setMotif(e.target.value)} required minLength={3} />
      </label>
    </Formulaire>
  );
}
