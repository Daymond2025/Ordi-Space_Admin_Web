"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, dateJ, exporterCsv, fcfa } from "@/lib/stock";
import { usePeriodeCompta, type Pagine, type Vente } from "@/lib/compta";
import { Badge, CarteChiffre, ChargerPlus, EnTete, Erreur, messageErreur, PiedExport, Tableau, usePaginationStock } from "@/components/stock/ui";
import { BarrePeriode, MontantSigne, Note } from "@/components/comptabilite/ui";

type Reponse = {
  totaux: { commandes: number; ventes: number; remise: number; frais_livraison: number; part_fournisseurs: number; cout_achat: number; commission_commercial: number; commission_livreur: number; parrainage: number; cout_livraison?: number; commission_point_relais?: number; frais_stock?: number; benefice: number; reste_a_encaisser: number };
  liste: Pagine<Vente>;
};

const FILTRES = [
  { id: "", label: "Toutes les ventes" },
  { id: "non_encaissees", label: "Pas encore payées" },
  { id: "perte", label: "Ventes à perte" },
  { id: "sans_cout", label: "Sans coût d’achat" },
];
const TRIS = [
  { id: "date", label: "Plus récentes" },
  { id: "benefice", label: "Plus rentables" },
  { id: "benefice_asc", label: "Moins rentables" },
  { id: "ventes", label: "Plus gros montants" },
];

/** Bénéfice de chaque vente livrée : ce que paie le client, ce qui est reversé, ce qui reste à Ordi'Space. */
export default function VentesComptaPage() {
  const { token } = useAuth();
  const [filtres, setFiltres] = usePeriodeCompta();
  const [texte, setTexte] = useState("");
  const [q, setQ] = useState("");
  const [filtre, setFiltre] = useState("");
  const [tri, setTri] = useState("date");
  const [erreurExport, setErreurExport] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(texte), 350);
    return () => clearTimeout(t);
  }, [texte]);

  const params = { date_debut: filtres.date_debut, date_fin: filtres.date_fin, q, filtre, tri };
  const chemin = `/admin/comptabilite/ventes${chaineRequete(params)}`;
  const { lignes, meta, total, erreur, suivante, finie } = usePaginationStock<Vente, Reponse>(chemin, (d) => d.liste);
  const t = meta?.totaux;

  async function exporter() {
    if (!token) return;
    try {
      const d = await apiFetch<Reponse>(`/admin/comptabilite/ventes${chaineRequete({ ...params, tout: 1 })}`, { token });
      exporterCsv(
        "benefice-par-vente",
        ["Livrée le", "Commande", "Client", "Commercial", "Produits", "Ventes", "Remise", "Frais de livraison", "Part fournisseurs", "Part estimée", "Coût d'achat", "Commission commercial", "Commission point relais", "Commission Boutique", "Parrainage", "Livraison reversée au livreur", "Frais du stock", "Bénéfice", "Payé par le client", "Reste à encaisser"],
        d.liste.data.map((v) => [
          dateJ(v.date), v.commande_id, v.client, v.commercial, v.produits.join(" + "), v.ventes, v.remise, v.frais_livraison, v.part_fournisseurs,
          v.part_estimee ? "oui" : "", v.cout_achat, v.commission_commercial, v.commission_point_relais ?? 0, v.commission_livreur, v.parrainage, v.cout_livraison ?? 0, v.frais_stock ?? 0, v.benefice, v.encaisse, v.reste_a_encaisser,
        ]),
      );
    } catch (e) {
      setErreurExport(messageErreur(e));
    }
  }

  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink";
  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Bénéfice par vente" description="Pour chaque commande livrée : ce que paie le client, ce qui revient au fournisseur et aux commissions, et ce qui reste à Ordi’Space." />
      <BarrePeriode filtres={filtres} onChange={setFiltres}>
        <select className={sel} value={filtre} onChange={(e) => setFiltre(e.target.value)} aria-label="Filtre">
          {FILTRES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <select className={sel} value={tri} onChange={(e) => setTri(e.target.value)} aria-label="Tri">
          {TRIS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Commande, client, commercial, produit…" className={`${sel} min-w-[200px] flex-1`} aria-label="Recherche" />
      </BarrePeriode>

      {t ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <CarteChiffre titre="Ventes livrées" valeur={t.commandes} sous={`${fcfa(t.ventes + t.frais_livraison - t.remise)} facturés aux clients`} />
          <CarteChiffre titre="Reversé aux fournisseurs" ton="orange" valeur={fcfa(t.part_fournisseurs + t.cout_achat)} sous={t.cout_achat ? `dont ${fcfa(t.cout_achat)} de coût d’achat du stock` : undefined} />
          <CarteChiffre
            titre="Commissions et parrainage"
            ton="orange"
            valeur={fcfa(t.commission_commercial + (t.commission_point_relais ?? 0) + t.commission_livreur + t.parrainage)}
            sous={`dont ${fcfa(t.commission_commercial)} aux commerciaux${t.commission_point_relais ? `, ${fcfa(t.commission_point_relais)} aux points relais` : ""}`}
          />
          <CarteChiffre
            titre="Livraison et frais du stock"
            ton="orange"
            valeur={fcfa((t.cout_livraison ?? 0) + (t.frais_stock ?? 0))}
            sous={`Reversé aux livreurs ${fcfa(t.cout_livraison ?? 0)} · frais d’approche et échecs ${fcfa(t.frais_stock ?? 0)}`}
          />
          <CarteChiffre titre="Bénéfice sur ces ventes" ton={t.benefice < 0 ? "rouge" : "vert"} valeur={<MontantSigne v={t.benefice} />} sous={t.reste_a_encaisser > 0 ? `${fcfa(t.reste_a_encaisser)} pas encore payés par les clients` : "Tout est payé"} />
        </div>
      ) : null}

      <Erreur message={erreur ?? erreurExport} />
      <Tableau
        lignes={lignes}
        cle={(v) => v.commande_id}
        vide="Aucune vente livrée sur cette période."
        colonnes={[
          { titre: "Livrée le", classe: "whitespace-nowrap", rendu: (v) => dateJ(v.date) },
          {
            titre: "Commande",
            rendu: (v) => (
              <span>
                <Link href={`/clients/commandes/${v.commande_id}`} className="font-semibold text-[color:var(--brand-blue-end)] hover:underline">#{v.commande_id}</Link>
                <span className="block max-w-[220px] truncate text-xs text-brand-muted" title={v.produits.join(" + ")}>{v.produits.join(" + ")}</span>
              </span>
            ),
          },
          { titre: "Client", rendu: (v) => <span>{v.client ?? "—"}{v.commercial ? <span className="block text-xs text-brand-muted">par {v.commercial}</span> : null}</span> },
          { titre: "Payé par le client", classe: "text-right whitespace-nowrap", rendu: (v) => fcfa(v.montant_client) },
          {
            titre: "Fournisseur",
            classe: "text-right",
            rendu: (v) => (
              <span>
                <MontantSigne v={v.part_fournisseurs + v.cout_achat} signe={v.part_fournisseurs + v.cout_achat ? "−" : undefined} />
                {v.part_estimee ? <span className="block"><Badge ton="orange">estimée</Badge></span> : null}
                {v.cout_inconnu ? <span className="block"><Badge ton="orange">coût inconnu</Badge></span> : null}
              </span>
            ),
          },
          {
            titre: "Commissions",
            classe: "text-right",
            rendu: (v) => {
              const x = v.commission_commercial + (v.commission_point_relais ?? 0) + v.commission_livreur + v.parrainage;
              return (
                <span>
                  <MontantSigne v={x} signe={x ? "−" : undefined} />
                  {v.commission_commercial ? <span className="block text-[11px] text-brand-muted">commercial {fcfa(v.commission_commercial)}</span> : null}
                  {v.commission_point_relais ? <span className="block text-[11px] text-brand-muted">point relais {fcfa(v.commission_point_relais)}</span> : null}
                </span>
              );
            },
          },
          {
            titre: "Livraison et stock",
            classe: "text-right",
            rendu: (v) => { const x = (v.cout_livraison ?? 0) + (v.frais_stock ?? 0); return <MontantSigne v={x} signe={x ? "−" : undefined} />; },
          },
          { titre: "Bénéfice", classe: "text-right", rendu: (v) => <MontantSigne v={v.benefice} className={`font-bold ${v.benefice < 0 ? "text-red-600" : "text-emerald-700"}`} /> },
          {
            titre: "Encaissement",
            rendu: (v) => (v.reste_a_encaisser > 0 ? <Badge ton={v.encaisse > 0 ? "orange" : "rouge"}>{v.encaisse > 0 ? `reste ${fcfa(v.reste_a_encaisser)}` : "non payée"}</Badge> : <Badge ton="vert">payée</Badge>),
          },
        ]}
      />
      <ChargerPlus onVisible={suivante} finie={finie} />
      <Note>Ici, chaque vente porte la commission de sa commande. Le compte de résultat, lui, compte les commissions au moment où elles sont créditées et y ajoute les autres revenus (partenaires, Garantix…) et la rémunération des recruteurs.</Note>
      <PiedExport onCsv={exporter} total={total} />
    </div>
  );
}
