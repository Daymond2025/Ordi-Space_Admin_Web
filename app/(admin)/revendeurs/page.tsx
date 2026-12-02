"use client";

import { GestionComptesTelephone } from "@/components/GestionComptesTelephone";
import { RevendeursIcon } from "@/components/icons";

/** Comptes Revendeur (app Revendeur & Recruteur) : création et gestion par l'Admin. */
export default function RevendeursPage() {
  return (
    <GestionComptesTelephone
      role="revendeur"
      titre="Revendeurs"
      libelle="revendeur"
      description="Apporteurs d'affaire qui revendent le catalogue. Ils se connectent avec leur numéro WhatsApp + code ; ils peuvent aussi créer leur compte eux-mêmes depuis l'app."
      icone={RevendeursIcon}
    />
  );
}
