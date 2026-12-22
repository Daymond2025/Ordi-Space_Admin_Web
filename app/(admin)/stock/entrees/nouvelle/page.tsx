"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { rafraichirDroitsStock } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { FormulaireEntree } from "@/components/stock/FormulaireEntree";
import { EnTete } from "@/components/stock/ui";

export default function NouvelleEntree() {
  const router = useRouter();
  const { token } = useAuth();
  return (
    <GardeStock page="entrees">
      {() => (
        <>
          <EnTete titre="Nouvelle entrée" description="Les champs marqués d’une * rouge sont obligatoires pour envoyer au DG." retour={<Link href="/stock/entrees">← Entrées</Link>} />
          <FormulaireEntree
            onEnregistre={(r) => {
              rafraichirDroitsStock(token);
              router.push(`/stock/entrees/${r.id}?ok=${r.statut}`);
            }}
          />
        </>
      )}
    </GardeStock>
  );
}
