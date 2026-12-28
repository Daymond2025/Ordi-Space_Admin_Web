"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { CarteFrais, ConfirmerFrais, type Frais } from "./FraisComptables";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiRequestError } from "@/lib/api";
import {
  dureeRestanteLibelle,
  formaterDate,
  formaterDateHeure,
  formaterPrix,
  LIBELLE_MODE_PAIEMENT,
  LIBELLE_STATUT_COMMANDE,
  LIBELLE_STATUT_LIVRAISON,
  LIBELLE_STATUT_PAIEMENT,
  STYLE_STATUT_COMMANDE,
  STYLE_STATUT_PAIEMENT,
  type CommandeDetailAdmin,
  type Pagination,
  type PersonneCommande,
  type StatutCommande,
  type UtilisateurAdmin,
} from "@/lib/types";
import {
  BagIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ClockIcon,
  FournisseursIcon,
  HomeIcon,
  ImagePlaceholderIcon,
  LivreursIcon,
  MailIcon,
  ShieldCheckIcon,
  TrashIcon,
  UserAvatarIcon,
} from "@/components/icons";
import { Listbox } from "@/components/Listbox";
import { ModaleSuppressionCommande } from "@/components/ModaleSuppressionCommande";
import { useRetour } from "@/lib/navigation";
import { SuiviClient } from "./SuiviClient";
import { CarteDateLivraison } from "./CarteDateLivraison";
import { CarteCommission } from "./CarteCommission";

const LIBELLE_ROLE: Record<string, string> = {
  administrateur: "Admin",
  coordinateur: "Coordinateur",
  commercial: "Commercial",
  fournisseur: "Fournisseur",
  livreur: "Livreur",
  client: "Client",
  partenaire: "Partenaire",
};

/** Chiffres seuls pour wa.me — numéro ivoirien : le 0 initial perdu après 225 est rétabli. */
function lienWhatsapp(telephone: string): string {
  return `https://wa.me/${telephone.replace(/[^\d]/g, "").replace(/^225(\d{9})$/, "2250$1")}`;
}

/** Ligne « libellé : valeur » des cartes d'information ; masquée si la valeur est vide. */
function Info({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <span className="shrink-0 text-brand-muted">{label}</span>
      <span className="min-w-0 text-right font-semibold text-brand-ink">{children}</span>
    </div>
  );
}

function Telephone({ numero }: { numero: string | null | undefined }) {
  if (!numero) return null;
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <a href={`tel:${numero}`} className="text-[color:var(--brand-blue-end)] hover:underline">
        {numero}
      </a>
      <a
        href={lienWhatsapp(numero)}
        target="_blank"
        rel="noreferrer"
        className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-600"
      >
        WhatsApp
      </a>
    </span>
  );
}

const DEGRADE_ETAPE = "linear-gradient(270deg, #00BFFF 0%, #0077FF 100%)";

const ETAPES: { statut: StatutCommande | "confirmation"; label: string; icone: typeof BagIcon }[] = [
  { statut: "en_attente", label: "Commande passée", icone: BagIcon },
  { statut: "validee", label: "Commande confirmée", icone: CheckIcon },
  { statut: "en_preparation", label: "En préparation", icone: FournisseursIcon },
  { statut: "en_livraison", label: "Livraison en cours", icone: LivreursIcon },
  { statut: "livree", label: "Commande livrée et payée", icone: HomeIcon },
];

const ORDRE_STATUT: Record<StatutCommande, number> = {
  en_attente: 0,
  validee: 1,
  en_preparation: 2,
  en_livraison: 3,
  livree: 4,
  annulee: -1,
  // Suivi du client : la commande attend encore sa livraison.
  reportee: 0,
  client_injoignable: 0,
  numero_incorrect: 0,
};

// Les statuts de suivi du client et l'annulation passent par le panneau « Suivi du client »
// (motif envoyé au commercial, date de report).
const STATUTS_SUIVI_CLIENT: StatutCommande[] = ["reportee", "client_injoignable", "numero_incorrect", "annulee"];

const OPTIONS_STATUT = (Object.keys(LIBELLE_STATUT_COMMANDE) as StatutCommande[]).filter((s) => !STATUTS_SUIVI_CLIENT.includes(s)).map((s) => ({
  value: s,
  label: LIBELLE_STATUT_COMMANDE[s],
}));

/** Étape "Confirmation payée" : présente seulement pour une commande de la page acheteur, avant sa validation. */
const ETAPE_CONFIRMATION = { statut: "confirmation" as const, label: "Confirmation payée", icone: ShieldCheckIcon };

function dateEtape(statut: StatutCommande | "confirmation", commande: CommandeDetailAdmin): string | null {
  switch (statut) {
    case "confirmation":
      return commande.acompte?.date_paiement ?? null;
    case "en_attente":
      return commande.date_commande;
    case "validee":
      return commande.date_validation;
    case "en_livraison":
      return commande.livraison?.date_prise_en_charge ?? null;
    case "livree":
      return commande.livraison?.date_livraison_effective ?? null;
    default:
      return null;
  }
}

function nomComplet(personne: PersonneCommande): string {
  return personne.prenom ? `${personne.prenom} ${personne.nom}` : personne.nom;
}

function ActeurCarte({
  label,
  personne,
  action,
}: {
  label: string;
  personne: PersonneCommande | null;
  action?: string | null;
}) {
  return (
    <div className="flex w-52 flex-col items-center gap-2 rounded-2xl bg-[#F7F9FC] p-4 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand-muted">
        <UserAvatarIcon className="h-7 w-7" />
      </span>
      <div>
        <p className="text-sm font-bold text-brand-ink">{personne ? nomComplet(personne) : "Non assigné"}</p>
        <p className="text-xs text-brand-muted">{label}</p>
        {personne?.telephone ? (
          <a href={`tel:${personne.telephone}`} className="mt-1 block text-xs font-semibold text-[color:var(--brand-blue-end)] hover:underline">
            {personne.telephone}
          </a>
        ) : null}
      </div>
      {action ? (
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-[color:var(--brand-blue-end)]">{action}</span>
      ) : null}
    </div>
  );
}

export function CommandeDetail({ id }: { id: string }) {
  const { token } = useAuth();
  const [commande, setCommande] = useState<CommandeDetailAdmin | null | undefined>(undefined);
  const [livreurs, setLivreurs] = useState<UtilisateurAdmin[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [changementOuvert, setChangementOuvert] = useState(false);
  const [fraisOuvert, setFraisOuvert] = useState(false);
  const [statutChoisi, setStatutChoisi] = useState<StatutCommande | "">("");
  const [livreurChoisi, setLivreurChoisi] = useState("");
  const [paiementOuvert, setPaiementOuvert] = useState(false);
  const [suppressionOuverte, setSuppressionOuverte] = useState(false);
  const router = useRouter();
  // La page est ouverte depuis plusieurs sections (commandes, livreurs, fiche client, commercial…) : retour à la page d'origine.
  const retour = useRetour("/commandes");

  function recharger() {
    if (!token) return;
    apiFetch<CommandeDetailAdmin>(`/admin/commandes/${id}`, { token })
      .then(setCommande)
      .catch(() => setCommande(null));
  }

  useEffect(recharger, [token, id]);

  useEffect(() => {
    if (!token) return;
    apiFetch<Pagination<UtilisateurAdmin>>("/admin/utilisateurs?type_utilisateur=livreur&per_page=100", { token }).then((p) =>
      setLivreurs(p.data)
    );
  }, [token]);

  async function appliquerStatut(frais?: Partial<Frais> | null) {
    if (!token || !statutChoisi) return;
    if (statutChoisi === "en_livraison" && !livreurChoisi) return;

    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/commandes/${id}/statut`, {
        method: "PATCH",
        token,
        body: {
          statut_commande: statutChoisi,
          ...(statutChoisi === "en_livraison" ? { livreur_id: Number(livreurChoisi) } : {}),
          ...(frais ? { frais } : {}),
        },
      });
      setFraisOuvert(false);
      setChangementOuvert(false);
      setStatutChoisi("");
      setLivreurChoisi("");
      recharger();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible de changer le statut.");
    } finally {
      setEnCours(false);
    }
  }

  if (commande === undefined) return <p className="text-sm text-brand-muted">Chargement…</p>;
  if (commande === null) return <p className="text-sm text-brand-muted">Cette commande est introuvable.</p>;

  const ordreActuel = ORDRE_STATUT[commande.statut_commande];
  const acomptePaye = commande.acompte?.statut === "confirme" ? commande.acompte : null;
  // Une commande de la page acheteur commence par sa confirmation payée : une étape de plus, avant "Commande passée"... et déjà atteinte.
  const etapes = acomptePaye ? [ETAPE_CONFIRMATION, ...ETAPES] : ETAPES;
  const decalage = acomptePaye ? 1 : 0;

  const client = commande.client?.user ?? null;
  const adresse = commande.livraison?.adresse ?? null;
  const bonus = commande.bonus_offerts ? commande.bonus_offerts.split(",").map((b) => b.trim()).filter(Boolean) : [];

  const fournisseurs = Array.from(
    new Map(commande.lignes.filter((l) => l.produit.fournisseur).map((l) => [l.produit.fournisseur!.user_id, l.produit.fournisseur!])).values()
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4 rounded-3xl bg-gradient-brand-blue px-6 py-5">
        <button
          type="button"
          onClick={retour}
          aria-label="Retour"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-white"
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-extrabold text-white">Détails commande n°{commande.id}</h1>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ring-2 ring-white/60 ${STYLE_STATUT_COMMANDE[commande.statut_commande]}`}>
          {LIBELLE_STATUT_COMMANDE[commande.statut_commande]}
        </span>
      </div>

      {erreur ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{erreur}</p> : null}

      <CarteDateLivraison commande={commande} />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-3xl border border-brand-line bg-white p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-brand-ink">Client</p>
            <Link
              href={`/clients/consultation/${commande.client_id}`}
              className="rounded-full border border-brand-line px-3 py-1 text-xs font-semibold text-[color:var(--brand-blue-end)]"
            >
              Voir la fiche client
            </Link>
          </div>
          <div className="divide-y divide-brand-line">
            <Info label="Nom">{client ? nomComplet(client) : "—"}</Info>
            <Info label="Téléphone">{client?.telephone ? <Telephone numero={client.telephone} /> : "—"}</Info>
            <Info label="E-mail">
              {client?.email ? (
                <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1 text-[color:var(--brand-blue-end)] hover:underline">
                  <MailIcon className="h-3.5 w-3.5" />
                  {client.email}
                </a>
              ) : null}
            </Info>
            <Info label="Code parrainage">{commande.client?.code_parrainage}</Info>
          </div>
        </div>

        <div className="rounded-3xl border border-brand-line bg-white p-6">
          <p className="mb-3 text-sm font-bold text-brand-ink">Livraison</p>
          {commande.livraison ? (
            <div className="divide-y divide-brand-line">
              <Info label="Lieu de livraison">{commande.zone_livraison ?? adresse?.ville ?? "—"}</Info>
              <Info label="Adresse">{adresse ? [adresse.libelle, adresse.rue].filter(Boolean).join(" — ") : null}</Info>
              <Info label="Localisation">
                {adresse?.lien_maps ? (
                  <a href={adresse.lien_maps} target="_blank" rel="noreferrer" className="text-[color:var(--brand-blue-end)] hover:underline">
                    Ouvrir dans Maps
                  </a>
                ) : null}
              </Info>
              <Info label="Date et heure prévues">
                {commande.livraison.date_livraison_prevue ? formaterDateHeure(commande.livraison.date_livraison_prevue) : "Dès que possible"}
              </Info>
              <Info label="Statut livraison">{LIBELLE_STATUT_LIVRAISON[commande.livraison.statut_livraison] ?? commande.livraison.statut_livraison}</Info>
              <Info label="Livreur">
                {commande.livraison.livreur ? (
                  <span className="inline-flex flex-col items-end">
                    <span>{nomComplet(commande.livraison.livreur.user)}</span>
                    <Telephone numero={commande.livraison.livreur.user.telephone} />
                  </span>
                ) : (
                  "Non assigné"
                )}
              </Info>
              <Info label="Prise en charge">{commande.livraison.date_prise_en_charge ? formaterDateHeure(commande.livraison.date_prise_en_charge) : null}</Info>
              <Info label="Colis récupéré">{commande.livraison.colis_recupere_le ? formaterDateHeure(commande.livraison.colis_recupere_le) : null}</Info>
              <Info label="Livraison démarrée">{commande.livraison.livraison_demarree_le ? formaterDateHeure(commande.livraison.livraison_demarree_le) : null}</Info>
              <Info label="Arrivé chez le client">{commande.livraison.arrivee_le ? formaterDateHeure(commande.livraison.arrivee_le) : null}</Info>
              <Info label="Livrée le">{commande.livraison.date_livraison_effective ? formaterDateHeure(commande.livraison.date_livraison_effective) : null}</Info>
              <Info label="Retour">{commande.livraison.retour_necessaire ? commande.livraison.statut_retour ?? "Retour nécessaire" : null}</Info>
              {commande.preuve_livraison_url ? (
                <div className="flex items-start justify-between gap-4 py-2 text-sm">
                  <span className="text-brand-muted">Preuve de livraison</span>
                  <a href={commande.preuve_livraison_url} target="_blank" rel="noreferrer" className="relative h-20 w-20 overflow-hidden rounded-xl bg-[#EEF1F6]">
                    <Image src={commande.preuve_livraison_url} alt="Preuve de livraison" fill sizes="80px" className="object-cover" />
                  </a>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-brand-muted">Aucune livraison : commande sans produit physique.</p>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-brand-line bg-white p-6">
        <p className="mb-3 text-sm font-bold text-brand-ink">Informations de la commande</p>
        <div className="grid gap-x-10 lg:grid-cols-2">
          <div className="divide-y divide-brand-line">
            <Info label="Numéro">n°{commande.id}</Info>
            <Info label="Passée le">{formaterDateHeure(commande.date_commande)}</Info>
            <Info label="Transmise à la coordination">{commande.date_transmission ? formaterDateHeure(commande.date_transmission) : null}</Info>
            <Info label="Confirmée le">{commande.date_validation ? formaterDateHeure(commande.date_validation) : null}</Info>
            <Info label="Canal de vente">{commande.canal_vente?.nom_canal}</Info>
          </div>
          <div className="divide-y divide-brand-line">
            <Info label={commande.commercial?.type_commercial === "ia" ? "Agent IA" : "Commercial"}>
              {commande.commercial ? (
                <span className="inline-flex flex-col items-end">
                  <Link href={`/commerciaux/${commande.commercial.user_id}`} className="hover:underline">
                    {nomComplet(commande.commercial.user)}
                  </Link>
                  <Telephone numero={commande.commercial.user.telephone} />
                </span>
              ) : (
                "—"
              )}
            </Info>
            {commande.cree_par && ["coordinateur", "administrateur"].includes(commande.cree_par.type_utilisateur) ? (
              <Info label={`Vendue par (${commande.cree_par.type_utilisateur === "coordinateur" ? "coordinateur" : "admin"})`}>
                <span className="inline-flex flex-col items-end">
                  {nomComplet(commande.cree_par)}
                  <Telephone numero={commande.cree_par.telephone} />
                </span>
              </Info>
            ) : null}
            <Info label="Coordinateur">{commande.coordinateur ? nomComplet(commande.coordinateur.user) : null}</Info>
            {/* La commission du commercial n'est jamais facturée au client : elle est détaillée à part (carte Commission). */}
            <Info label="Total payé par le client">{formaterPrix(commande.montant_net ?? commande.montant_total)} CFA</Info>
          </div>
        </div>
        {bonus.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-brand-line pt-3">
            <span className="text-sm text-brand-muted">Bonus offerts</span>
            {bonus.map((b) => (
              <span key={b} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600">
                {b}
              </span>
            ))}
          </div>
        ) : null}
        {commande.notes ? (
          <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm">
            <p className="text-xs font-semibold text-amber-700">Note sur la commande</p>
            <p className="mt-1 whitespace-pre-line text-brand-ink">{commande.notes}</p>
          </div>
        ) : null}
      </div>

      {token ? <CarteCommission commande={commande} token={token} onModifiee={recharger} /> : null}

      <div className="rounded-3xl border border-brand-line bg-white p-6 shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <p className="text-sm font-bold text-brand-ink">Commande n°{commande.id}</p>
            <p className="text-xs text-brand-muted">{formaterDateHeure(commande.date_commande)}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STYLE_STATUT_COMMANDE[commande.statut_commande]}`}>
            {LIBELLE_STATUT_COMMANDE[commande.statut_commande]}
          </span>
        </div>

        <div className="flex flex-col gap-3 border-t border-brand-line pt-4">
          {commande.lignes.map((ligne) => {
            const dureeRestante = ligne.garantie ? dureeRestanteLibelle(ligne.garantie.date_fin) : null;

            return (
              <div key={ligne.id} className="flex flex-wrap items-center gap-4">
                <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EEF1F6]">
                  {ligne.produit.images[0] ? (
                    <Image src={ligne.produit.images[0].url_image} alt="" fill className="object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-brand-muted">
                      <ImagePlaceholderIcon className="h-6 w-6" />
                    </span>
                  )}
                </span>

                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm font-bold text-brand-ink">{ligne.produit.nom_produit}</p>
                  <p className="mt-0.5 text-xs text-brand-muted">
                    Quantité : {ligne.quantite}
                    {ligne.produit.fournisseur ? ` · Fournisseur : ${ligne.produit.fournisseur.nom_entreprise || nomComplet(ligne.produit.fournisseur.user)}` : ""}
                  </p>
                </div>

                <div className="shrink-0">
                  <p className="mb-1 text-[11px] text-brand-muted">Prix unitaire</p>
                  <span className="inline-block rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-600">
                    {formaterPrix(ligne.prix_unitaire)} CFA
                  </span>
                </div>

                <div className="shrink-0">
                  <p className="mb-1 text-[11px] text-brand-muted">Sous-total</p>
                  <span className="inline-block px-0.5 py-1 text-xs font-bold text-brand-ink">
                    {formaterPrix(Number(ligne.prix_unitaire) * ligne.quantite)} CFA
                  </span>
                </div>

                <div className="shrink-0">
                  <p className="mb-1 text-[11px] text-brand-muted">Statut</p>
                  <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLE_STATUT_COMMANDE[commande.statut_commande]}`}>
                    {LIBELLE_STATUT_COMMANDE[commande.statut_commande]}
                  </span>
                </div>

                <div className="shrink-0">
                  <p className="mb-1 text-[11px] text-brand-muted">Garantie</p>
                  {dureeRestante ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <ShieldCheckIcon className="h-3 w-3" />
                      {dureeRestante}
                    </span>
                  ) : (
                    <span className="text-xs text-brand-muted">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col gap-1.5 border-t border-brand-line pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-brand-muted">Montant total</span>
            <span className="font-semibold text-brand-ink">{formaterPrix(commande.montant_total)} CFA</span>
          </div>
          {Number(commande.montant_remise) > 0 ? (
            <div className="flex items-center justify-between">
              <span className="text-brand-muted">
                Remise appliquée
                {commande.privilege ? ` (${commande.privilege.titre}${commande.privilege.code_promo ? ` — ${commande.privilege.code_promo}` : ""})` : ""}
              </span>
              <span className="font-semibold text-emerald-600">-{formaterPrix(commande.montant_remise)} CFA</span>
            </div>
          ) : null}
          {Number(commande.frais_livraison) > 0 ? (
            <div className="flex items-center justify-between">
              <span className="text-brand-muted">Frais de livraison</span>
              <span className="font-semibold text-brand-ink">+{formaterPrix(commande.frais_livraison)} CFA</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between border-t border-brand-line pt-2">
            <span className="font-semibold text-brand-ink">Total à payer par le client</span>
            <span className="font-extrabold text-brand-ink">{formaterPrix(commande.montant_net ?? commande.montant_total)} CFA</span>
          </div>
          {commande.commission?.applicable ? (
            <p className="text-[11px] text-brand-muted">
              Commission du commercial non comprise : elle n&apos;est pas facturée au client, Ordi&apos;Space la prend sur son bénéfice.
            </p>
          ) : null}
          {acomptePaye ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-brand-muted">Confirmation payée en ligne (non remboursable)</span>
                <span className="font-semibold text-emerald-600">-{formaterPrix(acomptePaye.montant)} CFA</span>
              </div>
              <div className="flex items-center justify-between border-t border-brand-line pt-2">
                <span className="font-semibold text-brand-ink">Reliquat du client, à payer à la livraison</span>
                <span className="font-extrabold text-[#EA6A12]">{formaterPrix(commande.reliquat)} CFA</span>
              </div>
            </>
          ) : null}
          {commande.parrain ? (
            <div className="flex items-center justify-between">
              <span className="text-brand-muted">Parrainage</span>
              <span className="font-semibold text-brand-ink">
                Filleul de {nomComplet(commande.parrain.user)}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {token ? <SuiviClient commande={commande} token={token} onEnregistre={recharger} /> : null}

      <div className="rounded-3xl border border-brand-line bg-white p-6 shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-brand-ink">Suivi de la commande</p>

          <div className="relative">
            <button
              type="button"
              onClick={() => setChangementOuvert((v) => !v)}
              className="flex h-10 items-center gap-1.5 rounded-full border border-brand-line bg-white px-4 text-xs font-semibold text-brand-ink"
            >
              Changer de Statuts
              <ChevronDownIcon className={`h-3.5 w-3.5 text-brand-muted transition-transform ${changementOuvert ? "rotate-180" : ""}`} />
            </button>

            {changementOuvert ? (
              <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-72 rounded-2xl border border-brand-line bg-white p-4 shadow-xl">
                <label className="text-xs font-medium text-brand-muted">Nouveau statut</label>
                <Listbox
                  value={statutChoisi}
                  onChange={(v) => setStatutChoisi(v as StatutCommande)}
                  options={OPTIONS_STATUT}
                  wrapperClassName="mt-1.5"
                />

                {statutChoisi === "en_livraison" ? (
                  <div className="mt-3">
                    <label className="text-xs font-medium text-brand-muted">Livreur</label>
                    <Listbox
                      value={livreurChoisi}
                      onChange={setLivreurChoisi}
                      options={livreurs.map((l) => ({ value: String(l.id), label: l.prenom ? `${l.prenom} ${l.nom}` : l.nom, icon: UserAvatarIcon }))}
                      placeholder="Choisir un livreur"
                      wrapperClassName="mt-1.5"
                    />
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => (statutChoisi === "livree" || statutChoisi === "annulee" ? setFraisOuvert(true) : appliquerStatut())}
                  disabled={enCours || !statutChoisi || (statutChoisi === "en_livraison" && !livreurChoisi)}
                  className="mt-3 flex h-10 w-full items-center justify-center rounded-xl bg-brand-ink text-xs font-semibold text-white disabled:opacity-40"
                >
                  {enCours ? "Enregistrement…" : "Confirmer"}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {fraisOuvert && token && (statutChoisi === "livree" || statutChoisi === "annulee") ? (
          <ConfirmerFrais token={token} commandeId={id} statut={statutChoisi} enCours={enCours} onAnnuler={() => setFraisOuvert(false)} onConfirmer={(f) => appliquerStatut(f)} />
        ) : null}
        {token && (commande.statut_commande === "livree" || commande.statut_commande === "annulee") ? (
          <CarteFrais key={commande.statut_commande} token={token} commandeId={id} annulee={commande.statut_commande === "annulee"} />
        ) : null}

        {commande.statut_commande === "annulee" ? (
          <div className="mt-6 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-600">
            Cette commande a été annulée.
            {commande.motif_statut ? (
              <span className="mt-0.5 block whitespace-pre-line text-rose-700">
                <span className="font-semibold">Motif :</span> {commande.motif_statut}
              </span>
            ) : null}
          </div>
        ) : (
          <div className="mt-10 flex items-start overflow-x-auto pb-2">
            {etapes.map((etape, i) => {
              const atteint = ordreActuel + decalage >= i;
              const date = dateEtape(etape.statut, commande);
              const labelEnHaut = i % 2 === 0;
              const Icone = etape.icone;

              return (
                <div key={etape.statut} className="flex min-w-[8.5rem] flex-1 flex-col items-center">
                  <div className="flex h-9 items-end justify-center">
                    {labelEnHaut ? (
                      <p className={`text-center text-[11px] font-semibold ${atteint ? "text-brand-ink" : "text-brand-muted"}`}>{etape.label}</p>
                    ) : null}
                  </div>

                  <div className="flex w-full items-center">
                    <span
                      className="h-1.5 flex-1"
                      style={i === 0 ? undefined : { background: atteint ? DEGRADE_ETAPE : "var(--color-brand-line)" }}
                    />
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2"
                      style={
                        atteint
                          ? { background: DEGRADE_ETAPE, borderColor: "transparent" }
                          : { background: "white", borderColor: "var(--color-brand-line)" }
                      }
                    >
                      <Icone className={`h-4 w-4 ${atteint ? "text-white" : "text-brand-muted"}`} />
                    </span>
                    <span
                      className="h-1.5 flex-1"
                      style={
                        i === etapes.length - 1
                          ? undefined
                          : { background: ordreActuel + decalage > i ? DEGRADE_ETAPE : "var(--color-brand-line)" }
                      }
                    />
                  </div>

                  <div className="mt-2 flex flex-col items-center gap-1 text-center">
                    {!labelEnHaut ? (
                      <p className={`text-[11px] font-semibold ${atteint ? "text-brand-ink" : "text-brand-muted"}`}>{etape.label}</p>
                    ) : null}
                    <p className="text-[10px] text-brand-muted">{date ? formaterDateHeure(date) : ""}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-brand-line bg-white p-6 shadow-none">
        <button type="button" onClick={() => setPaiementOuvert((v) => !v)} className="flex w-full items-center justify-between">
          <p className="text-sm font-bold text-brand-ink">Détails sur les paiements</p>
          <ChevronDownIcon className={`h-4 w-4 text-brand-muted transition-transform ${paiementOuvert ? "rotate-180" : ""}`} />
        </button>

        {paiementOuvert && commande.acompte ? (
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-brand-line pt-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-brand-muted">Confirmation (Wave)</p>
              <p className="mt-0.5 font-semibold text-brand-ink">{formaterPrix(commande.acompte.montant)} CFA</p>
            </div>
            <div>
              <p className="text-xs text-brand-muted">Statut</p>
              <span className={`mt-0.5 inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLE_STATUT_PAIEMENT[commande.acompte.statut]}`}>
                {LIBELLE_STATUT_PAIEMENT[commande.acompte.statut] ?? commande.acompte.statut}
              </span>
            </div>
            <div>
              <p className="text-xs text-brand-muted">Date</p>
              <p className="mt-0.5 font-semibold text-brand-ink">{commande.acompte.date_paiement ? formaterDateHeure(commande.acompte.date_paiement) : "—"}</p>
            </div>
            <div>
              <p className="text-xs text-brand-muted">Reliquat à la livraison</p>
              <p className="mt-0.5 font-semibold text-brand-ink">{formaterPrix(commande.reliquat)} CFA</p>
            </div>
          </div>
        ) : null}

        {paiementOuvert ? (
          commande.paiement ? (
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-brand-line pt-4 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-brand-muted">Montant</p>
                <p className="mt-0.5 font-semibold text-brand-ink">{formaterPrix(commande.paiement.montant)} CFA</p>
              </div>
              <div>
                <p className="text-xs text-brand-muted">Mode de paiement</p>
                <p className="mt-0.5 font-semibold text-brand-ink">{LIBELLE_MODE_PAIEMENT[commande.paiement.mode_paiement] ?? commande.paiement.mode_paiement}</p>
              </div>
              <div>
                <p className="text-xs text-brand-muted">Statut</p>
                <span className={`mt-0.5 inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLE_STATUT_PAIEMENT[commande.paiement.statut_paiement]}`}>
                  {LIBELLE_STATUT_PAIEMENT[commande.paiement.statut_paiement] ?? commande.paiement.statut_paiement}
                </span>
              </div>
              <div>
                <p className="text-xs text-brand-muted">Date</p>
                <p className="mt-0.5 font-semibold text-brand-ink">
                  {commande.paiement.date_paiement ? formaterDateHeure(commande.paiement.date_paiement) : "—"}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-4 border-t border-brand-line pt-4 text-sm text-brand-muted">Aucun paiement enregistré pour cette commande.</p>
          )
        ) : null}
      </div>

      <div className="rounded-3xl border border-brand-line bg-white p-6 shadow-none">
        <p className="mb-4 text-sm font-bold text-brand-ink">Les acteurs</p>
        <div className="flex flex-wrap gap-4">
          <ActeurCarte
            label={commande.commercial?.type_commercial === "ia" ? "Agent IA" : "Commercial"}
            personne={commande.commercial?.user ?? null}
            action={`A enregistré la commande le ${formaterDate(commande.date_commande)}`}
          />

          {fournisseurs.length === 0 ? (
            <ActeurCarte label="Fournisseur" personne={null} action="Produit(s) publié(s) directement par Ordi'Space" />
          ) : (
            fournisseurs.map((f) => (
              <ActeurCarte
                key={f.user_id}
                label="Fournisseur"
                personne={f.user}
                action={ordreActuel >= ORDRE_STATUT.en_preparation ? "A préparé la commande" : "En attente de préparation"}
              />
            ))
          )}

          <ActeurCarte
            label="Livreur"
            personne={commande.livraison?.livreur?.user ?? null}
            action={
              !commande.livraison
                ? null
                : commande.livraison.date_livraison_effective
                  ? `A livré le produit le ${formaterDate(commande.livraison.date_livraison_effective)}`
                  : commande.livraison.livreur
                    ? "Livraison en cours"
                    : "En attente d'un livreur"
            }
          />
        </div>
      </div>

      <div className="rounded-3xl border border-brand-line bg-white p-6">
        <p className="mb-4 text-sm font-bold text-brand-ink">Historique des actions</p>
        {commande.historique && commande.historique.length > 0 ? (
          <ol className="flex flex-col">
            {commande.historique.map((evenement, i) => (
              <li key={evenement.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[color:var(--brand-blue-end)]">
                    <ClockIcon className="h-3.5 w-3.5" />
                  </span>
                  {i < commande.historique!.length - 1 ? <span className="w-px flex-1 bg-brand-line" /> : null}
                </div>
                <div className="min-w-0 flex-1 pb-4">
                  <p className="text-sm text-brand-ink">{evenement.details ?? evenement.action}</p>
                  <p className="mt-0.5 text-xs text-brand-muted">
                    {formaterDateHeure(evenement.date_heure)}
                    {evenement.acteur
                      ? ` · ${nomComplet(evenement.acteur)} (${LIBELLE_ROLE[evenement.acteur.type_utilisateur] ?? evenement.acteur.type_utilisateur})`
                      : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-brand-muted">Aucune action enregistrée pour cette commande.</p>
        )}
      </div>

      {/* Commandes de test, d'étude… : suppression définitive (irréversible). */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-rose-100 bg-white p-6">
        <div>
          <p className="text-sm font-bold text-brand-ink">Supprimer la commande</p>
          <p className="text-xs text-brand-muted">Pour les commandes de test ou d&apos;étude : la commande est effacée définitivement.</p>
        </div>
        <button
          type="button"
          onClick={() => setSuppressionOuverte(true)}
          className="flex h-10 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-semibold text-rose-600 hover:bg-rose-100"
        >
          <TrashIcon className="h-4 w-4" />
          Supprimer définitivement
        </button>
      </div>

      {suppressionOuverte && token ? (
        <ModaleSuppressionCommande
          commande={{ id: commande.id, nom_produit: commande.lignes[0]?.produit?.nom_produit ?? null }}
          token={token}
          onFermer={() => setSuppressionOuverte(false)}
          onSupprimee={() => router.replace("/commandes")}
        />
      ) : null}
    </div>
  );
}
