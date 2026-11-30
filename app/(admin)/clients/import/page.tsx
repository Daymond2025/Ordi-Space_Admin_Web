"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { decoderFichierTexte, lireCsv, normaliserIntitule } from "@/lib/csv";
import { CheckIcon, ClientsIcon, DownloadIcon, TriangleAlerteIcon, XIcon } from "@/components/icons";
import { Listbox } from "@/components/Listbox";
import { PageHero } from "@/components/PageHero";

/** Champs Ordi'Space qu'une colonne du fichier peut alimenter. */
type Champ = "nom_complet" | "nom" | "prenom" | "telephone" | "email" | "commune" | "adresse";

const CHAMPS: { id: Champ; label: string; aide: string; synonymes: string[] }[] = [
  {
    id: "nom_complet",
    label: "Nom complet",
    aide: "Si le fichier a une seule colonne pour le nom et le prénom.",
    synonymes: ["nom complet", "nom et prenom", "nom et prenoms", "nom prenom", "nom prenoms", "nom du client", "client", "full name", "name", "noms"],
  },
  { id: "nom", label: "Nom", aide: "Nom de famille.", synonymes: ["nom", "nom de famille", "last name", "surname", "lastname"] },
  { id: "prenom", label: "Prénom", aide: "", synonymes: ["prenom", "prenoms", "first name", "firstname"] },
  {
    id: "telephone",
    label: "Téléphone",
    aide: "Obligatoire : c'est l'identifiant du client (connexion par code WhatsApp).",
    synonymes: ["telephone", "tel", "phone", "numero", "numero de telephone", "contact", "mobile", "portable", "whatsapp", "cellulaire", "cel", "num"],
  },
  { id: "email", label: "E-mail", aide: "", synonymes: ["email", "e mail", "mail", "courriel", "adresse mail", "adresse email"] },
  {
    id: "commune",
    label: "Commune / ville",
    aide: "Rapprochée des localités de livraison Ordi'Space.",
    synonymes: ["commune", "ville", "localite", "city", "zone", "localisation"],
  },
  { id: "adresse", label: "Adresse / quartier", aide: "Précision du lieu (quartier, repère…).", synonymes: ["adresse", "quartier", "lieu", "address", "precision", "repere", "adresse de livraison"] },
];

const AUCUNE = "";
const TAILLE_LOT = 200;

type Rapport = {
  crees: number;
  existants: number;
  erreurs: { ligne: number; motif: string }[];
  avertissements: { ligne: number; motif: string }[];
};

/** Colonne la plus probable pour chaque champ : intitulé d'abord, sinon contenu (numéros, @). */
function devinerAssociations(entetes: string[], donnees: string[][]): Record<Champ, string> {
  const resultat = Object.fromEntries(CHAMPS.map((c) => [c.id, AUCUNE])) as Record<Champ, string>;
  const prises = new Set<number>();
  const normalises = entetes.map(normaliserIntitule);

  const prendre = (champ: Champ, index: number) => {
    resultat[champ] = String(index);
    prises.add(index);
  };

  // 1) Intitulé identique à un synonyme, puis intitulé qui en contient un.
  for (const passe of ["exact", "contient"] as const) {
    for (const champ of CHAMPS) {
      if (resultat[champ.id] !== AUCUNE) continue;
      const index = normalises.findIndex(
        (intitule, i) =>
          !prises.has(i) &&
          champ.synonymes.some((s) => (passe === "exact" ? intitule === s : intitule.split(" ").includes(s) || intitule.startsWith(`${s} `)))
      );
      if (index >= 0) prendre(champ.id, index);
    }
  }

  // 2) Contenu : la colonne dont les valeurs ressemblent à des numéros / e-mails.
  const echantillon = donnees.slice(0, 30);
  const part = (index: number, test: (v: string) => boolean) => {
    const valeurs = echantillon.map((l) => l[index] ?? "").filter(Boolean);
    return valeurs.length ? valeurs.filter(test).length / valeurs.length : 0;
  };
  const estNumero = (v: string) => {
    const chiffres = v.replace(/\D/g, "").length;
    return chiffres >= 8 && chiffres <= 15 && !/[a-z]/i.test(v.replace(/\s*\/.*/, ""));
  };
  for (const [champ, test] of [
    ["telephone", estNumero],
    ["email", (v: string) => v.includes("@")],
  ] as const) {
    if (resultat[champ] !== AUCUNE) continue;
    const index = entetes.findIndex((_, i) => !prises.has(i) && part(i, test) >= 0.6);
    if (index >= 0) prendre(champ, index);
  }

  // Nom complet ET nom/prénom séparés : on garde le détail.
  if (resultat.nom !== AUCUNE && resultat.nom_complet !== AUCUNE) resultat.nom_complet = AUCUNE;

  return resultat;
}

function telechargerCsv(nom: string, lignes: string[][]) {
  const csv = lignes.map((l) => l.map((v) => `"${v.replace(/"/g, '""')}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  lien.click();
  URL.revokeObjectURL(url);
}

/**
 * Import d'une liste de clients depuis un fichier CSV (Centre clients).
 * Les colonnes du fichier ne portent pas forcément nos intitulés : elles
 * sont associées aux champs Ordi'Space (devinées automatiquement, modifiables),
 * avec un aperçu avant l'import. Les lignes partent par lots vers
 * POST /admin/clients/import, qui renvoie un rapport ligne par ligne.
 */
export default function ImportClientsPage() {
  const { token } = useAuth();
  const inputFichier = useRef<HTMLInputElement>(null);
  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [tableau, setTableau] = useState<string[][] | null>(null);
  const [avecEntetes, setAvecEntetes] = useState(true);
  const [associations, setAssociations] = useState<Record<Champ, string> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [progression, setProgression] = useState<{ faits: number; total: number } | null>(null);
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [glisse, setGlisse] = useState(false);

  const entetes = useMemo(() => {
    if (!tableau) return [];
    const largeur = Math.max(...tableau.map((l) => l.length));
    return Array.from({ length: largeur }, (_, i) => (avecEntetes ? tableau[0]?.[i] : "") || `Colonne ${i + 1}`);
  }, [tableau, avecEntetes]);

  const donnees = useMemo(() => (tableau ? (avecEntetes ? tableau.slice(1) : tableau) : []), [tableau, avecEntetes]);

  async function choisirFichier(fichier: File | undefined) {
    if (!fichier) return;
    setErreur(null);
    setRapport(null);
    if (!/\.(csv|txt)$/i.test(fichier.name)) {
      setErreur("Choisis un fichier .csv. Depuis Excel : Fichier → Enregistrer sous → « CSV (séparateur : point-virgule) ».");
      return;
    }
    const { lignes } = lireCsv(decoderFichierTexte(await fichier.arrayBuffer()));
    if (lignes.length === 0) {
      setErreur("Ce fichier est vide.");
      return;
    }
    setNomFichier(fichier.name);
    setTableau(lignes);
    setAvecEntetes(true);
    setAssociations(devinerAssociations(lignes[0], lignes.slice(1)));
  }

  function changerEntetes(valeur: boolean) {
    if (!tableau) return;
    setAvecEntetes(valeur);
    const largeur = Math.max(...tableau.map((l) => l.length));
    const intitules = valeur ? tableau[0] : Array.from({ length: largeur }, () => "");
    setAssociations(devinerAssociations(intitules, valeur ? tableau.slice(1) : tableau));
  }

  function recommencer() {
    setNomFichier(null);
    setTableau(null);
    setAssociations(null);
    setRapport(null);
    setErreur(null);
    if (inputFichier.current) inputFichier.current.value = "";
  }

  const valeur = (ligne: string[], champ: Champ) => {
    const index = associations?.[champ];
    return index === undefined || index === AUCUNE ? "" : (ligne[Number(index)] ?? "").trim();
  };

  const nomAssocie = associations && [associations.nom, associations.prenom, associations.nom_complet].some((v) => v !== AUCUNE);
  const telephoneAssocie = associations && associations.telephone !== AUCUNE;
  const pret = Boolean(tableau && nomAssocie && telephoneAssocie && donnees.length > 0);

  async function importer() {
    if (!token || !pret || progression) return;
    setErreur(null);
    const premiereLigne = avecEntetes ? 2 : 1;
    const lignes = donnees.map((ligne, i) => ({
      numero_ligne: i + premiereLigne,
      ...Object.fromEntries(CHAMPS.map((c) => [c.id, valeur(ligne, c.id) || null])),
    }));

    const cumul: Rapport = { crees: 0, existants: 0, erreurs: [], avertissements: [] };
    setProgression({ faits: 0, total: lignes.length });
    try {
      for (let debut = 0; debut < lignes.length; debut += TAILLE_LOT) {
        const lot = lignes.slice(debut, debut + TAILLE_LOT);
        const r = await apiFetch<Rapport>("/admin/clients/import", { method: "POST", token, body: { lignes: lot } });
        cumul.crees += r.crees;
        cumul.existants += r.existants;
        cumul.erreurs.push(...r.erreurs);
        cumul.avertissements.push(...r.avertissements);
        setProgression({ faits: Math.min(debut + lot.length, lignes.length), total: lignes.length });
      }
      setRapport(cumul);
    } catch (e) {
      // Les lots déjà envoyés sont enregistrés : relancer ne les recrée pas (doublons ignorés).
      setRapport(cumul.crees || cumul.existants ? cumul : null);
      setErreur(
        `${e instanceof ApiRequestError ? e.message : "Import interrompu (connexion)."} Les clients déjà importés restent enregistrés ; relance l'import pour terminer, les doublons seront ignorés.`
      );
    } finally {
      setProgression(null);
    }
  }

  const options = [{ value: AUCUNE, label: "— Ne pas importer —" }, ...entetes.map((e, i) => ({ value: String(i), label: e }))];
  const apercu = donnees.slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        titre="Importer des clients"
        description="Ajoute une liste de clients depuis un fichier CSV (Excel, Google Sheets, autre logiciel). Les colonnes n'ont pas besoin de porter nos intitulés."
        icone={ClientsIcon}
        action={
          <Link href="/clients/liste" className="flex h-10 items-center rounded-full border border-brand-line bg-white px-4 text-sm font-semibold text-brand-ink">
            Liste des clients
          </Link>
        }
      />

      {erreur ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{erreur}</p> : null}

      {rapport ? (
        <RapportImport rapport={rapport} onRecommencer={recommencer} />
      ) : !tableau ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setGlisse(true);
          }}
          onDragLeave={() => setGlisse(false)}
          onDrop={(e) => {
            e.preventDefault();
            setGlisse(false);
            void choisirFichier(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed bg-white px-6 py-14 text-center transition-colors ${
            glisse ? "border-[color:var(--brand-blue-end)] bg-blue-50" : "border-brand-line"
          }`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[color:var(--brand-blue-end)]">
            <DownloadIcon className="h-7 w-7 rotate-180" />
          </span>
          <span className="text-base font-bold text-brand-ink">Dépose ton fichier CSV ici ou clique pour le choisir</span>
          <span className="max-w-lg text-sm text-brand-muted">
            Une ligne par client. Seuls le nom et le téléphone sont obligatoires. Depuis Excel : Fichier → Enregistrer sous → « CSV (séparateur :
            point-virgule) ».
          </span>
          <input ref={inputFichier} type="file" accept=".csv,.txt,text/csv" className="hidden" onChange={(e) => void choisirFichier(e.target.files?.[0])} />
        </label>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-line bg-white px-5 py-4">
            <div>
              <p className="text-sm font-bold text-brand-ink">{nomFichier}</p>
              <p className="text-xs text-brand-muted">
                {donnees.length} client{donnees.length > 1 ? "s" : ""} à importer · {entetes.length} colonne{entetes.length > 1 ? "s" : ""}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-brand-ink">
                <input type="checkbox" checked={avecEntetes} onChange={(e) => changerEntetes(e.target.checked)} className="h-4 w-4" />
                La 1re ligne contient les intitulés
              </label>
              <button type="button" onClick={recommencer} className="text-sm font-semibold text-brand-muted hover:text-brand-ink">
                Changer de fichier
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-brand-line bg-white p-5">
            <h2 className="text-base font-bold text-brand-ink">Associer les colonnes</h2>
            <p className="mt-1 text-sm text-brand-muted">
              Pour chaque information Ordi&apos;Space, choisis la colonne correspondante du fichier. Nos suggestions sont déjà remplies : vérifie-les.
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {CHAMPS.map((champ) => (
                <div key={champ.id} className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-brand-ink">
                    {champ.label}
                    {champ.id === "telephone" ? <span className="text-rose-500"> *</span> : null}
                  </span>
                  <Listbox
                    value={associations?.[champ.id] ?? AUCUNE}
                    onChange={(v) => setAssociations((a) => (a ? { ...a, [champ.id]: v } : a))}
                    options={options}
                  />
                  {champ.aide ? <span className="text-[11px] text-brand-muted">{champ.aide}</span> : null}
                </div>
              ))}
            </div>
            {!nomAssocie ? (
              <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                Associe au moins une colonne de nom (Nom complet, Nom ou Prénom).
              </p>
            ) : null}
            {!telephoneAssocie ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">Associe la colonne du téléphone.</p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-brand-line bg-white p-5">
            <h2 className="text-base font-bold text-brand-ink">Aperçu</h2>
            <p className="mt-1 text-sm text-brand-muted">
              Les {apercu.length} premiers clients tels qu&apos;ils seront enregistrés.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-brand-line text-xs uppercase tracking-wide text-brand-muted">
                    {CHAMPS.filter((c) => associations?.[c.id] !== AUCUNE).map((c) => (
                      <th key={c.id} className="px-3 py-2 font-semibold">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {apercu.map((ligne, i) => (
                    <tr key={i} className="border-b border-brand-line last:border-b-0">
                      {CHAMPS.filter((c) => associations?.[c.id] !== AUCUNE).map((c) => (
                        <td key={c.id} className="max-w-[220px] truncate px-3 py-2 text-brand-ink">
                          {valeur(ligne, c.id) || <span className="text-brand-muted">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-line bg-white px-5 py-4">
            <p className="max-w-2xl text-xs text-brand-muted">
              Un client déjà enregistré avec le même numéro n&apos;est ni recréé ni modifié. Les clients importés ne reçoivent aucun message : ils
              activent leur espace eux-mêmes avec leur numéro et un code WhatsApp.
            </p>
            <button
              type="button"
              onClick={importer}
              disabled={!pret || progression !== null}
              className="bg-gradient-brand-blue h-11 min-w-[220px] rounded-full px-6 text-sm font-semibold text-white disabled:opacity-50"
            >
              {progression
                ? `Import… ${progression.faits} / ${progression.total}`
                : `Importer ${donnees.length} client${donnees.length > 1 ? "s" : ""}`}
            </button>
          </div>
          {progression ? (
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="bg-gradient-brand-blue h-full transition-all"
                style={{ width: `${Math.round((progression.faits / Math.max(progression.total, 1)) * 100)}%` }}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function RapportImport({ rapport, onRecommencer }: { rapport: Rapport; onRecommencer: () => void }) {
  const problemes = [
    ...rapport.erreurs.map((e) => ({ ...e, type: "Non importé" })),
    ...rapport.avertissements.map((a) => ({ ...a, type: "Importé avec remarque" })),
  ].sort((a, b) => a.ligne - b.ligne);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <CarteResultat valeur={rapport.crees} label="Clients ajoutés" Icone={CheckIcon} classe="bg-emerald-50 text-emerald-600" />
        <CarteResultat valeur={rapport.existants} label="Déjà présents (ignorés)" Icone={ClientsIcon} classe="bg-blue-50 text-[color:var(--brand-blue-end)]" />
        <CarteResultat valeur={rapport.erreurs.length} label="Lignes non importées" Icone={XIcon} classe="bg-rose-50 text-rose-600" />
      </div>

      {problemes.length > 0 ? (
        <div className="rounded-2xl border border-brand-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-brand-ink">
              <TriangleAlerteIcon className="h-4 w-4 text-amber-500" /> Détail ligne par ligne
            </h2>
            <button
              type="button"
              onClick={() => telechargerCsv("rapport-import-clients.csv", [["Ligne", "Résultat", "Motif"], ...problemes.map((p) => [String(p.ligne), p.type, p.motif])])}
              className="flex h-9 items-center gap-1.5 rounded-full border border-brand-line px-4 text-sm font-semibold text-brand-ink"
            >
              <DownloadIcon className="h-4 w-4" /> Télécharger le rapport
            </button>
          </div>
          <p className="mt-1 text-xs text-brand-muted">Le numéro de ligne est celui du fichier (la ligne des intitulés compte pour 1).</p>
          <div className="mt-3 max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <tbody>
                {problemes.map((p, i) => (
                  <tr key={i} className="border-b border-brand-line last:border-b-0">
                    <td className="w-20 px-3 py-2 font-semibold text-brand-ink">Ligne {p.ligne}</td>
                    <td className="w-48 px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          p.type === "Non importé" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {p.type}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-brand-muted">{p.motif}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="flex gap-3">
        <Link href="/clients/liste" className="bg-gradient-brand-blue flex h-11 items-center rounded-full px-6 text-sm font-semibold text-white">
          Voir la liste des clients
        </Link>
        <button type="button" onClick={onRecommencer} className="h-11 rounded-full border border-brand-line bg-white px-6 text-sm font-semibold text-brand-ink">
          Importer un autre fichier
        </button>
      </div>
    </div>
  );
}

function CarteResultat({
  valeur,
  label,
  Icone,
  classe,
}: {
  valeur: number;
  label: string;
  Icone: (p: { className?: string }) => React.ReactNode;
  classe: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-brand-line bg-white p-5">
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${classe}`}>
        <Icone className="h-6 w-6" />
      </span>
      <div>
        <p className="text-2xl font-extrabold text-brand-ink">{valeur}</p>
        <p className="text-sm text-brand-muted">{label}</p>
      </div>
    </div>
  );
}
