"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { API_COMPTA, aujourdhui, moisCourant, nomMois, type ChargeFixe, type Compte, type PartAPayer, type Reglages } from "@/lib/compta-saisies";
import { F, Formulaire, Panneau } from "./cpt";

type Base = { token: string; reglages: Reglages | null; onFermer: () => void; onFait: () => void };

const num = (v: string) => Number(String(v).replace(/\s/g, "").replace(",", "."));

function ChoixCompte({ comptes, valeur, onChange, libelle = "Compte utilisé", vide = "Non précisé" }: { comptes: Compte[]; valeur: string; onChange: (v: string) => void; libelle?: string; vide?: string }) {
  return (
    <label>
      {libelle}
      <select value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">{vide}</option>
        {comptes.filter((c) => c.actif).map((c) => (
          <option key={c.id} value={c.id}>
            {c.nom}
          </option>
        ))}
      </select>
    </label>
  );
}

function Montant({ valeur, onChange, libelle = "Montant (FCFA)", max }: { valeur: string; onChange: (v: string) => void; libelle?: string; max?: number }) {
  return (
    <label>
      {libelle}
      <input inputMode="numeric" required value={valeur} onChange={(e) => onChange(e.target.value.replace(/[^\d\s.,]/g, ""))} placeholder="0" />
      {max !== undefined ? <span style={{ fontWeight: 400 }}>Au plus {F(max)}</span> : null}
    </label>
  );
}

function Liste({ id, options }: { id: string; options: string[] }) {
  return (
    <datalist id={id}>
      {options.map((o) => (
        <option key={o} value={o} />
      ))}
    </datalist>
  );
}

// ------------------------------------------------------------------ dépense
export function FormDepense({ token, reglages, onFermer, onFait }: Base) {
  const [type, setType] = useState("");
  const [libelle, setLibelle] = useState("");
  const [auteur, setAuteur] = useState("");
  const [date, setDate] = useState(aujourdhui());
  const [montant, setMontant] = useState("");
  const [compte, setCompte] = useState("");
  const [recu, setRecu] = useState<File | null>(null);
  return (
    <Panneau titre="Noter une dépense" aide="Une charge variable : transport, carburant, fournitures… La photo du reçu est facultative." onFermer={onFermer}>
      <Formulaire
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          const fd = new FormData();
          fd.append("nature", "depense");
          fd.append("type", type);
          if (libelle) fd.append("libelle", libelle);
          if (auteur) fd.append("auteur", auteur);
          fd.append("date_operation", date);
          fd.append("montant", String(num(montant)));
          if (compte) fd.append("compte_id", compte);
          if (recu) fd.append("recu", recu);
          await apiFetch(`${API_COMPTA}/operations`, { method: "POST", body: fd, token });
          onFait();
        }}
      >
        <label>
          Type de dépense
          <input list="types-depense" required value={type} onChange={(e) => setType(e.target.value)} placeholder="Choisir ou écrire un nouveau type" />
          <Liste id="types-depense" options={reglages?.types_depense ?? []} />
        </label>
        <label>
          Détail (facultatif)
          <input value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Ex. : taxi pour livrer à Cocody" />
        </label>
        <div className="deux">
          <label>
            Qui a dépensé
            <input value={auteur} onChange={(e) => setAuteur(e.target.value)} placeholder="Nom" />
          </label>
          <label>
            Date
            <input type="date" required value={date} max={aujourdhui()} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <div className="deux">
          <Montant valeur={montant} onChange={setMontant} />
          <ChoixCompte comptes={reglages?.comptes ?? []} valeur={compte} onChange={setCompte} />
        </div>
        <label>
          Photo du reçu (facultatif)
          <input type="file" accept="image/*" capture="environment" onChange={(e) => setRecu(e.target.files?.[0] ?? null)} />
        </label>
      </Formulaire>
    </Panneau>
  );
}

// ------------------------------------------------------- vérifier mon argent
export function FormVerifier({ token, reglages, onFermer, onFait, attendu }: Base & { attendu: number }) {
  const comptes = (reglages?.comptes ?? []).filter((c) => c.actif);
  const [valeurs, setValeurs] = useState<Record<number, string>>({});
  const [note, setNote] = useState("");
  const total = comptes.reduce((s, c) => s + (num(valeurs[c.id] ?? "0") || 0), 0);
  const ecart = total - attendu;
  return (
    <Panneau titre="Vérifier mon argent" aide="Écrivez l'argent compté sur chaque compte (sans le montant sécurisé). L'application compare avec ce qu'on devrait avoir." onFermer={onFermer}>
      <Formulaire
        libelleOk="Enregistrer le comptage"
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/verifications`, {
            method: "POST",
            token,
            body: { lignes: comptes.map((c) => ({ compte_id: c.id, montant: num(valeurs[c.id] ?? "0") || 0 })), note: note || null },
          });
          onFait();
        }}
      >
        <div className="deux">
          {comptes.map((c) => (
            <label key={c.id}>
              {c.nom}
              <input inputMode="numeric" value={valeurs[c.id] ?? ""} placeholder="0" onChange={(e) => setValeurs({ ...valeurs, [c.id]: e.target.value.replace(/[^\d\s.,]/g, "") })} />
            </label>
          ))}
        </div>
        <div className="note b">
          Compté : <b>{F(total)}</b> · On devrait avoir : <b>{F(attendu)}</b>
          <br />
          {Math.abs(ecart) < 1 ? (
            <b style={{ color: "#0a8a5f" }}>Tout est juste.</b>
          ) : ecart < 0 ? (
            <b style={{ color: "#c01f3c" }}>Il manque {F(-ecart)}.</b>
          ) : (
            <b style={{ color: "#d06a00" }}>Il y a {F(ecart)} en trop.</b>
          )}
        </div>
        <label>
          Note (facultatif)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : caisse du samedi" />
        </label>
      </Formulaire>
    </Panneau>
  );
}

// ---------------------------------------------------------- sécuriser
export function FormSecuriser({ token, onFermer, onFait, disponible, securise }: Base & { disponible: number; securise: number }) {
  const [sens, setSens] = useState<-1 | 1>(-1);
  const [montant, setMontant] = useState("");
  return (
    <Panneau titre="Sécuriser un montant" aide="L'argent sécurisé quitte l'argent disponible, mais ce n'est pas une dépense : il reste dans « Tout ce qu'on a »." onFermer={onFermer}>
      <Formulaire
        onAnnuler={onFermer}
        libelleOk={sens === -1 ? "Sécuriser" : "Libérer"}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/operations`, { method: "POST", token, body: { nature: "securise", sens, montant: num(montant), date_operation: aujourdhui() } });
          onFait();
        }}
      >
        <div className="deux">
          <label className="case">
            <input type="radio" checked={sens === -1} onChange={() => setSens(-1)} /> Mettre de côté
          </label>
          <label className="case">
            <input type="radio" checked={sens === 1} onChange={() => setSens(1)} disabled={securise <= 0} /> Libérer
          </label>
        </div>
        <Montant valeur={montant} onChange={setMontant} max={sens === -1 ? Math.max(0, disponible) : securise} />
      </Formulaire>
    </Panneau>
  );
}

// ------------------------------------------------------------ charge fixe
export function FormCharge({ token, reglages, onFermer, onFait, charge }: Base & { charge?: ChargeFixe | null }) {
  const [v, setV] = useState({
    libelle: charge?.libelle ?? "",
    type: charge?.type ?? "",
    montant: charge ? String(charge.montant) : "",
    beneficiaire: charge?.beneficiaire ?? "",
    jour_paiement: charge?.jour_paiement ? String(charge.jour_paiement) : "",
    salaire: charge?.salaire ?? false,
    debut: charge?.debut?.slice(0, 10) ?? `${moisCourant()}-01`,
    fin: charge?.fin?.slice(0, 10) ?? "",
  });
  const maj = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  return (
    <Panneau titre={charge ? "Modifier la charge fixe" : "Ajouter une charge fixe"} aide="Payée chaque mois. Elle compte dans le résultat au prorata des jours passés." onFermer={onFermer}>
      <Formulaire
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          const body = { ...v, montant: num(v.montant), jour_paiement: v.jour_paiement ? Number(v.jour_paiement) : null, fin: v.fin || null, type: v.type || null };
          await apiFetch(`${API_COMPTA}/charges${charge ? `/${charge.id}` : ""}`, { method: charge ? "PUT" : "POST", token, body });
          onFait();
        }}
      >
        <label>
          Nom
          <input required value={v.libelle} onChange={maj("libelle")} placeholder="Ex. : Loyer du dépôt" />
        </label>
        <div className="deux">
          <label>
            Type
            <input list="types-charge" value={v.type} onChange={maj("type")} placeholder="Choisir ou écrire" />
            <Liste id="types-charge" options={reglages?.types_charge ?? []} />
          </label>
          <Montant valeur={v.montant} onChange={(m) => setV({ ...v, montant: m })} libelle="Montant par mois (FCFA)" />
        </div>
        <div className="deux">
          <label>
            Payé à
            <input value={v.beneficiaire} onChange={maj("beneficiaire")} placeholder="Personne ou entreprise" />
          </label>
          <label>
            Jour de paiement
            <input type="number" min={1} max={31} value={v.jour_paiement} onChange={maj("jour_paiement")} placeholder="Ex. : 5" />
          </label>
        </div>
        <div className="deux">
          <label>
            Depuis le
            <input type="date" required value={v.debut} onChange={maj("debut")} />
          </label>
          <label>
            Jusqu&apos;au (facultatif)
            <input type="date" value={v.fin} onChange={maj("fin")} />
          </label>
        </div>
        <label className="case">
          <input type="checkbox" checked={v.salaire} onChange={maj("salaire")} /> C&apos;est un salaire (on peut donner des avances)
        </label>
      </Formulaire>
    </Panneau>
  );
}

/** « Pas encore payé » → « Payé », ou avance sur le salaire du mois. */
export function FormPayerCharge({ token, reglages, onFermer, onFait, charge, periode, avance }: Base & { charge: { id: number; libelle: string; reste: number; salaire?: boolean }; periode: string; avance: boolean }) {
  const [montant, setMontant] = useState(avance ? "" : String(charge.reste));
  const [compte, setCompte] = useState("");
  const [date, setDate] = useState(aujourdhui());
  return (
    <Panneau
      titre={avance ? `Donner une avance — ${charge.libelle}` : `Payer — ${charge.libelle}`}
      aide={avance ? `L'avance est enlevée du salaire de ${nomMois(periode)} : elle n'est pas comptée deux fois.` : `Reste à payer pour ${nomMois(periode)} : ${F(charge.reste)}.`}
      onFermer={onFermer}
    >
      <Formulaire
        libelleOk={avance ? "Donner l'avance" : "Marquer payé"}
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/charges/${charge.id}/payer`, { method: "POST", token, body: { periode, avance, montant: num(montant), compte_id: compte || null, date_operation: date } });
          onFait();
        }}
      >
        <div className="deux">
          <Montant valeur={montant} onChange={setMontant} max={charge.reste} />
          <label>
            Date
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <ChoixCompte comptes={reglages?.comptes ?? []} valeur={compte} onChange={setCompte} />
      </Formulaire>
    </Panneau>
  );
}

// ------------------------------------------------------- somme à payer
export function FormDette({ token, reglages, onFermer, onFait }: Base) {
  const [v, setV] = useState({ libelle: "", type: "", beneficiaire: "", montant: "", date_dette: aujourdhui(), echeance: "", note: "" });
  const maj = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <Panneau titre="Ajouter une somme à payer" aide="Une somme qu'on doit encore payer (réparation, facture, emprunt…). Elle comptera comme charge quand elle sera payée." onFermer={onFermer}>
      <Formulaire
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/dettes`, { method: "POST", token, body: { ...v, montant: num(v.montant), echeance: v.echeance || null, type: v.type || null, note: v.note || null } });
          onFait();
        }}
      >
        <label>
          Quoi
          <input required value={v.libelle} onChange={maj("libelle")} placeholder="Ex. : Réparation de la moto" />
        </label>
        <div className="deux">
          <label>
            À qui
            <input value={v.beneficiaire} onChange={maj("beneficiaire")} />
          </label>
          <label>
            Type
            <input list="types-dette" value={v.type} onChange={maj("type")} />
            <Liste id="types-dette" options={reglages?.types_dette ?? []} />
          </label>
        </div>
        <div className="deux">
          <Montant valeur={v.montant} onChange={(m) => setV({ ...v, montant: m })} />
          <label>
            À payer avant le (facultatif)
            <input type="date" value={v.echeance} onChange={maj("echeance")} />
          </label>
        </div>
      </Formulaire>
    </Panneau>
  );
}

/** Marquer payé une ou plusieurs parts (commissions, livraisons) ou une somme à payer. */
export function FormMarquerPaye({ token, reglages, onFermer, onFait, parts, dette }: Base & { parts?: PartAPayer[]; dette?: { id: number; libelle: string; reste: number } }) {
  const total = parts ? parts.reduce((s, p) => s + p.montant, 0) : (dette?.reste ?? 0);
  const [montant, setMontant] = useState(String(total));
  const [compte, setCompte] = useState("");
  const [garde, setGarde] = useState(false);
  const qui = parts?.[0]?.beneficiaire;
  return (
    <Panneau
      titre={parts ? (parts.length > 1 ? `Tout payer — ${qui}` : `Marquer payé — ${qui}`) : `Payer — ${dette?.libelle}`}
      aide={parts ? `${parts.length} part${parts.length > 1 ? "s" : ""} · ${F(total)}` : `Reste à payer : ${F(total)}`}
      onFermer={onFermer}
    >
      <Formulaire
        libelleOk="Marquer payé"
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/a-payer/marquer`, {
            method: "POST",
            token,
            body: parts ? { parts, compte_id: compte || null, deja_garde: garde } : { dette_id: dette?.id, montant: num(montant), compte_id: compte || null },
          });
          onFait();
        }}
      >
        {dette ? <Montant valeur={montant} onChange={setMontant} max={total} /> : null}
        {parts ? (
          <label className="case">
            <input type="checkbox" checked={garde} onChange={(e) => setGarde(e.target.checked)} /> Le point relais ou le livreur a déjà gardé sa part
          </label>
        ) : null}
        {!garde ? <ChoixCompte comptes={reglages?.comptes ?? []} valeur={compte} onChange={setCompte} libelle="Payé depuis" /> : null}
      </Formulaire>
    </Panneau>
  );
}

// --------------------------------------------------------- investissement
export function FormInvestissement({ token, reglages, onFermer, onFait }: Base) {
  const [v, setV] = useState({ type: "", libelle: "", quantite: "", montant: "", date_investissement: aujourdhui(), stock_produit_id: "", date_retour_prevue: "", compte_id: "", note: "" });
  const maj = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <Panneau titre="Ajouter un investissement" aide="L'argent mis dans des produits, des sacs, des cartons ou autre chose. Les arrivages du stock sont ajoutés tout seuls." onFermer={onFermer}>
      <Formulaire
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/investissements`, {
            method: "POST",
            token,
            body: {
              ...v,
              montant: num(v.montant),
              quantite: v.quantite ? Number(v.quantite) : null,
              stock_produit_id: v.stock_produit_id ? Number(v.stock_produit_id) : null,
              date_retour_prevue: v.date_retour_prevue || null,
              compte_id: v.compte_id || null,
              note: v.note || null,
            },
          });
          onFait();
        }}
      >
        <div className="deux">
          <label>
            Type
            <input list="types-inv" required value={v.type} onChange={maj("type")} placeholder="Choisir ou écrire un nouveau type" />
            <Liste id="types-inv" options={reglages?.types_investissement ?? []} />
          </label>
          <label>
            Nom
            <input required value={v.libelle} onChange={maj("libelle")} placeholder="Ex. : 200 sacs Ordi'Space" />
          </label>
        </div>
        <div className="deux">
          <Montant valeur={v.montant} onChange={(m) => setV({ ...v, montant: m })} />
          <label>
            Quantité (facultatif)
            <input type="number" min={1} value={v.quantite} onChange={maj("quantite")} />
          </label>
        </div>
        <label>
          Relier à un produit du stock (facultatif)
          <select value={v.stock_produit_id} onChange={maj("stock_produit_id")}>
            <option value="">Aucun</option>
            {(reglages?.produits_stock ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </select>
        </label>
        <div className="deux">
          <label>
            Date
            <input type="date" required value={v.date_investissement} onChange={maj("date_investissement")} />
          </label>
          <label>
            Retour prévu le (facultatif)
            <input type="date" value={v.date_retour_prevue} onChange={maj("date_retour_prevue")} />
          </label>
        </div>
        <ChoixCompte comptes={reglages?.comptes ?? []} valeur={v.compte_id} onChange={(c) => setV({ ...v, compte_id: c })} libelle="Payé depuis" />
      </Formulaire>
    </Panneau>
  );
}

export function FormMouvementInvestissement({ token, reglages, onFermer, onFait, investissement, sorte }: Base & { investissement: { id: number | string; libelle: string; en_cours: number }; sorte: "retour" | "perte" }) {
  const [montant, setMontant] = useState("");
  const [compte, setCompte] = useState("");
  return (
    <Panneau
      titre={sorte === "retour" ? `Argent revenu — ${investissement.libelle}` : `Déclarer une perte — ${investissement.libelle}`}
      aide={sorte === "perte" ? "La perte est enlevée de ce qu'on a gagné." : "L'argent obtenu grâce à cet investissement."}
      onFermer={onFermer}
    >
      <Formulaire
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/investissements/${investissement.id}/mouvement`, { method: "POST", token, body: { sorte, montant: num(montant), compte_id: compte || null } });
          onFait();
        }}
      >
        <Montant valeur={montant} onChange={setMontant} max={sorte === "perte" ? investissement.en_cours : undefined} />
        {sorte === "retour" ? <ChoixCompte comptes={reglages?.comptes ?? []} valeur={compte} onChange={setCompte} libelle="Reçu sur" /> : null}
      </Formulaire>
    </Panneau>
  );
}

// ---------------------------------------------------------------- objectif
export function FormObjectif({ token, onFermer, onFait }: Base) {
  const [v, setV] = useState({ sorte: "vendre", libelle: "", montant: "", debut: `${moisCourant()}-01`, mois: "1" });
  const maj = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <Panneau titre="Ajouter un objectif" aide="L'application le découpe en semaines. Ce qui manque une semaine est réparti sur les semaines qui restent." onFermer={onFermer}>
      <Formulaire
        onAnnuler={onFermer}
        onEnvoyer={async () => {
          await apiFetch(`${API_COMPTA}/objectifs`, { method: "POST", token, body: { ...v, montant: num(v.montant), mois: Number(v.mois), libelle: v.libelle || null } });
          onFait();
        }}
      >
        <div className="deux">
          <label className="case">
            <input type="radio" checked={v.sorte === "vendre"} onChange={() => setV({ ...v, sorte: "vendre" })} /> Vendre (chiffre d&apos;affaires)
          </label>
          <label className="case">
            <input type="radio" checked={v.sorte === "gagner"} onChange={() => setV({ ...v, sorte: "gagner" })} /> Gagner (ce qu&apos;on a gagné)
          </label>
        </div>
        <div className="deux">
          <Montant valeur={v.montant} onChange={(m) => setV({ ...v, montant: m })} />
          <label>
            Nombre de mois
            <input type="number" min={1} max={24} required value={v.mois} onChange={maj("mois")} />
          </label>
        </div>
        <div className="deux">
          <label>
            À partir du mois de
            <input type="month" required value={v.debut.slice(0, 7)} onChange={(e) => setV({ ...v, debut: `${e.target.value}-01` })} />
          </label>
          <label>
            Nom (facultatif)
            <input value={v.libelle} onChange={maj("libelle")} />
          </label>
        </div>
      </Formulaire>
    </Panneau>
  );
}
