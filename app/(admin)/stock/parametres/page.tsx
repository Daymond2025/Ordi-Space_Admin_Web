"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { fcfa, invaliderOptionsStock, LIBELLES_ROLES, useOptionsStock, type RoleStock } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, BadgeStatut, Bouton, BoutonPrincipal, Carte, Champ, classeChamp, EnTete, Erreur, messageErreur, Modale, Onglets, Succes, Tableau, Texte } from "@/components/stock/ui";

type Lieu = {
  id: number;
  nom: string;
  type: "entrepot" | "point_relais";
  localite_id: number | null;
  commune: string | null;
  adresse: string | null;
  latitude: number | null;
  longitude: number | null;
  responsable_id: number | null;
  responsable_nom: string | null;
  telephone: string | null;
  commission_type: "fixe" | "pourcentage" | null;
  commission_valeur: number | null;
  statut: string;
};
type Utilisateur = { id: number; nom: string; email: string; est_dg: boolean; a_espace_stock: boolean; role: RoleStock; lieu_id: number | null };
type Parametres = { lieux: Lieu[]; reglages: Record<string, number>; utilisateurs: Utilisateur[] };
type Onglet = "lieux" | "commissions" | "seuils" | "roles";

const REGLAGES: { cle: string; label: string; unite: string; groupe: "commissions" | "seuils" }[] = [
  { cle: "stock_commission_independant", label: "Commission commercial indépendant", unite: "FCFA / colis", groupe: "commissions" },
  { cle: "stock_commission_interne", label: "Commission commercial interne", unite: "FCFA / colis", groupe: "commissions" },
  { cle: "stock_marge_faible_pct", label: "Seuil de marge faible", unite: "% du prix de vente", groupe: "seuils" },
  { cle: "stock_delai_preparation_min", label: "Délai de préparation avant alerte", unite: "minutes", groupe: "seuils" },
  { cle: "stock_delai_reception_h", label: "Délai de réception d’un transfert", unite: "heures", groupe: "seuils" },
  { cle: "stock_duree_reservation_h", label: "Durée de réservation", unite: "heures", groupe: "seuils" },
  { cle: "stock_duree_dormant_j", label: "Produit dormant après", unite: "jours sans vente", groupe: "seuils" },
];

export default function ParametresStock() {
  return <GardeStock page="parametres">{() => <Contenu />}</GardeStock>;
}

function Contenu() {
  const { token } = useAuth();
  const [p, setP] = useState<Parametres | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("lieux");
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [lieuEdite, setLieuEdite] = useState<Partial<Lieu> | null>(null);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<Parametres>("/admin/stock/parametres", { token }).then(setP).catch((e) => setErreur(messageErreur(e)));
  }, [token]);
  useEffect(charger, [charger]);

  const fait = (m: string) => {
    setSucces(m);
    setErreur(null);
    invaliderOptionsStock();
    charger();
  };

  return (
    <>
      <EnTete titre="Paramètres" description="Lieux, commissions, seuils et rôles du module stock. Réservé au DG." />
      <Succes message={succes} />
      <Erreur message={erreur} />
      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "lieux", label: "Lieux" },
          { id: "commissions", label: "Commissions" },
          { id: "seuils", label: "Seuils et délais" },
          { id: "roles", label: "Utilisateurs et rôles" },
        ]}
      />
      {!p ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : onglet === "lieux" ? (
        <>
          <div className="flex justify-end">
            <BoutonPrincipal onClick={() => setLieuEdite({ type: "point_relais", statut: "actif" })}>+ Nouveau lieu</BoutonPrincipal>
          </div>
          <Tableau
            lignes={p.lieux}
            cle={(l) => l.id}
            onClic={setLieuEdite}
            colonnes={[
              { titre: "Nom", rendu: (l) => <span className="font-semibold">{l.nom}</span> },
              { titre: "Type", rendu: (l) => <Badge ton={l.type === "entrepot" ? "bleu" : "gris"}>{l.type === "entrepot" ? "Entrepôt" : "Point relais"}</Badge> },
              { titre: "Commune", rendu: (l) => <Texte v={l.commune} /> },
              { titre: "Responsable", rendu: (l) => <Texte v={l.responsable_nom} /> },
              { titre: "Téléphone", rendu: (l) => <Texte v={l.telephone} /> },
              {
                titre: "Commission",
                rendu: (l) =>
                  l.type === "entrepot" ? <span className="text-xs text-brand-muted">—</span> : l.commission_valeur === null ? <Texte v={null} /> : l.commission_type === "pourcentage" ? `${l.commission_valeur} %` : fcfa(l.commission_valeur),
              },
              { titre: "Statut", rendu: (l) => <BadgeStatut statut={l.statut} /> },
            ]}
          />
        </>
      ) : onglet === "roles" ? (
        <Roles utilisateurs={p.utilisateurs} lieux={p.lieux} onFait={fait} onErreur={setErreur} />
      ) : (
        <Reglages groupe={onglet} reglages={p.reglages} onFait={fait} onErreur={setErreur} />
      )}
      {lieuEdite && p ? (
        <FenetreLieu
          lieu={lieuEdite}
          utilisateurs={p.utilisateurs}
          onFermer={() => setLieuEdite(null)}
          onFait={(m) => {
            setLieuEdite(null);
            fait(m);
          }}
        />
      ) : null}
    </>
  );
}

function Reglages({ groupe, reglages, onFait, onErreur }: { groupe: "commissions" | "seuils"; reglages: Record<string, number>; onFait: (m: string) => void; onErreur: (m: string) => void }) {
  const { token } = useAuth();
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(reglages).map(([k, x]) => [k, String(x)])));
  const [envoi, setEnvoi] = useState(false);
  const pret = REGLAGES.every((r) => v[r.cle] !== "" && Number(v[r.cle]) >= 0);

  async function enregistrer() {
    if (!token || !pret) return;
    setEnvoi(true);
    try {
      await apiFetch("/admin/stock/parametres/reglages", { method: "PUT", token, body: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number(x)])) });
      onFait("Réglages enregistrés.");
    } catch (e) {
      onErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Carte>
      {groupe === "commissions" ? (
        <p className="mb-4 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
          La commission d’un point relais se règle sur la fiche du lieu (onglet Lieux). Une commission propre à un produit, si elle existe, prime sur la commission indépendant.
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {REGLAGES.filter((r) => r.groupe === groupe).map((r) => (
          <Champ key={r.cle} label={r.label} requis aide={r.unite}>
            <input type="number" min={0} className={classeChamp} value={v[r.cle] ?? ""} onChange={(e) => setV((a) => ({ ...a, [r.cle]: e.target.value }))} />
          </Champ>
        ))}
      </div>
      <div className="mt-5 flex justify-end">
        <Bouton disabled={!pret || envoi} onClick={enregistrer}>{envoi ? "Patientez…" : "Enregistrer"}</Bouton>
      </div>
    </Carte>
  );
}

function Roles({ utilisateurs, lieux, onFait, onErreur }: { utilisateurs: Utilisateur[]; lieux: Lieu[]; onFait: (m: string) => void; onErreur: (m: string) => void }) {
  const { token } = useAuth();
  const [modifs, setModifs] = useState<Record<number, { role: RoleStock; lieu_id: string }>>({});
  const relais = lieux.filter((l) => l.type === "point_relais" && l.statut !== "ferme");

  async function enregistrer(u: Utilisateur) {
    const m = modifs[u.id];
    if (!token || !m) return;
    try {
      await apiFetch(`/admin/stock/parametres/acces/${u.id}`, { method: "PUT", token, body: { role: m.role, lieu_id: m.role === "responsable_relais" ? Number(m.lieu_id) : null } });
      setModifs(({ [u.id]: _fait, ...reste }) => (void _fait, reste));
      onFait(`Rôle de ${u.nom} enregistré.`);
    } catch (e) {
      onErreur(messageErreur(e));
    }
  }

  return (
    <>
      <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
        Les comptes administrateurs ayant l’espace « Stock » apparaissent ici. Le DG (super-administrateur) voit tout ; les autres reçoivent un rôle. L’accès à l’espace se règle dans Administrateurs.
      </p>
      <Tableau
        lignes={utilisateurs}
        cle={(u) => u.id}
        colonnes={[
          { titre: "Utilisateur", rendu: (u) => <span><span className="font-semibold">{u.nom}</span><span className="block text-xs text-brand-muted">{u.email}</span></span> },
          { titre: "Espace Stock", rendu: (u) => (u.a_espace_stock ? <Badge ton="vert">Oui</Badge> : <Badge ton="gris">Non</Badge>) },
          {
            titre: "Rôle",
            rendu: (u) => {
              if (u.est_dg) return <Badge ton="bleu">{LIBELLES_ROLES.dg}</Badge>;
              const m = modifs[u.id] ?? { role: u.role, lieu_id: u.lieu_id ? String(u.lieu_id) : "" };
              const changer = (x: Partial<typeof m>) => setModifs((s) => ({ ...s, [u.id]: { ...m, ...x } }));
              return (
                <span className="flex flex-wrap items-center gap-2">
                  <select className="rounded-lg border border-brand-line px-2 py-1.5 text-sm" value={m.role} onChange={(e) => changer({ role: e.target.value as RoleStock })}>
                    {(["gestionnaire", "coordinateur", "responsable_relais"] as RoleStock[]).map((r) => <option key={r} value={r}>{LIBELLES_ROLES[r]}</option>)}
                  </select>
                  {m.role === "responsable_relais" ? (
                    <select className="rounded-lg border border-brand-line px-2 py-1.5 text-sm" value={m.lieu_id} onChange={(e) => changer({ lieu_id: e.target.value })}>
                      <option value="">Point relais…</option>
                      {relais.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
                    </select>
                  ) : null}
                  {modifs[u.id] ? (
                    <Bouton disabled={m.role === "responsable_relais" && !m.lieu_id} onClick={() => enregistrer(u)}>Enregistrer</Bouton>
                  ) : null}
                </span>
              );
            },
          },
        ]}
      />
    </>
  );
}

function FenetreLieu({ lieu, utilisateurs, onFermer, onFait }: { lieu: Partial<Lieu>; utilisateurs: Utilisateur[]; onFermer: () => void; onFait: (m: string) => void }) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const s = (x: unknown) => (x === null || x === undefined ? "" : String(x));
  const [v, setV] = useState({
    nom: s(lieu.nom), type: lieu.type ?? "point_relais", localite_id: s(lieu.localite_id), commune: s(lieu.commune), adresse: s(lieu.adresse),
    latitude: s(lieu.latitude), longitude: s(lieu.longitude), responsable_id: s(lieu.responsable_id), telephone: s(lieu.telephone),
    commission_type: lieu.commission_type ?? "fixe", commission_valeur: s(lieu.commission_valeur), statut: lieu.statut ?? "actif",
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const maj = (k: keyof typeof v, x: string) => setV((a) => ({ ...a, [k]: x }));
  const relais = v.type === "point_relais";
  const pret = v.nom && v.commune && v.adresse && v.latitude && v.longitude && v.responsable_id && v.telephone && (!relais || v.commission_valeur !== "");

  async function enregistrer() {
    if (!token || !pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await apiFetch(lieu.id ? `/admin/stock/parametres/lieux/${lieu.id}` : "/admin/stock/parametres/lieux", {
        method: lieu.id ? "PUT" : "POST",
        token,
        body: {
          ...v,
          localite_id: v.localite_id ? Number(v.localite_id) : null,
          latitude: Number(v.latitude),
          longitude: Number(v.longitude),
          responsable_id: Number(v.responsable_id),
          commission_type: relais ? v.commission_type : null,
          commission_valeur: relais ? Number(v.commission_valeur) : null,
        },
      });
      onFait(lieu.id ? "Lieu mis à jour." : "Lieu créé.");
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Modale titre={lieu.id ? `Modifier ${lieu.nom}` : "Nouveau lieu"} onFermer={onFermer} large>
      <div className="grid gap-4 md:grid-cols-2">
        <Champ label="Nom" requis><input className={classeChamp} value={v.nom} onChange={(e) => maj("nom", e.target.value)} /></Champ>
        <Champ label="Type" requis>
          <select className={classeChamp} value={v.type} onChange={(e) => maj("type", e.target.value)}>
            <option value="entrepot">Entrepôt</option>
            <option value="point_relais">Point relais</option>
          </select>
        </Champ>
        <Champ label="Commune" requis><input className={classeChamp} value={v.commune} onChange={(e) => maj("commune", e.target.value)} list="communes-stock" /></Champ>
        <datalist id="communes-stock">{options?.communes.map((c) => <option key={c.id} value={c.nom} />)}</datalist>
        <Champ label="Localité (pour le lieu le plus proche)">
          <select className={classeChamp} value={v.localite_id} onChange={(e) => maj("localite_id", e.target.value)}>
            <option value="">Aucune</option>
            {options?.communes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Adresse" requis className="md:col-span-2"><input className={classeChamp} value={v.adresse} onChange={(e) => maj("adresse", e.target.value)} /></Champ>
        <Champ label="Latitude" requis aide="Ex. 5.3600"><input type="number" step="any" className={classeChamp} value={v.latitude} onChange={(e) => maj("latitude", e.target.value)} /></Champ>
        <Champ label="Longitude" requis aide="Ex. -4.0083"><input type="number" step="any" className={classeChamp} value={v.longitude} onChange={(e) => maj("longitude", e.target.value)} /></Champ>
        <Champ label="Responsable" requis>
          <select className={classeChamp} value={v.responsable_id} onChange={(e) => maj("responsable_id", e.target.value)}>
            <option value="">Choisir…</option>
            {utilisateurs.map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Téléphone du lieu" requis><input type="tel" className={classeChamp} value={v.telephone} onChange={(e) => maj("telephone", e.target.value)} /></Champ>
        {relais ? (
          <>
            <Champ label="Type de commission" requis>
              <select className={classeChamp} value={v.commission_type} onChange={(e) => maj("commission_type", e.target.value)}>
                <option value="fixe">Montant fixe par colis</option>
                <option value="pourcentage">Pourcentage du prix de vente</option>
              </select>
            </Champ>
            <Champ label="Valeur de la commission" requis aide={v.commission_type === "pourcentage" ? "%" : "FCFA par colis"}>
              <input type="number" min={0} className={classeChamp} value={v.commission_valeur} onChange={(e) => maj("commission_valeur", e.target.value)} />
            </Champ>
          </>
        ) : null}
        <Champ label="Statut" requis>
          <select className={classeChamp} value={v.statut} onChange={(e) => maj("statut", e.target.value)}>
            <option value="actif">Actif</option>
            <option value="suspendu">Suspendu</option>
            <option value="ferme">Fermé</option>
          </select>
        </Champ>
      </div>
      <div className="mt-4"><Erreur message={erreur} /></div>
      <div className="mt-4 flex justify-end gap-2">
        <Bouton ton="neutre" onClick={onFermer}>Annuler</Bouton>
        <Bouton disabled={!pret || envoi} onClick={enregistrer}>{envoi ? "Patientez…" : "Enregistrer"}</Bouton>
      </div>
    </Modale>
  );
}
