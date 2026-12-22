"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, dateHeure, exporterCsv, rafraichirDroitsStock, TYPES_DECLARATION, useOptionsStock, type DroitsStock, type LieuCourt, type Pagine, type UniteCourte, ongletDemande } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { ChampScan } from "@/components/stock/Scanner";
import {
  Badge, BadgeStatut, BarreFiltres, Bouton, BoutonPrincipal, ChargerPlus, Champ, classeChamp, EnTete, Erreur, FichierPrive, messageErreur, Modale, Montant, Onglets, PiedExport, Succes, Tableau, Texte,
  useFiltresStock, usePaginationStock,
} from "@/components/stock/ui";

type Declaration = {
  id: number;
  numero: string;
  date: string;
  type: string;
  lieu: LieuCourt | null;
  article: string | null;
  quantite: number;
  unites: { id: number; identifiant: string }[];
  numero_serie: string | null;
  motif: string;
  photo: string | null;
  valeur: number | null;
  declare_par: string;
  valide_par: string | null;
  motif_refus: string | null;
  statut: string;
  transfert_id: number | null;
  inventaire_id: number | null;
};
type Reponse = { compteurs: Record<string, number>; declarations: Pagine<Declaration>; peut_valider: boolean };
type Inventaire = { id: number; lieu: LieuCourt | null; statut: string; commence_le: string; termine_le: string | null; envoye_le: string | null; commence_par: string; ecarts: number };
type Onglet = "a_valider" | "validee" | "refusee" | "inventaires";

export default function DeclarationsStock() {
  return <GardeStock page="declarations">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const [onglet, setOnglet] = useState<Onglet>(() => ongletDemande<Onglet>(["a_valider", "validee", "refusee", "inventaires"], "a_valider"));
  const [nouvelle, setNouvelle] = useState(false);
  const [succes, setSucces] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const { token } = useAuth();

  return (
    <>
      <EnTete
        titre="Déclarations et inventaire"
        description="Casse, perte, vol, corrections : rien n’est supprimé, chaque écart est déclaré avec photo et validé par le DG."
        action={<BoutonPrincipal onClick={() => setNouvelle(true)}>+ Nouvelle déclaration</BoutonPrincipal>}
      />
      <Succes message={succes} />
      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "a_valider", label: "À valider", compteur: droits.compteurs.declarations },
          { id: "validee", label: "Validées" },
          { id: "refusee", label: "Refusées" },
          { id: "inventaires", label: "Inventaires" },
        ]}
      />
      {onglet === "inventaires" ? (
        <Inventaires droits={droits} />
      ) : (
        <ListeDeclarations key={`${onglet}-${version}`} onglet={onglet} onAction={(m) => (setSucces(m), rafraichirDroitsStock(token))} />
      )}
      {nouvelle ? (
        <FenetreDeclaration
          droits={droits}
          onFermer={() => setNouvelle(false)}
          onFait={(n) => {
            setNouvelle(false);
            setSucces(`Déclaration ${n} envoyée au DG pour validation.`);
            setVersion((v) => v + 1);
            rafraichirDroitsStock(token);
          }}
        />
      ) : null}
    </>
  );
}

function ListeDeclarations({ onglet, onAction }: { onglet: Exclude<Onglet, "inventaires">; onAction: (m: string) => void }) {
  const { token } = useAuth();
  const [filtres, setFiltres] = useFiltresStock();
  const [type, setType] = useState("");
  const [choisie, setChoisie] = useState<Declaration | null>(null);
  const [motifRefus, setMotifRefus] = useState("");
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const chemin = `/admin/stock/declarations${chaineRequete({ onglet, lieu_id: filtres.lieu_id, type, date_debut: filtres.date_debut, date_fin: filtres.date_fin })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante, recharger } = usePaginationStock<Declaration, Reponse>(chemin, (d) => d.declarations);
  const dg = meta?.peut_valider ?? false;

  async function agir(action: "valider" | "refuser") {
    if (!token || !choisie) return;
    setEnCours(true);
    setErreurAction(null);
    try {
      await apiFetch(`/admin/stock/declarations/${choisie.id}/${action}`, { method: "POST", token, body: action === "refuser" ? { motif: motifRefus } : {} });
      onAction(action === "valider" ? `Déclaration ${choisie.numero} validée : le stock est corrigé.` : `Déclaration ${choisie.numero} refusée.`);
      setChoisie(null);
      setMotifRefus("");
      recharger();
    } catch (e) {
      setErreurAction(messageErreur(e));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <BarreFiltres
        champs={["periode", "lieu"]}
        filtres={filtres}
        onChange={setFiltres}
        extra={
          <select className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm" value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
            <option value="">Tous les types</option>
            {Object.entries(TYPES_DECLARATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        }
      />
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={setChoisie}
          vide="Aucune déclaration dans cet onglet."
          colonnes={[
            { titre: "N°", carte: "titre" as const, rendu: (l) => <span className="font-semibold">{l.numero}</span> },
            { titre: "Date", rendu: (l) => dateHeure(l.date) },
            { titre: "Type", carte: "statut" as const, rendu: (l) => <Badge ton={l.type.startsWith("correction") ? "bleu" : "rouge"}>{TYPES_DECLARATION[l.type] ?? l.type}</Badge> },
            { titre: "Lieu", rendu: (l) => <Texte v={l.lieu?.nom} /> },
            { titre: "Article", rendu: (l) => <Texte v={l.article} /> },
            { titre: "Qté", carte: "pied" as const, classe: "text-right", rendu: (l) => l.quantite },
            ...(dg ? [{ titre: "Valeur", carte: "pied" as const, classe: "text-right", rendu: (l: Declaration) => <Montant v={l.valeur} /> }] : []),
            { titre: "Déclaré par", rendu: (l) => l.declare_par },
            { titre: "Statut", carte: "statut" as const, rendu: (l) => <BadgeStatut statut={l.statut} /> },
          ]}
        />
      )}
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport
        total={total}
        onCsv={() =>
          exporterCsv(
            "stock-declarations",
            ["N°", "Date", "Type", "Lieu", "Article", "Quantité", ...(dg ? ["Valeur"] : []), "Motif", "Déclaré par", "Statut"],
            lignes.map((l) => [l.numero, dateHeure(l.date), TYPES_DECLARATION[l.type], l.lieu?.nom, l.article, l.quantite, ...(dg ? [l.valeur] : []), l.motif, l.declare_par, l.statut]),
          )
        }
      />
      {choisie ? (
        <Modale titre={`Déclaration ${choisie.numero}`} onFermer={() => setChoisie(null)} large>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              {choisie.photo ? <FichierPrive chemin={choisie.photo} alt="Justificatif" className="w-full rounded-xl border border-brand-line" /> : <p className="text-sm text-brand-muted">Aucun justificatif (correction).</p>}
            </div>
            <div className="flex flex-col gap-2 text-sm">
              <div className="flex flex-wrap gap-2"><Badge ton="rouge">{TYPES_DECLARATION[choisie.type]}</Badge><BadgeStatut statut={choisie.statut} /></div>
              <p><span className="text-brand-muted">Lieu :</span> {choisie.lieu?.nom}</p>
              <p><span className="text-brand-muted">Article :</span> {choisie.article} × {choisie.quantite}</p>
              {choisie.unites.length ? <p className="font-mono text-xs">{choisie.unites.map((u) => u.identifiant).join(", ")}</p> : null}
              {choisie.numero_serie ? <p><span className="text-brand-muted">N° trouvé :</span> <span className="font-mono">{choisie.numero_serie}</span></p> : null}
              {dg ? <p><span className="text-brand-muted">Valeur :</span> <Montant v={choisie.valeur} /></p> : null}
              <p className="rounded-lg bg-gray-50 p-2 italic">{choisie.motif}</p>
              <p className="text-xs text-brand-muted">Déclaré par {choisie.declare_par} le {dateHeure(choisie.date)}</p>
              {choisie.valide_par ? <p className="text-xs text-brand-muted">Traité par {choisie.valide_par}</p> : null}
              {choisie.motif_refus ? <p className="rounded-lg bg-red-50 p-2 text-xs text-red-800">Refus : {choisie.motif_refus}</p> : null}
            </div>
          </div>
          {dg && choisie.statut === "a_valider" ? (
            <div className="mt-5 flex flex-col gap-3 border-t border-brand-line pt-4">
              <Champ label="Motif en cas de refus">
                <input className={classeChamp} value={motifRefus} onChange={(e) => setMotifRefus(e.target.value)} />
              </Champ>
              <Erreur message={erreurAction} />
              <div className="flex justify-end gap-2">
                <Bouton ton="rouge" disabled={motifRefus.trim().length < 5 || enCours} onClick={() => agir("refuser")}>Refuser</Bouton>
                <Bouton ton="vert" disabled={enCours} onClick={() => agir("valider")}>Valider</Bouton>
              </div>
            </div>
          ) : null}
        </Modale>
      ) : null}
    </>
  );
}

function Inventaires({ droits }: { droits: DroitsStock }) {
  const { token } = useAuth();
  const router = useRouter();
  const options = useOptionsStock(token);
  const [liste, setListe] = useState<Inventaire[] | null>(null);
  const [lieu, setLieu] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const peutCommencer = droits.role === "dg" || droits.role === "gestionnaire";

  useEffect(() => {
    if (!token) return;
    apiFetch<Inventaire[]>("/admin/stock/inventaires", { token }).then(setListe).catch((e) => setErreur(messageErreur(e)));
  }, [token]);

  async function commencer() {
    if (!token || !lieu) return;
    setErreur(null);
    try {
      const r = await apiFetch<{ id: number }>("/admin/stock/inventaires", { method: "POST", token, body: { lieu_id: Number(lieu) } });
      router.push(`/stock/inventaires/${r.id}`);
    } catch (e) {
      setErreur(messageErreur(e));
    }
  }

  return (
    <>
      {peutCommencer ? (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-brand-line bg-white p-4">
          <Champ label="Lieu à inventorier" className="min-w-[220px]">
            <select className={classeChamp} value={lieu} onChange={(e) => setLieu(e.target.value)}>
              <option value="">Choisir…</option>
              {options?.lieux.filter((l) => l.statut === "actif").map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
            </select>
          </Champ>
          <Bouton disabled={!lieu} onClick={commencer}>Commencer un inventaire</Bouton>
          <p className="text-xs text-brand-muted">Pendant le comptage, les transferts depuis ce lieu sont bloqués.</p>
        </div>
      ) : null}
      <Erreur message={erreur} />
      {!liste ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={liste}
          cle={(i) => i.id}
          onClic={(i) => router.push(`/stock/inventaires/${i.id}`)}
          vide="Aucun inventaire."
          colonnes={[
            { titre: "Lieu", rendu: (i) => <span className="font-semibold">{i.lieu?.nom}</span> },
            { titre: "Commencé", rendu: (i) => `${dateHeure(i.commence_le)} · ${i.commence_par}` },
            { titre: "Terminé", rendu: (i) => <Texte v={dateHeure(i.termine_le)} /> },
            { titre: "Écarts", carte: "pied" as const, classe: "text-right", rendu: (i) => (i.statut === "en_cours" ? "—" : i.ecarts > 0 ? <Badge ton="rouge">{i.ecarts}</Badge> : <Badge ton="vert">0</Badge>) },
            { titre: "Statut", carte: "statut" as const, rendu: (i) => <BadgeStatut statut={i.statut} /> },
          ]}
        />
      )}
    </>
  );
}

function FenetreDeclaration({ droits, onFermer, onFait }: { droits: DroitsStock; onFermer: () => void; onFait: (numero: string) => void }) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const [type, setType] = useState("");
  const [lieu, setLieu] = useState(droits.lieu_id ? String(droits.lieu_id) : "");
  const [produit, setProduit] = useState("");
  const [disponibles, setDisponibles] = useState<{ cle: string; unites: UniteCourte[] } | null>(null);
  const [produits, setProduits] = useState<{ id: number; nom: string; suivi_serie: boolean }[]>([]);
  const [coches, setCoches] = useState<number[]>([]);
  const [quantite, setQuantite] = useState("1");
  const [numeroSerie, setNumeroSerie] = useState("");
  const [prixAchat, setPrixAchat] = useState("");
  const [motif, setMotif] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiFetch<{ id: number; nom: string; suivi_serie: boolean }[]>("/admin/stock/produits", { token }).then(setProduits).catch(() => undefined);
  }, [token]);

  const cle = `${lieu}-${produit}`;
  useEffect(() => {
    if (!token || !lieu || !produit) return;
    apiFetch<UniteCourte[]>(`/admin/stock/unites/disponibles?lieu_id=${lieu}&stock_produit_id=${produit}`, { token })
      .then((unites) => setDisponibles({ cle: `${lieu}-${produit}`, unites }))
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, lieu, produit]);

  const p = produits.find((x) => String(x.id) === produit);
  const unites = disponibles?.cle === cle ? disponibles.unites : [];
  const correction = type.startsWith("correction");
  const plus = type === "correction_plus";
  const designerUnites = p?.suivi_serie && !plus;

  const pret =
    type && lieu && p && motif.trim().length >= 20 && (correction || photo) &&
    (designerUnites ? coches.length > 0 : plus && p.suivi_serie ? numeroSerie.trim() : Number(quantite) > 0);

  function scanner(code: string) {
    const c = code.trim().toUpperCase().replace(/\s+/g, "");
    const u = unites.find((x) => [x.numero_serie_fabricant, x.numero_revendeur].some((n) => n && n.toUpperCase() === c));
    if (!u) {
      setErreur(`Le numéro ${c} n’est pas disponible dans ce lieu pour ce produit.`);
      return;
    }
    setErreur(null);
    setCoches((s) => (s.includes(u.id) ? s : [...s, u.id]));
  }

  async function envoyer() {
    if (!token || !pret) return;
    setEnvoi(true);
    setErreur(null);
    const fd = new FormData();
    fd.append("type", type);
    fd.append("lieu_id", lieu);
    fd.append("stock_produit_id", produit);
    coches.forEach((u) => fd.append("unites[]", String(u)));
    if (!designerUnites) fd.append("quantite", plus && p?.suivi_serie ? "1" : quantite);
    if (numeroSerie) fd.append("numero_serie", numeroSerie);
    if (prixAchat) fd.append("prix_achat", prixAchat);
    fd.append("motif", motif);
    if (photo) fd.append("photo", photo);
    try {
      const r = await apiFetch<{ id: number; numero: string }>("/admin/stock/declarations", { method: "POST", token, body: fd });
      onFait(r.numero);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Modale titre="Nouvelle déclaration" onFermer={onFermer} large>
      <div className="grid gap-4 md:grid-cols-3">
        <Champ label="Type" requis>
          <select className={classeChamp} value={type} onChange={(e) => (setType(e.target.value), setCoches([]))}>
            <option value="">Choisir…</option>
            {Object.entries(TYPES_DECLARATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Champ>
        <Champ label="Lieu" requis>
          <select className={classeChamp} value={lieu} disabled={droits.role === "responsable_relais"} onChange={(e) => (setLieu(e.target.value), setCoches([]))}>
            <option value="">Choisir…</option>
            {options?.lieux.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Article" requis>
          <select className={classeChamp} value={produit} onChange={(e) => (setProduit(e.target.value), setCoches([]))}>
            <option value="">Choisir…</option>
            {produits.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
          </select>
        </Champ>
      </div>

      {designerUnites ? (
        <div className="mt-4 flex flex-col gap-3">
          <ChampScan onCode={scanner} continu />
          <ul className="max-h-52 divide-y divide-brand-line overflow-y-auto rounded-xl border border-brand-line">
            {unites.length === 0 ? <li className="px-3 py-3 text-center text-sm text-brand-muted">Aucune unité disponible.</li> : null}
            {unites.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <input type="checkbox" checked={coches.includes(u.id)} onChange={(e) => setCoches((s) => (e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id)))} />
                <span className="font-mono text-xs">{u.identifiant}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : p ? (
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {plus && p.suivi_serie ? (
            <Champ label="N° de série de l’unité trouvée" requis><input className={`${classeChamp} font-mono`} value={numeroSerie} onChange={(e) => setNumeroSerie(e.target.value)} /></Champ>
          ) : (
            <Champ label="Quantité" requis aide={!plus ? `${unites.length} disponible(s)` : undefined}>
              <input type="number" min={1} className={classeChamp} value={quantite} onChange={(e) => setQuantite(e.target.value)} />
            </Champ>
          )}
          {plus && droits.voit_prix_achat ? (
            <Champ label="Prix d’achat (si connu)"><input type="number" min={0} className={classeChamp} value={prixAchat} onChange={(e) => setPrixAchat(e.target.value)} /></Champ>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Champ label="Motif détaillé" requis aide={`${motif.trim().length}/20 caractères minimum`}>
          <textarea rows={3} className={classeChamp} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </Champ>
        <Champ label="Photo / justificatif" requis={!correction}>
          <input type="file" accept="image/*" capture="environment" className={classeChamp} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </Champ>
      </div>
      <div className="mt-4"><Erreur message={erreur} /></div>
      <div className="mt-4 flex justify-end gap-2">
        <Bouton ton="neutre" onClick={onFermer}>Annuler</Bouton>
        <Bouton disabled={!pret || envoi} onClick={envoyer}>{envoi ? "Patientez…" : "Envoyer au DG"}</Bouton>
      </div>
    </Modale>
  );
}
