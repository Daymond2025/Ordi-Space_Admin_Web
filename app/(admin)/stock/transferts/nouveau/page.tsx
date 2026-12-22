"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { MOTIFS_TRANSFERT, rafraichirDroitsStock, useOptionsStock, type DroitsStock, type UniteCourte } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { ChampScan } from "@/components/stock/Scanner";
import { Badge, Bouton, Carte, Champ, classeChamp, EnTete, Erreur, messageErreur } from "@/components/stock/ui";

const norm = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");
const correspond = (u: UniteCourte, c: string) => [u.numero_serie_fabricant, u.numero_revendeur].some((n) => n && n.toUpperCase() === c);

export default function NouveauTransfert() {
  return <GardeStock page="transferts">{(d) => <Formulaire droits={d} />}</GardeStock>;
}

function Formulaire({ droits }: { droits: DroitsStock }) {
  const { token } = useAuth();
  const router = useRouter();
  const options = useOptionsStock(token);
  const lieux = options?.lieux.filter((l) => l.statut === "actif") ?? [];
  const entrepot = lieux.find((l) => l.type === "entrepot");
  const [departChoisi, setDepart] = useState<string>("");
  const depart = departChoisi || (droits.lieu_id ? String(droits.lieu_id) : entrepot ? String(entrepot.id) : "");
  const [arrivee, setArrivee] = useState("");
  const [motif, setMotif] = useState("reapprovisionnement");
  const [transporteur, setTransporteur] = useState("");
  const [cout, setCout] = useState("");
  const [stock, setStock] = useState<{ lieu: string; unites: UniteCourte[] } | null>(null);
  const [scannes, setScannes] = useState<number[]>([]);
  const [quantites, setQuantites] = useState<Record<number, string>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!token || !depart) return;
    apiFetch<UniteCourte[]>(`/admin/stock/unites/disponibles?lieu_id=${depart}`, { token })
      .then((unites) => setStock({ lieu: depart, unites }))
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, depart]);

  const unites = useMemo(() => (stock?.lieu === depart ? stock.unites : []), [stock, depart]);
  const accessoires = useMemo(() => {
    const m = new Map<number, { id: number; nom: string; dispo: number }>();
    unites.filter((u) => u.produit && !u.produit.suivi_serie).forEach((u) => {
      const p = u.produit!;
      m.set(p.id, { id: p.id, nom: p.nom, dispo: (m.get(p.id)?.dispo ?? 0) + 1 });
    });
    return [...m.values()];
  }, [unites]);
  const choisies = unites.filter((u) => scannes.includes(u.id));
  const totalAccessoires = Object.values(quantites).reduce((t, q) => t + (Number(q) || 0), 0);

  function scanner(code: string) {
    const c = norm(code);
    const u = unites.find((x) => x.produit?.suivi_serie && correspond(x, c));
    if (!u) {
      setErreur(`Le numéro ${c} ne correspond à aucune unité disponible dans le lieu de départ.`);
      return;
    }
    setErreur(null);
    setScannes((s) => (s.includes(u.id) ? s : [...s, u.id]));
  }

  const pret = depart && arrivee && arrivee !== depart && motif && transporteur.trim() && (choisies.length > 0 || totalAccessoires > 0);

  async function valider() {
    if (!token || !pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await apiFetch<{ id: number; numero: string }>("/admin/stock/transferts", {
        method: "POST",
        token,
        body: {
          lieu_depart_id: Number(depart),
          lieu_arrivee_id: Number(arrivee),
          motif,
          transporte_par: transporteur,
          cout_transport: cout ? Number(cout) : null,
          unites: choisies.map((u) => u.id),
          codes: choisies.map((u) => u.numero_serie_fabricant ?? u.numero_revendeur ?? ""),
          quantites: Object.fromEntries(Object.entries(quantites).filter(([, q]) => Number(q) > 0).map(([k, q]) => [k, Number(q)])),
        },
      });
      rafraichirDroitsStock(token);
      router.push(`/stock/transferts/${r.id}?ok=1`);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <>
      <EnTete titre="Nouveau transfert" description="Scannez chaque unité qui part. Le stock du lieu d’arrivée augmente seulement à la réception." retour={<Link href="/stock/transferts">← Transferts</Link>} />
      <Carte titre="1. Trajet">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <Champ label="Depuis" requis>
            <select className={classeChamp} value={depart} disabled={droits.role === "responsable_relais"} onChange={(e) => (setDepart(e.target.value), setScannes([]), setQuantites({}))}>
              <option value="">Choisir…</option>
              {lieux.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
            </select>
          </Champ>
          <Champ label="Vers" requis>
            <select className={classeChamp} value={arrivee} onChange={(e) => setArrivee(e.target.value)}>
              <option value="">Choisir…</option>
              {lieux.filter((l) => String(l.id) !== depart).map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
            </select>
          </Champ>
          <Champ label="Motif" requis>
            <select className={classeChamp} value={motif} onChange={(e) => setMotif(e.target.value)}>
              {Object.entries(MOTIFS_TRANSFERT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Champ>
          <Champ label="Transporté par" requis>
            <input className={classeChamp} value={transporteur} onChange={(e) => setTransporteur(e.target.value)} placeholder="Nom du livreur ou de l’agent" />
          </Champ>
          {droits.voit_prix_achat ? (
            <Champ label="Coût du transport" aide="Réparti sur les unités (coûts antérieurs).">
              <input type="number" min={0} className={classeChamp} value={cout} onChange={(e) => setCout(e.target.value)} />
            </Champ>
          ) : null}
        </div>
      </Carte>

      <Carte titre={`2. Unités suivies par numéro de série (${choisies.length} scannée${choisies.length > 1 ? "s" : ""})`}>
        <ChampScan onCode={scanner} continu grand libelle="Scanner les unités" />
        {choisies.length > 0 ? (
          <ul className="mt-4 divide-y divide-brand-line rounded-xl border border-brand-line">
            {choisies.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <Badge ton="vert">✓</Badge>
                <span className="flex-1"><span className="font-semibold">{u.produit?.nom}</span> <span className="font-mono text-xs text-brand-muted">{u.identifiant}</span></span>
                <button type="button" className="text-xs font-semibold text-red-600" onClick={() => setScannes((s) => s.filter((x) => x !== u.id))}>Retirer</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-brand-muted">{unites.filter((u) => u.produit?.suivi_serie).length} unité(s) suivie(s) disponible(s) dans ce lieu.</p>
        )}
      </Carte>

      {accessoires.length > 0 ? (
        <Carte titre="3. Accessoires (en quantité)">
          <div className="grid gap-3 md:grid-cols-2">
            {accessoires.map((a) => (
              <Champ key={a.id} label={a.nom} aide={`${a.dispo} disponible(s)`}>
                <input type="number" min={0} max={a.dispo} className={classeChamp} value={quantites[a.id] ?? ""} onChange={(e) => setQuantites((q) => ({ ...q, [a.id]: e.target.value }))} />
              </Champ>
            ))}
          </div>
        </Carte>
      ) : null}

      <Erreur message={erreur} />
      <div className="flex justify-end">
        <Bouton onClick={valider} disabled={!pret || envoi} className="px-6 py-3 text-base">
          {envoi ? "Patientez…" : `Faire partir le transfert (${choisies.length + totalAccessoires} article${choisies.length + totalAccessoires > 1 ? "s" : ""})`}
        </Bouton>
      </div>
    </>
  );
}
