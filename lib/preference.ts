"use client";

import { useSyncExternalStore } from "react";

const abonnes = new Set<() => void>();

function lire<T>(cle: string, defaut: T): T {
  try {
    const v = window.localStorage.getItem(cle);
    return v === null ? defaut : (JSON.parse(v) as T);
  } catch {
    return defaut;
  }
}

export function ecrire(cle: string, valeur: unknown) {
  try {
    window.localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Stockage indisponible (navigation privée) : le réglage vaut pour la session.
  }
  abonnes.forEach((f) => f());
}

/** Préférence mémorisée sur cet appareil (localStorage), lue sans effet ni décalage d'hydratation. */
export function usePreference<T>(cle: string, defaut: T): [T, (v: T) => void] {
  const brut = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => {
      try {
        return window.localStorage.getItem(cle);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const valeur = brut === null ? defaut : lire<T>(cle, defaut);
  return [valeur, (v: T) => ecrire(cle, v)];
}
