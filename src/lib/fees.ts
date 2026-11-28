import type { Member } from "@/lib/auth";
import { SITE_URL } from "@/lib/member-card";

type Pay = { member_id: string; kind: string; paid_at: string; status: string; amount: number; currency: string };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const key = (d: Date) => d.getFullYear() * 12 + d.getMonth();
export const monthName = (k: number) => `${MONTHS[k % 12]} ${Math.floor(k / 12)}`;

/** Montant de la mensualité attendue, d'après les réglages du site. */
export function monthlyFee(m: Pick<Member, "country" | "category">, s: (k: string) => string) {
  const fr = m.country === "FR";
  const v = s(fr ? (m.category === "effectif" ? "fee_fr_monthly" : "fee_fr_sym") : (m.category === "effectif" ? "fee_cd_monthly" : "fee_cd_sym"));
  const cur = fr ? "€" : (s("fee_cd_currency") || "USD");
  if (!v) return "";
  return `${m.category === "effectif" ? "" : "minimum "}${v} ${cur}`;
}

/** Mois de mensualité non déclarés, de la validation (ou du dernier paiement) jusqu'au mois en cours. */
export function lateMonths(m: Member, pays: Pay[], now = new Date()) {
  if (m.status !== "validated" && m.status !== "founder") return [];
  const mine = pays.filter((p) => p.member_id === m.id && p.kind === "mensualite" && p.status !== "refused");
  const cur = key(now);
  let start: number;
  if (mine.length) start = Math.max(...mine.map((p) => key(new Date(p.paid_at)))) + 1;
  else start = key(new Date(m.validated_at ?? m.created_at));
  const out: number[] = [];
  for (let k = Math.max(start, cur - 11); k <= cur; k++) out.push(k);
  return out;
}

export function reminderText(m: Member, months: number[], fee: string) {
  const list = months.map(monthName).join(", ");
  return `Bonjour ${m.first_name || ""}, ici la Fondation Monique Mokelina. Petit rappel amical : nous n'avons pas encore reçu votre cotisation ${months.length > 1 ? "des mois de" : "de"} ${list}${fee ? ` (${fee} par mois)` : ""}. Vous pouvez la déclarer dans votre espace membre : ${SITE_URL}/membre. Si c'est déjà fait, merci et ne tenez pas compte de ce message. Belle journée !`;
}

/** Numéro au format international pour WhatsApp (FR 06… → 336…, RDC 08… → 2438…). */
export function waNumber(phone: string, country: "FR" | "CD") {
  let d = phone.replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+")) return d.slice(1);
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("0")) return (country === "CD" ? "243" : "33") + d.slice(1);
  return d;
}
