/**
 * Présence d'un utilisateur dans son app : « En ligne » (app ouverte, activité
 * API récente côté backend) ou « Vu il y a … ». Distinct du statut du compte
 * (actif / suspendu).
 */

/** « à l'instant », « il y a 5 min », « il y a 3 h », « hier », « il y a 4 j »… */
export function vuIlYa(iso: string | null | undefined): string {
  if (!iso) return "Jamais connecté";
  const secondes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (secondes < 60) return "Vu à l'instant";
  const minutes = Math.floor(secondes / 60);
  if (minutes < 60) return `Vu il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `Vu il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return "Vu hier";
  if (jours < 30) return `Vu il y a ${jours} j`;
  return `Vu le ${new Date(iso).toLocaleDateString("fr-FR")}`;
}

export function PointPresence({ enLigne, taille = 10 }: { enLigne: boolean; taille?: number }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: taille, height: taille }}>
      {enLigne ? <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-70" /> : null}
      <span className={`relative inline-flex rounded-full ring-2 ring-white ${enLigne ? "bg-emerald-500" : "bg-slate-300"}`} style={{ width: taille, height: taille }} />
    </span>
  );
}

export function BadgePresence({ enLigne, derniereActivite }: { enLigne: boolean; derniereActivite: string | null | undefined }) {
  return enLigne ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
      <PointPresence enLigne taille={7} />
      En ligne
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
      <PointPresence enLigne={false} taille={7} />
      {vuIlYa(derniereActivite)}
    </span>
  );
}
