"use client";

import { useRef, useState } from "react";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { Listbox } from "@/components/Listbox";
import { UserAvatarIcon, XIcon } from "@/components/icons";
import {
  COMMISSION_COMMERCIAL_INDEPENDANT_DEFAUT,
  COMMISSION_COMMERCIAL_INTERNE,
  formaterPrix,
  LIBELLE_CATEGORIE_COMMERCIAL,
  type CategorieCommercial,
} from "@/lib/types";

const CHAMP = "h-11 rounded-xl border border-brand-line px-3 text-sm";

const OPTIONS_VEHICULE = [
  { value: "", label: "Non renseigné" },
  { value: "moto", label: "Moto" },
  { value: "voiture", label: "Voiture" },
  { value: "tricycle", label: "Tricycle" },
  { value: "velo", label: "Vélo" },
];

const LIBELLE_ROLE: Record<Role, string> = {
  coordinateur: "coordinateur",
  fournisseur: "fournisseur",
  livreur: "livreur",
  commercial: "commercial",
  technicien_maintenance: "technicien",
  revendeur: "revendeur",
  recruteur: "recruteur",
};

type Role = "coordinateur" | "fournisseur" | "livreur" | "commercial" | "technicien_maintenance" | "revendeur" | "recruteur";

/**
 * Création manuelle d'un Coordinateur/Fournisseur/Livreur/Commercial/
 * Technicien par l'Admin — même principe que "Nouveau client"
 * (ModaleNouveauClient dans clients/liste), mais POST /admin/utilisateurs
 * (UtilisateurController::provisionner()). Coordinateur n'a pas de connexion
 * par téléphone/OTP ; Fournisseur/Livreur/Commercial ont leur propre
 * auto-inscription mais l'admin peut aussi en créer un directement — un mot
 * de passe est donc exigé pour ces rôles. Le Technicien est l'exception :
 * app Maintenancier = téléphone+OTP uniquement, donc ni e-mail ni mot de
 * passe ici, téléphone obligatoire à la place. Même règle pour le
 * Commercial (entité interne : son compte n'est créé que par l'Admin, avec
 * son numéro), qui doit en plus être classé interne ou indépendant — ce
 * choix fixe sa commission. CRUD complet côté admin, comme pour un client.
 */
export function ModaleProvisionnerUtilisateur({
  role,
  token,
  onClose,
  onCree,
}: {
  role: Role;
  token: string;
  onClose: () => void;
  onCree: (utilisateurId: number) => void;
}) {
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [nomEntreprise, setNomEntreprise] = useState("");
  const [typeVehicule, setTypeVehicule] = useState("");
  const [zoneCouverture, setZoneCouverture] = useState("");
  const [localisation, setLocalisation] = useState("");
  const [specialite, setSpecialite] = useState("");
  const [ville, setVille] = useState("");
  const [categorie, setCategorie] = useState<CategorieCommercial | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [apercuPhoto, setApercuPhoto] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const inputPhotoRef = useRef<HTMLInputElement>(null);

  // Technicien et Commercial : connexion par téléphone+OTP uniquement, ni
  // e-mail ni mot de passe — téléphone exigé à la place.
  const estTechnicien = role === "technicien_maintenance";
  // Revendeur et Recruteur aussi : ils se connectent avec leur numéro WhatsApp + code.
  const parTelephone = estTechnicien || role === "commercial" || role === "revendeur" || role === "recruteur";
  const pretAEnvoyer = Boolean(
    nom.trim() &&
      (parTelephone ? telephone.trim() : email.trim() && motDePasse.trim()) &&
      (!estTechnicien || specialite.trim()) &&
      (role !== "commercial" || categorie) &&
      (role !== "fournisseur" || nomEntreprise.trim())
  );

  // Aperçu en data: URL (FileReader), pas un object URL "blob:" — la CSP de
  // l'app (next.config.ts) n'autorise que 'self'/data: en img-src.
  function choisirPhoto(fichier: File | undefined) {
    if (!fichier) return;
    setPhoto(fichier);
    const lecteur = new FileReader();
    lecteur.onload = () => setApercuPhoto(typeof lecteur.result === "string" ? lecteur.result : null);
    lecteur.readAsDataURL(fichier);
  }

  async function creer() {
    setErreur(null);
    setEnCours(true);
    try {
      const champs: Record<string, string | null> = {
        nom,
        prenom: prenom || null,
        email: parTelephone ? null : email,
        telephone: telephone || null,
        password: parTelephone ? null : motDePasse,
        type_utilisateur: role,
        ...(role === "fournisseur" ? { nom_entreprise: nomEntreprise } : {}),
        ...(role === "livreur" ? { type_vehicule: typeVehicule || null, zone_couverture: zoneCouverture || null } : {}),
        ...(role === "commercial"
          ? { categorie_commercial: categorie, nom_entreprise: nomEntreprise || null, localisation: localisation || null }
          : {}),
        ...(estTechnicien ? { specialite } : {}),
        ...(role === "recruteur" ? { ville: ville || null } : {}),
      };

      let body: unknown = champs;
      if (photo) {
        const formData = new FormData();
        for (const [cle, valeur] of Object.entries(champs)) {
          if (valeur !== null) formData.append(cle, valeur);
        }
        formData.append("photo", photo);
        body = formData;
      }

      const utilisateur = await apiFetch<{ id: number }>("/admin/utilisateurs", { method: "POST", token, body });
      onCree(utilisateur.id);
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : `Impossible de créer ce ${LIBELLE_ROLE[role]}.`);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-ink">Nouveau {LIBELLE_ROLE[role]}</h2>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-muted">
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs text-brand-muted">
          {parTelephone
            ? `Compte créé directement par l'équipe — le ${LIBELLE_ROLE[role]} se connectera avec ce numéro + code reçu sur WhatsApp, aucun mot de passe.`
            : `Compte créé directement par l'équipe — ${LIBELLE_ROLE[role]} pourra se connecter avec cet e-mail et ce mot de passe.`}
        </p>

        {erreur ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{erreur}</p> : null}

        <div className="mt-4 flex justify-center">
          {/* overflow-hidden ne s'applique qu'au cercle intérieur (photo) :
              posé directement sur le bouton, il rognait aussi le badge "+". */}
          <button
            type="button"
            onClick={() => inputPhotoRef.current?.click()}
            className="relative flex h-16 w-16 items-center justify-center"
            aria-label="Ajouter une photo de profil"
          >
            <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[#EEF1F6] text-brand-muted">
              {apercuPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:), non pris en charge par next/image
                <img src={apercuPhoto} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserAvatarIcon className="h-7 w-7" />
              )}
            </span>
            <span className="bg-gradient-brand-blue absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full text-white ring-2 ring-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="h-2.5 w-2.5">
                <path d="M12 6v12M6 12h12" />
              </svg>
            </span>
          </button>
          <input ref={inputPhotoRef} type="file" accept="image/*" className="hidden" onChange={(e) => choisirPhoto(e.target.files?.[0])} />
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom" className={CHAMP} />
            <input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Prénom (optionnel)" className={CHAMP} />
          </div>
          {parTelephone ? null : <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" className={CHAMP} />}
          <input
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            placeholder={parTelephone ? "Téléphone (WhatsApp, obligatoire)" : "Téléphone (optionnel)"}
            className={CHAMP}
          />
          {parTelephone ? null : (
            <input
              type="password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              placeholder="Mot de passe (8 car. min, majuscule, minuscule et chiffre)"
              className={CHAMP}
            />
          )}

          {estTechnicien ? (
            <input value={specialite} onChange={(e) => setSpecialite(e.target.value)} placeholder="Spécialité (ex. Matériel, Réseau…)" className={CHAMP} />
          ) : null}

          {role === "recruteur" ? (
            <input value={ville} onChange={(e) => setVille(e.target.value)} placeholder="Ville d'activité (optionnel)" className={CHAMP} />
          ) : null}

          {role === "fournisseur" ? (
            <input value={nomEntreprise} onChange={(e) => setNomEntreprise(e.target.value)} placeholder="Nom de l'entreprise" className={CHAMP} />
          ) : null}

          {role === "livreur" ? (
            <>
              <Listbox value={typeVehicule} onChange={setTypeVehicule} options={OPTIONS_VEHICULE} placeholder="Type de véhicule (optionnel)" />
              <input value={zoneCouverture} onChange={(e) => setZoneCouverture(e.target.value)} placeholder="Zone couverte (optionnel)" className={CHAMP} />
            </>
          ) : null}

          {role === "commercial" ? (
            <>
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-brand-muted">Type de commercial</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["interne", `${formaterPrix(COMMISSION_COMMERCIAL_INTERNE)} CFA par produit vendu`],
                      ["independant", `${formaterPrix(COMMISSION_COMMERCIAL_INDEPENDANT_DEFAUT)} CFA par défaut, réglable par produit`],
                    ] as const
                  ).map(([valeur, commission]) => (
                    <button
                      key={valeur}
                      type="button"
                      onClick={() => setCategorie(valeur)}
                      aria-pressed={categorie === valeur}
                      className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left ${
                        categorie === valeur ? "border-brand-blue-end bg-blue-50" : "border-brand-line"
                      }`}
                    >
                      <span className="text-sm font-semibold text-brand-ink">{LIBELLE_CATEGORIE_COMMERCIAL[valeur]}</span>
                      <span className="text-[11px] text-brand-muted">{commission}</span>
                    </button>
                  ))}
                </div>
              </div>
              <input value={nomEntreprise} onChange={(e) => setNomEntreprise(e.target.value)} placeholder="Nom de l'entreprise (optionnel)" className={CHAMP} />
              <input value={localisation} onChange={(e) => setLocalisation(e.target.value)} placeholder="Localisation (optionnel)" className={CHAMP} />
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={creer}
          disabled={enCours || !pretAEnvoyer}
          className="bg-gradient-brand-blue mt-5 flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-white disabled:opacity-50"
        >
          {enCours ? "Création…" : `Créer le ${LIBELLE_ROLE[role]}`}
        </button>
      </div>
    </div>
  );
}
