"use client";

import { GestionComptesTelephone } from "@/components/GestionComptesTelephone";
import { RecruteursIcon } from "@/components/icons";

/** Comptes Recruteur (système QR Commerces) : création et gestion par l'Admin. */
export default function ComptesRecruteursPage() {
  return (
    <GestionComptesTelephone
      role="recruteur"
      titre="Comptes recruteurs"
      libelle="recruteur"
      description="Recruteurs terrain (QR Commerces). Ils se connectent avec leur numéro WhatsApp + code ; ils peuvent aussi créer leur compte eux-mêmes depuis l'app."
      icone={RecruteursIcon}
    />
  );
}
