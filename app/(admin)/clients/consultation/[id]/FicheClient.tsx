"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiRequestError } from "@/lib/api";
import { SelecteurProduitAchat } from "@/components/SelecteurProduitAchat";
import {
  clientDepuisLibelle,
  dureeRestanteLibelle,
  formaterDate,
  formaterDateHeure,
  formaterPrix,
  LIBELLE_SEGMENT_CLIENT,
  LIBELLE_STATUT_COMMANDE,
  LIBELLE_STATUT_COMPTE,
  LIBELLE_STATUT_DEMANDE_SAV,
  LIBELLE_STATUT_INTERVENTION,
  LIBELLE_TYPE_PRIVILEGE,
  LIBELLE_TYPE_TUTORIEL,
  STYLE_SEGMENT_CLIENT,
  STYLE_STATUT_COMMANDE,
  STYLE_STATUT_COMPTE,
  STYLE_STATUT_DEMANDE_SAV,
  type AbonnementGarantixDetail,
  type FicheClient as FicheClientType,
  type Localite,
  type Pagination,
  type Produit,
} from "@/lib/types";
import {
  BagIcon,
  BellIcon,
  CalendarIcon,
  CashIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ExternalLinkIcon,
  GraduationCapIcon,
  HomeIcon,
  ImagePlaceholderIcon,
  MailIcon,
  MaintenanceServiceIcon,
  PhoneIcon,
  PlusIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TicketIcon,
  TrashIcon,
  UserAvatarIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/icons";

const ONGLETS = ["Activités", "Commandes", "Panier", "Maintenance", "Privilèges", "Garanties", "Formation", "Profil"] as const;
type Onglet = (typeof ONGLETS)[number];

const CATEGORIES_ACTIVITE: OptionFiltre[] = [
  { value: "Tout", label: "Tout" },
  { value: "Boutique", label: "Boutique" },
  { value: "GarantiX", label: "GarantiX" },
  { value: "Maintenance", label: "Maintenance" },
  { value: "Privilèges", label: "Privilèges" },
  { value: "Formation", label: "Formation" },
  { value: "Autre", label: "Autre" },
];

const STATUTS_COMMANDE_FILTRE: OptionFiltre[] = [
  { value: "Tout", label: "Tous les statuts" },
  { value: "en_attente", label: "En attente" },
  { value: "validee", label: "Confirmée" },
  { value: "en_preparation", label: "En préparation" },
  { value: "en_livraison", label: "En livraison" },
  { value: "livree", label: "Livrée et payée" },
  { value: "annulee", label: "Annulée" },
];

const GARANTIE_COMMANDE_FILTRE: OptionFiltre[] = [
  { value: "Tout", label: "Tout" },
  { value: "sous_garantie", label: "Sous garantie" },
  { value: "sans_garantie", label: "Sans garantie" },
];

const BADGE_CATEGORIE_ACTIVITE: Record<string, string> = {
  Boutique: "bg-emerald-500 text-white",
  GarantiX: "bg-[color:var(--brand-blue-end)] text-white",
  Maintenance: "bg-orange-500 text-white",
  Privilèges: "bg-rose-500 text-white",
  Formation: "bg-violet-500 text-white",
  Autre: "bg-brand-muted text-white",
};

function StatCarte({ label, valeur, icone: Icone, couleur }: { label: string; valeur: string; icone: typeof UserAvatarIcon; couleur: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-brand-line bg-white p-4 shadow-none">
      <div className="flex items-center justify-between">
        <p className="text-xs text-brand-muted">{label}</p>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${couleur}`}>
          <Icone className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="text-lg font-extrabold text-brand-ink">{valeur}</p>
    </div>
  );
}

/** Chiffres seuls pour wa.me — 225 + 9 chiffres = 0 initial perdu (numéro ivoirien à 10 chiffres), on le rétablit. */
function normaliserTelephone(telephone: string): string {
  return telephone.replace(/[^\d]/g, "").replace(/^225(\d{9})$/, "2250$1");
}

/**
 * Lien d'accès à l'espace client (connexion par téléphone) — le numéro est
 * préfiltré, le client n'a plus qu'à valider le code OTP reçu par WhatsApp.
 * Voir Ordi'Space_App_Mobile: FormulaireConnexion (lit ?telephone=).
 */
function lienEspaceClient(telephone: string): string {
  const base = process.env.NEXT_PUBLIC_CLIENT_APP_URL ?? "http://localhost:3000";

  return `${base}/connexion?telephone=${encodeURIComponent(telephone)}`;
}

function lienWhatsappInvitation(telephone: string, prenom: string | null): string {
  const message = `Bonjour ${prenom ?? ""}, voici votre lien pour accéder à votre espace OrdiSpace : ${lienEspaceClient(telephone)}`
    .replace(/\s+/g, " ")
    .trim();

  return `https://wa.me/${normaliserTelephone(telephone)}?text=${encodeURIComponent(message)}`;
}

type OptionFiltre = { value: string; label: string };

function FiltrePill({
  value,
  options,
  onChange,
  widthClass = "w-44",
}: {
  value: string;
  options: readonly OptionFiltre[];
  onChange: (v: string) => void;
  widthClass?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const conteneurRef = useRef<HTMLDivElement>(null);
  const libelleActuel = options.find((o) => o.value === value)?.label ?? value;

  useEffect(() => {
    if (!ouvert) return;
    function surClicExterieur(e: MouseEvent) {
      if (conteneurRef.current && !conteneurRef.current.contains(e.target as Node)) setOuvert(false);
    }
    document.addEventListener("mousedown", surClicExterieur);
    return () => document.removeEventListener("mousedown", surClicExterieur);
  }, [ouvert]);

  return (
    <div ref={conteneurRef} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-line bg-white px-4 text-xs font-semibold text-brand-ink"
      >
        {libelleActuel}
        <ChevronDownIcon className={`h-3.5 w-3.5 text-brand-muted transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>
      {ouvert ? (
        <div className={`absolute right-0 top-[calc(100%+6px)] z-30 ${widthClass} overflow-hidden rounded-2xl border border-brand-line bg-white p-1.5 shadow-xl`}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setOuvert(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                option.value === value ? "bg-blue-50 text-[color:var(--brand-blue-end)]" : "text-brand-ink hover:bg-[#F5F7FA]"
              }`}
            >
              {option.label}
              {option.value === value ? <CheckIcon className="h-4 w-4 shrink-0" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}


export function FicheClient({ id }: { id: string }) {
  const { token } = useAuth();
  const searchParams = useSearchParams();
  const ongletInitial = ONGLETS.find((o) => o === searchParams.get("onglet")) ?? "Activités";
  const [fiche, setFiche] = useState<FicheClientType | null | undefined>(undefined);
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtreActivite, setFiltreActivite] = useState<string>("Tout");

  const [notifOuverte, setNotifOuverte] = useState(false);
  const [contenuNotif, setContenuNotif] = useState("");
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [notifEnvoyee, setNotifEnvoyee] = useState(false);

  const [achatOuvert, setAchatOuvert] = useState(false);
  const [produitsVendables, setProduitsVendables] = useState<Produit[] | null>(null);
  const [produitChoisiId, setProduitChoisiId] = useState("");
  // Rechargé via GET /produits/{id} à chaque choix — fournisseur/prix fiables
  // (la liste GET /produits ne charge pas le fournisseur, voir ouvrirAchat()).
  const [produitChoisiDetail, setProduitChoisiDetail] = useState<Produit | null>(null);
  const [prixSaisi, setPrixSaisi] = useState("");
  const [quantiteAchat, setQuantiteAchat] = useState("1");
  // Uniquement nécessaires si le client n'a encore aucune adresse enregistrée.
  const [localites, setLocalites] = useState<Localite[] | null>(null);
  const [localiteId, setLocaliteId] = useState("");
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);
  // Initialisé directement depuis ?commande_creee=X (redirection après
  // création dans la modale "Nouveau client") — jamais en effet synchrone.
  const [commandeEnregistreeId, setCommandeEnregistreeId] = useState<number | null>(() => {
    const v = searchParams.get("commande_creee");
    return v ? Number(v) : null;
  });

  function rechargerFiche() {
    if (!token) return;
    apiFetch<FicheClientType>(`/admin/clients/${id}`, { token })
      .then(setFiche)
      .catch(() => setFiche(null));
  }

  useEffect(rechargerFiche, [token, id]);

  // Enchaînement direct après création d'un nouveau client (clients/liste) :
  // soit la commande a déjà été enregistrée dans la modale "Nouveau client"
  // (?commande_creee=X, déjà pris en compte à l'initialisation de l'état
  // ci-dessus — on efface juste la confirmation après quelques secondes),
  // soit l'admin a créé le client sans produit et on ouvre le panneau ici.
  useEffect(() => {
    if (commandeEnregistreeId) {
      const minuteur = setTimeout(() => setCommandeEnregistreeId(null), 4000);
      return () => clearTimeout(minuteur);
    }
    if (searchParams.get("ouvrir_achat") === "1") ouvrirAchat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function ouvrirAchat() {
    setErreur(null);
    setAchatOuvert(true);
    if (!produitsVendables && token) {
      apiFetch<Pagination<Produit>>("/produits?statut=valide&per_page=100", { token }).then((page) => {
        const liste = page.data.filter((p) => p.statut_produit === "valide" && p.type_livraison === "physique");
        setProduitsVendables(liste);
        if (liste[0]) choisirProduit(String(liste[0].id));
      });
    }
    if (!localites && token) {
      apiFetch<Localite[]>("/localites", { token })
        .then(setLocalites)
        .catch(() => setLocalites([]));
    }
  }

  /**
   * GET /produits/{id} (pas la liste ci-dessus, qui ne charge pas le
   * fournisseur) : fiabilise fournisseur + prix affichés une fois un
   * produit choisi, et préremplit le prix (modifiable — voir prixSaisi).
   */
  function choisirProduit(produitId: string) {
    setProduitChoisiId(produitId);
    setProduitChoisiDetail(null);
    if (!token) return;
    apiFetch<Produit>(`/produits/${produitId}`, { token }).then((p) => {
      setProduitChoisiDetail(p);
      setPrixSaisi(String(p.prix_vente ?? p.prix));
    });
  }

  /**
   * Enregistre une vente déjà effectuée (achat en boutique physique, avant
   * l'inscription du client sur l'appli) : crée la commande pour le compte
   * du client puis la passe directement à "livrée", ce qui déclenche la
   * génération de la garantie — même mécanisme que pour une vraie livraison
   * (Garantie::genererPourCommande, cf. Admin\CommandeController::changerStatut).
   */
  async function enregistrerAchat() {
    if (!token || !produitChoisiId || !fiche) return;

    setErreur(null);
    setEnregistrementEnCours(true);

    try {
      // Le client a déjà une adresse : on la réutilise. Sinon, la localité
      // choisie sert à en créer une à la volée (POST /clients/{id}/adresses,
      // déjà utilisé par le flux Commercial/Coordinateur) — plus de blocage.
      let adresseId = fiche.profil.adresses[0]?.id ?? null;

      if (!adresseId) {
        if (!localiteId) {
          setErreur("Choisissez une localité pour créer l'adresse de livraison.");
          return;
        }
        const adresse = await apiFetch<{ id: number }>(`/clients/${id}/adresses`, {
          method: "POST",
          token,
          body: { localite_id: Number(localiteId) },
        });
        adresseId = adresse.id;
      }

      const commande = await apiFetch<{ id: number }>("/commandes", {
        method: "POST",
        token,
        body: {
          client_id: Number(id),
          adresse_id: adresseId,
          lignes: [
            {
              produit_id: Number(produitChoisiId),
              quantite: Number(quantiteAchat) || 1,
              // Prix négocié par l'Admin — CommandeController::store() ne
              // l'honore que pour ce rôle (voir commentaire backend).
              prix_unitaire: prixSaisi ? Number(prixSaisi) : undefined,
            },
          ],
        },
      });

      await apiFetch(`/admin/commandes/${commande.id}/statut`, {
        method: "PATCH",
        token,
        body: { statut_commande: "livree" },
      });

      setAchatOuvert(false);
      setCommandeEnregistreeId(commande.id);
      setTimeout(() => setCommandeEnregistreeId(null), 4000);
      apiFetch<FicheClientType>(`/admin/clients/${id}`, { token }).then(setFiche);
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'enregistrer cet achat.");
    } finally {
      setEnregistrementEnCours(false);
    }
  }

  async function envoyerNotification() {
    if (!token || !contenuNotif.trim()) return;
    setEnvoiEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/clients/${id}/notifier`, { method: "POST", token, body: { contenu: contenuNotif.trim() } });
      setContenuNotif("");
      setNotifOuverte(false);
      setNotifEnvoyee(true);
      setTimeout(() => setNotifEnvoyee(false), 2500);
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'envoyer la notification.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  function copierLien() {
    navigator.clipboard?.writeText(window.location.href);
  }

  if (fiche === undefined) return <p className="text-sm text-brand-muted">Chargement…</p>;
  if (fiche === null) return <p className="text-sm text-brand-muted">Ce client est introuvable.</p>;

  const { profil, stats, badges } = fiche;
  const nomComplet = profil.user.prenom ? `${profil.user.prenom} ${profil.user.nom}` : profil.user.nom;
  const telephone = profil.user.telephone;

  return (
    <div className="relative flex flex-col gap-5">
      <div className="rounded-3xl bg-[#EEF4FF] p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <Link href="/clients/liste" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
              <ChevronLeftIcon className="h-5 w-5" />
            </Link>

            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-brand-muted">
              <UserAvatarIcon className="h-7 w-7" />
            </span>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-brand-ink">{nomComplet}</h1>
                {badges.garantie_active ? (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">Garantie Active</span>
                ) : null}
                {badges.segment ? (
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLE_SEGMENT_CLIENT[badges.segment]}`}>
                    {LIBELLE_SEGMENT_CLIENT[badges.segment]}
                  </span>
                ) : null}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-brand-muted">
                <span className="flex items-center gap-1.5">
                  <PhoneIcon className="h-3.5 w-3.5" />
                  {telephone ?? "—"}
                </span>
                <span className="flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5" />
                  Client depuis {clientDepuisLibelle(profil.date_inscription)}
                </span>
                {/* Message de bienvenue automatique (WhatsappBienvenueClient côté backend) ;
                    sinon le bouton WhatsApp ci-contre envoie le lien à la main. */}
                <span
                  className={`flex items-center gap-1.5 ${profil.bienvenue_whatsapp_envoye_le ? "text-emerald-600" : ""}`}
                  title={profil.bienvenue_whatsapp_envoye_le ? undefined : "Utilisez le bouton WhatsApp pour lui envoyer le lien."}
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" />
                  {profil.bienvenue_whatsapp_envoye_le
                    ? `Lien de l'app envoyé le ${new Date(profil.bienvenue_whatsapp_envoye_le).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })}`
                    : "Lien de l'app non envoyé"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex w-full items-center gap-2">
              <span className="shrink-0 text-xs font-medium text-brand-muted">Contact</span>
              <span className="h-px flex-1 bg-brand-line" />
              <SettingsIcon className="h-4 w-4 shrink-0 text-brand-muted" />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => (achatOuvert ? setAchatOuvert(false) : ouvrirAchat())}
                style={{ background: "linear-gradient(135deg, #4fa6fe 0%, #1d63e0 100%)" }}
                className="flex h-[33px] w-[150px] items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-white"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Enregistrer un achat
              </button>
              <button
                type="button"
                onClick={() => setNotifOuverte((v) => !v)}
                style={{ background: "linear-gradient(289.44deg, #FFA200 7.05%, #FF3801 92.85%)" }}
                className="flex h-[33px] w-[124px] items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-white"
              >
                <BellIcon className="h-3.5 w-3.5" />
                Notification
              </button>
              <a
                href={telephone ? lienWhatsappInvitation(telephone, profil.user.prenom) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!telephone}
                style={{ background: "linear-gradient(93.35deg, #36CE00 0%, #00D8A4 118.39%)" }}
                className={`flex h-[33px] w-[124px] items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-white ${!telephone ? "pointer-events-none opacity-40" : ""}`}
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                WhatsApp
              </a>
              <a
                href={telephone ? `tel:${telephone}` : undefined}
                aria-disabled={!telephone}
                style={{ background: "linear-gradient(270deg, #00BFFF 0%, #0077FF 100%)" }}
                className={`flex h-[33px] w-[124px] items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-white ${!telephone ? "pointer-events-none opacity-40" : ""}`}
              >
                <PhoneIcon className="h-3.5 w-3.5" />
                Appelle
              </a>
            </div>

            {notifOuverte ? (
              <div className="mt-1 w-72 rounded-2xl border border-brand-line bg-white p-3 shadow-lg">
                <textarea
                  value={contenuNotif}
                  onChange={(e) => setContenuNotif(e.target.value)}
                  placeholder="Message à envoyer au client…"
                  rows={3}
                  className="w-full rounded-xl border border-brand-line px-2.5 py-2 text-xs outline-none focus:border-[color:var(--brand-blue-end)]"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setNotifOuverte(false)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-muted">
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={envoyerNotification}
                    disabled={envoiEnCours || !contenuNotif.trim()}
                    className="rounded-full bg-brand-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {envoiEnCours ? "Envoi…" : "Envoyer"}
                  </button>
                </div>
              </div>
            ) : null}
            {notifEnvoyee ? <p className="text-[11px] font-medium text-emerald-600">Notification envoyée ✓</p> : null}

            {achatOuvert ? (
              <div className="mt-1 w-96 rounded-2xl border border-brand-line bg-white p-3 shadow-lg">
                <p className="mb-2 text-xs font-semibold text-brand-ink">
                  Enregistrer un achat déjà effectué (ex. vente en boutique)
                </p>
                {produitsVendables === null ? (
                  <p className="text-xs text-brand-muted">Chargement des produits…</p>
                ) : produitsVendables.length === 0 ? (
                  <p className="text-xs text-brand-muted">Aucun ordinateur disponible à la vente pour l&apos;instant.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <SelecteurProduitAchat produits={produitsVendables} valeur={produitChoisiId} onChange={choisirProduit} />

                    {produitChoisiDetail ? (
                      <p className="text-[11px] text-brand-muted">
                        Vendu par {produitChoisiDetail.fournisseur?.nom_entreprise ?? "Ordi'Space (direct)"}
                      </p>
                    ) : null}

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="1"
                        value={quantiteAchat}
                        onChange={(e) => setQuantiteAchat(e.target.value)}
                        placeholder="Quantité"
                        className="h-9 rounded-xl border border-brand-line px-2.5 text-xs outline-none focus:border-[color:var(--brand-blue-end)]"
                      />
                      <input
                        type="number"
                        min="0"
                        value={prixSaisi}
                        onChange={(e) => setPrixSaisi(e.target.value)}
                        placeholder="Prix (CFA)"
                        className="h-9 rounded-xl border border-brand-line px-2.5 text-xs outline-none focus:border-[color:var(--brand-blue-end)]"
                      />
                    </div>

                    {fiche && fiche.profil.adresses.length === 0 ? (
                      localites === null ? (
                        <p className="text-[11px] text-brand-muted">Chargement des localités…</p>
                      ) : (
                        <select
                          value={localiteId}
                          onChange={(e) => setLocaliteId(e.target.value)}
                          className="h-9 rounded-xl border border-brand-line px-2.5 text-xs text-brand-ink outline-none"
                        >
                          <option value="">Choisir la localité de livraison</option>
                          {localites.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.type === "commune_abidjan" ? `Abidjan, ${l.nom}` : l.nom}
                            </option>
                          ))}
                        </select>
                      )
                    ) : null}
                  </div>
                )}
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setAchatOuvert(false)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-muted">
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={enregistrerAchat}
                    disabled={
                      enregistrementEnCours ||
                      !produitChoisiId ||
                      !prixSaisi ||
                      (fiche?.profil.adresses.length === 0 && !localiteId)
                    }
                    className="rounded-full bg-brand-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {enregistrementEnCours ? "Enregistrement…" : "Enregistrer"}
                  </button>
                </div>
              </div>
            ) : null}
            {commandeEnregistreeId ? (
              <p className="text-[11px] font-medium text-emerald-600">
                Commande n°{commandeEnregistreeId} enregistrée ✓ — garantie activée
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-5 gap-3">
          <StatCarte label="Total Dépensé" valeur={`${formaterPrix(stats.total_depense)} FCFA`} icone={CashIcon} couleur="bg-orange-50 text-orange-500" />
          <StatCarte label="Commandes" valeur={String(stats.commandes)} icone={BagIcon} couleur="bg-blue-50 text-[color:var(--brand-blue-end)]" />
          <StatCarte label="Produits Achetés" valeur={String(stats.produits_achetes)} icone={BagIcon} couleur="bg-emerald-50 text-emerald-500" />
          <StatCarte label="Garanties Actives" valeur={String(stats.garanties_actives)} icone={ShieldCheckIcon} couleur="bg-emerald-50 text-emerald-500" />
          <StatCarte label="Interventions" valeur={String(stats.interventions)} icone={MaintenanceServiceIcon} couleur="bg-rose-50 text-rose-500" />
        </div>
      </div>

      {erreur ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{erreur}</p> : null}

      <div className="rounded-3xl border border-brand-line bg-white p-6 shadow-none">
        <div className="flex gap-2 overflow-x-auto pb-4">
          {ONGLETS.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOnglet(o)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                onglet === o ? "bg-gradient-brand-blue text-white" : "bg-[#EEF1F6] text-brand-muted"
              }`}
            >
              {o}
            </button>
          ))}
        </div>

        <div className="border-t border-brand-line pt-5">
          {onglet === "Activités" ? <OngletActivites fiche={fiche} filtre={filtreActivite} onFiltreChange={setFiltreActivite} /> : null}
          {onglet === "Commandes" ? <OngletCommandes fiche={fiche} /> : null}
          {onglet === "Panier" ? <OngletPanier fiche={fiche} /> : null}
          {onglet === "Maintenance" ? <OngletMaintenance fiche={fiche} /> : null}
          {onglet === "Privilèges" ? <OngletPrivileges fiche={fiche} /> : null}
          {onglet === "Garanties" ? <OngletGaranties fiche={fiche} token={token} onRafraichir={rechargerFiche} /> : null}
          {onglet === "Formation" ? <OngletFormation fiche={fiche} /> : null}
          {onglet === "Profil" ? <OngletProfil fiche={fiche} clientId={id} token={token} onRafraichir={rechargerFiche} /> : null}
        </div>
      </div>

      <button
        type="button"
        onClick={copierLien}
        title="Copier le lien de cette fiche"
        className="fixed bottom-8 right-8 flex h-12 w-12 items-center justify-center rounded-full bg-brand-ink text-white shadow-lg"
      >
        <ExternalLinkIcon className="h-5 w-5" />
      </button>
    </div>
  );
}

function VideEtat({ message }: { message: string }) {
  return <p className="py-10 text-center text-sm text-brand-muted">{message}</p>;
}

function BientotDisponible({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <XIcon className="h-5 w-5 text-brand-muted" />
      <p className="text-sm text-brand-muted">{message}</p>
    </div>
  );
}

function OngletActivites({
  fiche,
  filtre = "Tout",
  onFiltreChange,
}: {
  fiche: FicheClientType;
  filtre?: string;
  onFiltreChange: (v: string) => void;
}) {
  const activites = filtre === "Tout" ? fiche.activites : fiche.activites.filter((a) => a.categorie === filtre);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-brand-ink">Fil d&apos;activités</p>
        <div className="flex items-center gap-2">
          <FiltrePill value={filtre} options={CATEGORIES_ACTIVITE} onChange={onFiltreChange} />
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-muted">
            <SettingsIcon className="h-4 w-4" />
          </span>
        </div>
      </div>

      {fiche.activites.length === 0 ? (
        <VideEtat message="Aucune activité enregistrée pour l'instant — le suivi couvre les actions réalisées depuis la mise en service du journal (commandes, GarantiX, pannes, codes promo, formations)." />
      ) : activites.length === 0 ? (
        <VideEtat message={`Aucune activité dans la catégorie « ${filtre} ».`} />
      ) : (
      <div className="flex flex-col gap-3">
      {activites.map((activite, index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl border border-brand-line bg-white p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF1F6]">
            {activite.categorie === "Boutique" ? (
              <Image src="/images/icon-panier.png" alt="" width={20} height={20} />
            ) : activite.categorie === "GarantiX" ? (
              <ShieldCheckIcon className="h-5 w-5 text-[color:var(--brand-blue-end)]" />
            ) : activite.categorie === "Maintenance" ? (
              <MaintenanceServiceIcon className="h-5 w-5 text-orange-500" />
            ) : (
              <BagIcon className="h-5 w-5 text-brand-muted" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${BADGE_CATEGORIE_ACTIVITE[activite.categorie] ?? "bg-brand-muted text-white"}`}>
              {activite.categorie}
            </span>
            <p className="mt-1 text-sm text-brand-ink">{activite.description}</p>
          </div>
          <p className="shrink-0 text-right text-xs text-brand-muted">{formaterDateHeure(activite.date)}</p>
        </div>
      ))}
      </div>
      )}
    </div>
  );
}

function OngletCommandes({ fiche }: { fiche: FicheClientType }) {
  const [filtreStatut, setFiltreStatut] = useState("Tout");
  const [filtreGarantie, setFiltreGarantie] = useState("Tout");

  const lignes = fiche.commandes.flatMap((commande) => commande.lignes.map((ligne) => ({ commande, ligne })));

  const lignesFiltrees = lignes.filter(({ commande, ligne }) => {
    if (filtreStatut !== "Tout" && commande.statut_commande !== filtreStatut) return false;
    if (filtreGarantie === "sous_garantie" && (!ligne.garantie || !dureeRestanteLibelle(ligne.garantie.date_fin))) return false;
    if (filtreGarantie === "sans_garantie" && ligne.garantie && dureeRestanteLibelle(ligne.garantie.date_fin)) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-brand-ink">Liste des commandes</p>
        <div className="flex items-center gap-2">
          <FiltrePill value={filtreStatut} options={STATUTS_COMMANDE_FILTRE} onChange={setFiltreStatut} widthClass="w-52" />
          <FiltrePill value={filtreGarantie} options={GARANTIE_COMMANDE_FILTRE} onChange={setFiltreGarantie} />
        </div>
      </div>

      {fiche.commandes.length === 0 ? (
        <VideEtat message="Aucune commande pour ce client." />
      ) : lignesFiltrees.length === 0 ? (
        <VideEtat message="Aucune commande ne correspond à ces filtres." />
      ) : (
        <div className="flex flex-col gap-3">
          {lignesFiltrees.map(({ commande, ligne }) => {
            const dureeRestante = ligne.garantie ? dureeRestanteLibelle(ligne.garantie.date_fin) : null;

            return (
              <Link
                key={ligne.id}
                href={`/clients/commandes/${commande.id}`}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand-line bg-white p-4 transition-colors hover:border-[color:var(--brand-blue-end)]/40"
              >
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
                  <p className="mt-0.5 text-xs text-brand-muted">Quantité : {ligne.quantite}</p>
                </div>

                <div className="shrink-0">
                  <p className="mb-1 text-[11px] text-brand-muted">Prix d&apos;achat</p>
                  <span className="inline-block rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-600">
                    {formaterPrix(ligne.prix_unitaire)} CFA
                  </span>
                </div>

                <div className="shrink-0">
                  <p className="mb-1 text-[11px] text-brand-muted">Date</p>
                  <p className="text-xs font-semibold text-brand-ink">{formaterDate(commande.date_commande)}</p>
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
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OngletPanier({ fiche }: { fiche: FicheClientType }) {
  const lignes = fiche.profil.panier?.lignes ?? [];

  if (lignes.length === 0) {
    return <VideEtat message="Le panier de ce client est vide pour le moment." />;
  }

  const total = lignes.reduce((somme, l) => somme + parseFloat(l.produit.prix) * l.quantite, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        {lignes.map((ligne) => (
          <div key={ligne.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand-line bg-white p-4">
            <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EEF1F6]">
              {ligne.produit.images[0] ? (
                <Image src={ligne.produit.images[0].url_image} alt="" fill className="object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-brand-muted">
                  <ImagePlaceholderIcon className="h-6 w-6" />
                </span>
              )}
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-orange-500">
                <BagIcon className="h-3 w-3 text-white" />
              </span>
            </span>

            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate text-sm font-bold text-brand-ink">{ligne.produit.nom_produit}</p>
              <p className="mt-0.5 text-xs text-brand-muted">Quantité : {ligne.quantite}</p>
            </div>

            <div className="shrink-0">
              <p className="mb-1 text-[11px] text-brand-muted">Prix d&apos;achat</p>
              <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-[color:var(--brand-blue-end)]">
                {formaterPrix(parseFloat(ligne.produit.prix) * ligne.quantite)} CFA
              </span>
            </div>

            <div className="shrink-0">
              <p className="mb-1 text-[11px] text-brand-muted">Ajouté le</p>
              <span className="inline-block rounded-lg bg-[#EEF1F6] px-2.5 py-1 text-xs font-semibold text-brand-ink">
                {formaterDateHeure(ligne.created_at)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-brand-line bg-white p-4">
        <span className="text-sm font-bold text-brand-ink">Total</span>
        <span className="text-sm font-bold text-brand-ink">{formaterPrix(total)} CFA</span>
      </div>
    </div>
  );
}

function OngletMaintenance({ fiche }: { fiche: FicheClientType }) {
  const demandes = fiche.maintenance.demandes;
  if (demandes.length === 0) return <VideEtat message="Aucune déclaration de panne ni maintenance pour ce client." />;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-bold text-brand-ink">Historique de maintenance ({demandes.length})</p>

      <div className="flex flex-col gap-3">
        {demandes.map((demande) => (
          <div key={demande.id} className="rounded-2xl border border-brand-line bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-500">
                <MaintenanceServiceIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-brand-ink">{demande.description_probleme}</p>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLE_STATUT_DEMANDE_SAV[demande.statut_demande]}`}>
                    {LIBELLE_STATUT_DEMANDE_SAV[demande.statut_demande]}
                  </span>
                </div>
                {demande.garantie?.ligne_commande?.produit ? (
                  <p className="mt-0.5 text-xs text-brand-muted">Appareil : {demande.garantie.ligne_commande.produit.nom_produit}</p>
                ) : null}
                <p className="mt-0.5 text-xs text-brand-muted">{formaterDateHeure(demande.date_demande)}</p>
              </div>
            </div>

            {demande.rendez_vous.map((rdv) => (
              <div key={rdv.id} className="ml-14 mt-3 rounded-xl bg-[#EEF1F6] p-3 text-xs text-brand-ink">
                <p>
                  Rendez-vous : {formaterDateHeure(rdv.date_rdv)}
                  {rdv.lieu ? ` — ${rdv.lieu}` : ""}
                </p>
                <p className="mt-1 text-brand-muted">
                  Technicien : {rdv.technicien ? `${rdv.technicien.user.prenom ?? ""} ${rdv.technicien.user.nom}` : "Non assigné"}
                </p>
                {rdv.intervention ? (
                  <p className="mt-1 text-brand-muted">Intervention : {LIBELLE_STATUT_INTERVENTION[rdv.intervention.statut_intervention]}</p>
                ) : null}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function OngletPrivileges({ fiche }: { fiche: FicheClientType }) {
  const utilisations = fiche.privileges.utilisations;
  if (utilisations.length === 0) return <VideEtat message="Ce client n'a utilisé aucun privilège pour le moment." />;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-bold text-brand-ink">Privilèges utilisés ({utilisations.length})</p>

      <div className="flex flex-col gap-3">
        {utilisations.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-2xl border border-brand-line bg-white p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500">
              <TicketIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-brand-ink">{u.privilege.titre}</p>
              <p className="mt-0.5 text-xs text-brand-muted">
                {LIBELLE_TYPE_PRIVILEGE[u.privilege.type_privilege]} — {formaterDateHeure(u.date_utilisation)}
              </p>
            </div>
            <p className="shrink-0 text-sm font-bold text-emerald-600">-{formaterPrix(u.montant_remise)} CFA</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ImageProduitMini({ images }: { images?: { url_image: string }[] }) {
  return (
    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EEF1F6]">
      {images?.[0] ? (
        <Image src={images[0].url_image} alt="" fill className="object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-brand-muted">
          <ImagePlaceholderIcon className="h-5 w-5" />
        </span>
      )}
    </span>
  );
}

const LIBELLE_MODE_PAIEMENT_GARANTIX: Record<string, string> = {
  mobile_money: "Mobile Money",
  especes: "Espèces",
};

function OngletGaranties({
  fiche,
  token,
  onRafraichir,
}: {
  fiche: FicheClientType;
  token: string | null;
  onRafraichir: () => void;
}) {
  const { garanties, abonnements_garantix } = fiche.garanties;
  const [enCoursId, setEnCoursId] = useState<number | null>(null);
  const [erreurPaiement, setErreurPaiement] = useState<string | null>(null);

  const enAttente = abonnements_garantix.filter((a) => a.statut_paiement === "en_attente");

  async function confirmerPaiement(abonnement: AbonnementGarantixDetail) {
    if (!token) return;
    setErreurPaiement(null);
    setEnCoursId(abonnement.id);
    try {
      await apiFetch(`/garantix/abonnements/${abonnement.id}/confirmer-paiement`, { method: "PATCH", token });
      onRafraichir();
    } catch (e) {
      setErreurPaiement(e instanceof ApiRequestError ? e.message : "Impossible de confirmer ce paiement.");
    } finally {
      setEnCoursId(null);
    }
  }

  async function rejeterPaiement(abonnement: AbonnementGarantixDetail) {
    if (!token || !confirm("Rejeter cette demande d'activation GarantiX ?")) return;
    setErreurPaiement(null);
    setEnCoursId(abonnement.id);
    try {
      await apiFetch(`/garantix/abonnements/${abonnement.id}/rejeter-paiement`, { method: "PATCH", token });
      onRafraichir();
    } catch (e) {
      setErreurPaiement(e instanceof ApiRequestError ? e.message : "Impossible de rejeter cette demande.");
    } finally {
      setEnCoursId(null);
    }
  }

  if (garanties.length === 0 && abonnements_garantix.length === 0) {
    return <VideEtat message="Aucune garantie ni abonnement GarantiX pour ce client." />;
  }

  return (
    <div className="flex flex-col gap-5">
      {erreurPaiement ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{erreurPaiement}</p> : null}

      {enAttente.length > 0 ? (
        <div>
          <p className="mb-3 text-sm font-bold text-brand-ink">Demandes d&apos;activation en attente ({enAttente.length})</p>
          <div className="flex flex-col gap-3">
            {enAttente.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                {a.ligne_commande ? <ImageProduitMini images={a.ligne_commande.produit.images} /> : null}
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm font-bold text-brand-ink">{a.formule.libelle_complet}</p>
                  <p className="mt-0.5 text-xs text-brand-muted">
                    {a.ligne_commande?.produit.nom_produit ?? "—"} · Paiement déclaré : {LIBELLE_MODE_PAIEMENT_GARANTIX[a.mode_paiement] ?? a.mode_paiement}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => rejeterPaiement(a)}
                    disabled={enCoursId === a.id}
                    className="h-8 rounded-full bg-white px-3 text-xs font-semibold text-rose-600 shadow-sm disabled:opacity-50"
                  >
                    Rejeter
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmerPaiement(a)}
                    disabled={enCoursId === a.id}
                    className="h-8 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {enCoursId === a.id ? "…" : "Confirmer le paiement"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {garanties.length > 0 ? (
        <div>
          <p className="mb-3 text-sm font-bold text-brand-ink">Garantie de base ({garanties.length})</p>
          <div className="flex flex-col gap-3">
            {garanties.map((g) => {
              const dureeRestante = dureeRestanteLibelle(g.date_fin);

              return (
                <div key={g.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand-line bg-white p-4">
                  {g.ligne_commande ? <ImageProduitMini images={g.ligne_commande.produit.images} /> : null}
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate text-sm font-bold text-brand-ink">{g.ligne_commande?.produit.nom_produit ?? "—"}</p>
                    <p className="mt-0.5 text-xs text-brand-muted">
                      Du {formaterDate(g.date_debut)} au {formaterDate(g.date_fin)}
                    </p>
                  </div>
                  {dureeRestante ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <ShieldCheckIcon className="h-3 w-3" />
                      {dureeRestante} restants
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-brand-line px-2.5 py-1 text-[11px] font-semibold text-brand-muted">Expirée</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {abonnements_garantix.filter((a) => a.statut_paiement !== "en_attente").length > 0 ? (
        <div>
          <p className="mb-3 text-sm font-bold text-brand-ink">
            Abonnements GarantiX ({abonnements_garantix.filter((a) => a.statut_paiement !== "en_attente").length})
          </p>
          <div className="flex flex-col gap-3">
            {abonnements_garantix
              .filter((a) => a.statut_paiement !== "en_attente")
              .map((a) => {
                const actif = a.statut === "actif" && a.statut_paiement === "confirme";
                const libelleStatut = actif ? "Actif" : a.statut_paiement === "echoue" ? "Paiement rejeté" : a.statut;

                return (
                  <div key={a.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand-line bg-white p-4">
                    {a.ligne_commande ? <ImageProduitMini images={a.ligne_commande.produit.images} /> : null}
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="truncate text-sm font-bold text-brand-ink">{a.formule.libelle_complet}</p>
                      <p className="mt-0.5 text-xs text-brand-muted">
                        {a.ligne_commande?.produit.nom_produit ?? "—"} · {a.interventions_utilisees}/{a.formule.frequence_interventions} interventions utilisées
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        actif ? "bg-emerald-100 text-emerald-600" : "bg-brand-line text-brand-muted"
                      }`}
                    >
                      {libelleStatut}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function OngletFormation({ fiche }: { fiche: FicheClientType }) {
  const progressions = fiche.formations.progressions;

  if (progressions.length === 0) {
    return <BientotDisponible message="Ce client n'a consulté aucun tuto ou formation pour le moment." />;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-bold text-brand-ink">Formations suivies ({progressions.length})</p>

      <div className="flex flex-col gap-3">
        {progressions.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-brand-line bg-white p-4">
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-violet-50 text-violet-500">
              {p.tutoriel.image_couverture ? (
                <Image src={p.tutoriel.image_couverture} alt="" fill className="object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center">
                  <GraduationCapIcon className="h-6 w-6" />
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-brand-ink">{p.tutoriel.titre}</p>
              <p className="mt-0.5 text-xs text-brand-muted">
                {LIBELLE_TYPE_TUTORIEL[p.tutoriel.type]} — consulté le {formaterDateHeure(p.date_vue)}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                p.statut === "termine" ? "bg-emerald-100 text-emerald-600" : "bg-blue-50 text-[color:var(--brand-blue-end)]"
              }`}
            >
              {p.statut === "termine" ? "Terminé" : "Vu"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChampProfil({
  label,
  valeur,
  icone: Icone,
  couleur = "bg-[#EEF1F6] text-brand-muted",
}: {
  label: string;
  valeur: string;
  icone: typeof CashIcon;
  couleur?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-brand-line bg-white p-4 shadow-none">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${couleur}`}>
        <Icone className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-brand-muted">{label}</p>
        <p className="truncate text-sm font-semibold text-brand-ink">{valeur}</p>
      </div>
    </div>
  );
}

function OngletProfil({
  fiche,
  clientId,
  token,
  onRafraichir,
}: {
  fiche: FicheClientType;
  clientId: string;
  token: string | null;
  onRafraichir: () => void;
}) {
  const { profil } = fiche;
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const statut = profil.user.statut_compte;

  async function basculerStatut() {
    if (!token) return;
    const nouveauStatut = statut === "actif" ? "desactive" : "actif";
    if (nouveauStatut === "desactive" && !confirm("Désactiver ce compte client ? Il ne pourra plus se connecter.")) return;

    setEnCours(true);
    try {
      await apiFetch(`/admin/utilisateurs/${clientId}/statut`, { method: "PATCH", token, body: { statut_compte: nouveauStatut } });
      onRafraichir();
    } finally {
      setEnCours(false);
    }
  }

  /**
   * Suppression DÉFINITIVE (DELETE /admin/clients/{id}) : compte, accès et
   * toutes ses données (commandes, SAV, réclamations, garanties…). Avant, le
   * bouton ne faisait que passer le statut à "supprimé" et le client restait
   * dans la liste.
   */
  async function supprimer() {
    if (!token) return;
    if (
      !confirm(
        "Supprimer définitivement ce client ?\n\nSon compte, ses accès et toutes ses données (commandes, SAV, réclamations, garanties…) seront effacés. Cette action est irréversible."
      )
    )
      return;

    setEnCours(true);
    try {
      await apiFetch(`/admin/clients/${clientId}`, { method: "DELETE", token });
      router.replace("/clients/liste");
    } catch (e) {
      alert(e instanceof ApiRequestError ? e.message : "Impossible de supprimer ce client, réessaie.");
      setEnCours(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-brand-muted">Informations personnelles</p>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLE_STATUT_COMPTE[statut]}`}>
              {LIBELLE_STATUT_COMPTE[statut]}
            </span>
            {statut !== "supprime" ? (
              <button
                type="button"
                onClick={basculerStatut}
                disabled={enCours}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold disabled:opacity-50 ${
                  statut === "actif" ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                }`}
              >
                {statut === "actif" ? "Désactiver" : "Réactiver"}
              </button>
            ) : null}
            {/* Aussi pour les comptes marqués "supprimé" par l'ancien bouton, restés dans la liste. */}
            <button
              type="button"
              onClick={supprimer}
              disabled={enCours}
              className="flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              <TrashIcon className="h-3 w-3" />
              Supprimer
            </button>
          </div>
        </div>
        <ChampProfil
          label="Nom complet"
          valeur={profil.user.prenom ? `${profil.user.prenom} ${profil.user.nom}` : profil.user.nom}
          icone={UserAvatarIcon}
          couleur="bg-blue-50 text-[color:var(--brand-blue-end)]"
        />
        <ChampProfil label="Email" valeur={profil.user.email ?? "—"} icone={MailIcon} couleur="bg-violet-50 text-violet-500" />
        <ChampProfil label="Téléphone" valeur={profil.user.telephone ?? "—"} icone={PhoneIcon} couleur="bg-emerald-50 text-emerald-500" />
        <ChampProfil label="Membre depuis" valeur={formaterDate(profil.date_inscription)} icone={CalendarIcon} couleur="bg-orange-50 text-orange-500" />
        <ChampProfil label="Code de parrainage" valeur={profil.code_parrainage} icone={TicketIcon} couleur="bg-rose-50 text-rose-500" />
        <ChampProfil label="Solde portefeuille" valeur={`${formaterPrix(profil.solde_portefeuille)} CFA`} icone={CashIcon} couleur="bg-amber-50 text-amber-600" />
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-xs font-bold uppercase text-brand-muted">Adresses ({profil.adresses.length})</p>
        {profil.adresses.length === 0 ? (
          <VideEtat message="Aucune adresse enregistrée." />
        ) : (
          profil.adresses.map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-brand-line bg-white p-4 shadow-none">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-500">
                <HomeIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                {a.libelle ? <p className="text-xs font-semibold text-brand-ink">{a.libelle}</p> : null}
                <p className="truncate text-sm text-brand-muted">
                  {a.rue}, {a.ville}, {a.pays}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
