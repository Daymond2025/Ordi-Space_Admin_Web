/**
 * Lecture d'un fichier CSV choisi par l'Admin, sans dépendance externe.
 *
 * Gère les fichiers tels qu'ils sortent d'Excel, de Google Sheets ou d'un
 * CRM : séparateur « ; » (Excel en français), « , », tabulation ou « | » ;
 * champs entre guillemets (avec retours à la ligne ou guillemets doublés) ;
 * encodage UTF-8 (avec ou sans BOM) ou Windows-1252 (accents d'un export
 * Excel « CSV (séparateur : point-virgule) »).
 */

export type TableauCsv = { lignes: string[][]; separateur: string };

/** UTF-8 d'abord ; si des caractères sont illisibles, Windows-1252. */
export function decoderFichierTexte(octets: ArrayBuffer): string {
  const utf8 = new TextDecoder("utf-8").decode(octets);
  const texte = utf8.includes("�") ? new TextDecoder("windows-1252").decode(octets) : utf8;
  return texte.replace(/^﻿/, "");
}

/** Le séparateur le plus fréquent (hors guillemets) sur les premières lignes. */
function detecterSeparateur(texte: string): string {
  const candidats = [";", ",", "\t", "|"];
  const echantillon = texte.split(/\r?\n/).slice(0, 10).join("\n");
  let meilleur = ",";
  let max = -1;

  for (const candidat of candidats) {
    let compte = 0;
    let entreGuillemets = false;
    for (const caractere of echantillon) {
      if (caractere === '"') entreGuillemets = !entreGuillemets;
      else if (caractere === candidat && !entreGuillemets) compte++;
    }
    if (compte > max) {
      max = compte;
      meilleur = candidat;
    }
  }
  return meilleur;
}

export function lireCsv(texte: string): TableauCsv {
  const separateur = detecterSeparateur(texte);
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = "";
  let entreGuillemets = false;

  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];

    if (entreGuillemets) {
      if (c === '"') {
        if (texte[i + 1] === '"') {
          champ += '"';
          i++;
        } else {
          entreGuillemets = false;
        }
      } else {
        champ += c;
      }
      continue;
    }

    if (c === '"') {
      entreGuillemets = true;
    } else if (c === separateur) {
      ligne.push(champ);
      champ = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      ligne.push(champ);
      lignes.push(ligne);
      ligne = [];
      champ = "";
    } else {
      champ += c;
    }
  }
  if (champ !== "" || ligne.length > 0) {
    ligne.push(champ);
    lignes.push(ligne);
  }

  // Lignes entièrement vides (fin de fichier, séparateurs Excel) ignorées.
  return { lignes: lignes.map((l) => l.map((v) => v.trim())).filter((l) => l.some((v) => v !== "")), separateur };
}

/** "Téléphone portable" → "telephone portable" : pour comparer les intitulés de colonnes. */
export function normaliserIntitule(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
