"use client";

import type { Accueil } from "@/lib/compta-saisies";
import { F, signe } from "./cpt";

const m = (a: Accueil, cle: string) => a.resultat.find((l) => l.cle === cle)?.montant ?? 0;

/** Les étapes du calcul de « Ce qu'on a gagné » (fiche de la direction, page 4). */
export function etapes(a: Accueil) {
  const c = a.chiffres;
  return [
    {
      titre: "Nos ventes",
      couleur: "#1769e6",
      icone: "★",
      lignes: [
        ["Chiffre d'affaires", m(a, "ventes") - m(a, "remises")],
        ["Prix fournisseur", -(m(a, "part_fournisseurs") + m(a, "cout_achat"))],
        ["Bonus offerts", -m(a, "bonus_offerts")],
      ] as [string, number][],
      total: ["Bénéfice de départ", c.benefice_depart] as [string, number],
    },
    {
      titre: "Frais des commandes",
      couleur: "#6246ea",
      icone: "⇄",
      lignes: [
        ["Commissions", -(m(a, "commissions_commerciaux") + m(a, "commissions_points_relais") + m(a, "commissions_livreurs") + m(a, "parrainage"))],
        ["Livraison à notre charge", -c.livraison_notre_charge],
        ["Frais mobile money", -m(a, "frais_mobile_money")],
        ["Cartons utilisés", -m(a, "cartons")],
        ["Frais du stock (approche, courses échouées)", -m(a, "frais_stock")],
        ["Montants en plus", m(a, "montants_plus")],
      ].filter(([, v], i) => i < 4 || v !== 0) as [string, number][],
      total: ["Bénéfice final", c.benefice_final] as [string, number],
    },
    {
      titre: "Dépenses de l'entreprise",
      couleur: "#d06a00",
      icone: "▤",
      lignes: [
        ...(c.autres_revenus !== 0 ? [["Autres revenus (partenaires, Garantix, ventes externes)", c.autres_revenus] as [string, number]] : []),
        ["Charges fixes, part des jours passés", -m(a, "charges_fixes")],
        ["Charges variables", -m(a, "depenses_variables")],
        ["Investissements perdus", -m(a, "investissements_perdus")],
        ["Pertes sur annulation", -m(a, "pertes_annulation")],
      ] as [string, number][],
      total: ["Ce qu'on a gagné", c.benefice] as [string, number],
    },
  ];
}

export function SyntheseResultats({ a }: { a: Accueil }) {
  const c = a.chiffres;
  // Comme la maquette : charges fixes, charges variables et pertes (dépenses de l'entreprise).
  const chargesPertes = -c.depenses_entreprise;
  return (
    <div className="synth">
      <div className="gain">
        <div>
          <span className="mut" style={{ fontWeight: 600 }}>Ce qu&apos;on a gagné</span>
          <div className={`num${c.benefice < 0 ? " neg" : ""}`}>{signe(c.benefice)}</div>
          <p className="mut petit">Ce qui reste vraiment à l&apos;entreprise</p>
        </div>
        <div className="c">
          <span>Bénéfice de départ</span>
          <b>{signe(c.benefice_depart)}</b>
        </div>
        <div className="c">
          <span>Charges et pertes</span>
          <b>{signe(chargesPertes)}</b>
        </div>
        <div className="c">
          <span>Bénéfice final</span>
          <b style={{ color: "#1769e6" }}>{signe(c.benefice_final)}</b>
        </div>
      </div>
      <div className="etps">
        {etapes(a).map((e) => (
          <section key={e.titre} className="etp" style={{ "--c": e.couleur } as React.CSSProperties}>
            <header>
              <i>{e.icone}</i>
              {e.titre}
            </header>
            {e.lignes.map(([l, v]) => (
              <div key={l} className="lg">
                <span>{l}</span>
                <b>{v < 0 ? `− ${F(-v)}` : F(v)}</b>
              </div>
            ))}
            <footer>
              <span>{e.total[0]}</span>
              <b>{signe(e.total[1])}</b>
            </footer>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Bilan Excel : fichier CSV (séparateur « ; ») lisible par Excel. */
export function exporterBilan(a: Accueil, periode: string) {
  const lignes: (string | number)[][] = [["Bilan Ordi'Space", periode], [], ["Rubrique", "Montant (FCFA)"]];
  for (const e of etapes(a)) {
    lignes.push([e.titre.toUpperCase(), ""]);
    e.lignes.forEach(([l, v]) => lignes.push([l, v]));
    lignes.push([e.total[0], e.total[1]], []);
  }
  lignes.push(["DÉTAIL DU COMPTE DE RÉSULTAT", ""]);
  a.resultat.filter((l) => l.montant !== 0).forEach((l) => lignes.push([l.libelle, l.nature === "charge" ? -l.montant : l.montant]));
  lignes.push([], ["Tout ce qu'on a", a.tout_ce_quon_a], ["Argent disponible", a.argent_disponible.montant], ["Montant sécurisé", a.montant_securise], ["Argent dans les produits", a.argent_produits.total], ["Argent qu'on doit payer", a.a_payer.total]);
  const csv = "\ufeff" + lignes.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = `bilan-ordispace-${new Date().toISOString().slice(0, 10)}.csv`;
  lien.click();
  URL.revokeObjectURL(url);
}
