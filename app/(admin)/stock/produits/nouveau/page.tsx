"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { invaliderOptionsStock } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { FormulaireProduit } from "@/components/stock/FormulaireProduit";
import { Carte, EnTete } from "@/components/stock/ui";

export default function NouveauProduitStock() {
  const router = useRouter();
  return (
    <GardeStock page="produits">
      {() => (
        <>
          <EnTete
            titre="Nouveau produit"
            description="Modèle de catalogue. Le prix d’achat, le prix de vente, le fournisseur et le type de transaction sont saisis à chaque entrée."
            retour={<Link href="/stock/produits">← Produits</Link>}
          />
          <Carte>
            <FormulaireProduit
              onEnregistre={(id) => {
                invaliderOptionsStock();
                router.push(`/stock/produits/${id}`);
              }}
              onAnnuler={() => router.back()}
            />
          </Carte>
        </>
      )}
    </GardeStock>
  );
}
