import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileText, IdCard, Upload, Wallet, BellRing, MessageCircle, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { seo } from "@/lib/seo";
import { useText } from "@/lib/labels";
import { useMe, safeFileName, type Member } from "@/lib/auth";
import { PageHero } from "@/components/site/RichText";
import { MemberCard, PaymentsList, FileList, PhotoUpload, type MemberFile, type Payment } from "@/components/member/shared";
import { Field, inputClass } from "@/components/forms/Fields";
import { BankInfo, MobileInfo, PaypalPay } from "@/components/site/PaymentInfo";
import { PaymentDeclare } from "@/components/site/PaymentDeclare";
import { useSiteData } from "@/lib/content";
import { lateMonths, money, monthName, monthlyFee } from "@/lib/fees";

export const Route = createFileRoute("/membre")({
  head: () => seo("Mon dossier", "Espace membre — Fondation Monique Mokelina."),
  component: Page,
});

function Page() {
  const x = useText();
  const { session, loading, member, refetch } = useMe();
  if (loading) return <div className="container-page py-16">…</div>;
  if (!session)
    return (
      <>
        <PageHero title={x("Mon dossier", "My file", "Dossier na ngai")} />
        <div className="container-page space-y-4 py-10">
          <p>{x("Connectez-vous pour accéder à votre dossier.", "Log in to access your file.", "Kota mpo na kotala dossier na yo.")}</p>
          <Button asChild><Link to="/connexion">{x("Connexion", "Log in", "Kokota")}</Link></Button>
        </div>
      </>
    );
  if (!member) return <div className="container-page py-16">{x("Votre fiche membre est introuvable. Écrivez-nous.", "Your member record was not found. Write to us.", "Fiche na yo emonani te. Bokomela biso.")}</div>;
  return (
    <>
      <PageHero title={x("Mon dossier", "My file", "Dossier na ngai")} intro={`${member.first_name} ${member.last_name}`} />
      <div className="container-page py-10">
        {member.status === "resigned" ? <Resigned member={member} /> : member.status === "validated" ? <Dossier member={member} onChange={() => refetch()} /> : <Pending member={member} />}
      </div>
    </>
  );
}

function Resigned({ member }: { member: Member }) {
  const x = useText();
  const when = member.resigned_at ? new Date(member.resigned_at).toLocaleDateString("fr-FR") : "";
  return (
    <div className="max-w-2xl space-y-4">
      <p className="rounded-md border border-gold bg-gold/10 p-4">
        {x(`Votre démission a bien été enregistrée${when ? ` le ${when}` : ""}. Merci pour tout ce que vous avez apporté à la Fondation.`, `Your resignation was recorded${when ? ` on ${when}` : ""}. Thank you for everything you brought to the Foundation.`, `Bokei na yo ekomami${when ? ` na ${when}` : ""}. Matondo mpo na nyonso.`)}
      </p>
      <p>{x("Vous souhaitez revenir ? Écrivez-nous, nous serons heureux de vous retrouver.", "Want to come back? Write to us, we will be happy to see you again.", "Olingi kozonga? Bokomela biso.")}</p>
      <Button asChild variant="outline"><Link to="/contact">{x("Nous écrire", "Write to us", "Bokomela biso")}</Link></Button>
    </div>
  );
}

function FeeBanner({ member, payments }: { member: Member; payments: Payment[] }) {
  const x = useText();
  const { s } = useSiteData();
  const late = lateMonths(member, payments);
  if (!late.length) return null;
  const fee = monthlyFee(member, s);
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border-2 border-gold bg-gold/10 p-4 lg:col-span-2">
      <BellRing className="mt-0.5 size-5 shrink-0 text-primary" />
      <p className="text-sm">
        <strong>{x("Rappel de cotisation", "Fee reminder", "Kokundwela mbongo")} :</strong>{" "}
        {x("nous n'avons pas encore reçu votre cotisation de", "we have not yet received your fee for", "tozwi naino mbongo na yo ya")} {late.map(monthName).join(", ")}{fee && ` (${fee} ${x("par mois", "per month", "na sanza")})`}.{" "}
        {x("Une fois payée, déclarez-la ci-dessous dans « Déclarer un paiement ».", "Once paid, declare it below under “Declare a payment”.", "Soki ofuti, yebisa yango awa na nse.")}
      </p>
    </div>
  );
}

function WhatsappGroup() {
  const x = useText();
  const { s } = useSiteData();
  const url = s("private_whatsapp_group");
  if (!url || !/^https:\/\/chat\.whatsapp\.com\//.test(url)) return null;
  return (
    <section className="rounded-2xl border bg-card p-5">
      <h2 className="mb-2 flex items-center gap-2 text-xl font-semibold text-primary"><MessageCircle className="size-5" />{x("Le groupe WhatsApp des membres", "Members' WhatsApp group", "Groupe WhatsApp ya bato ya lisangani")}</h2>
      <p className="mb-3 text-sm text-muted-foreground">{x("Pour suivre les nouvelles et échanger avec les autres membres.", "To follow the news and talk with other members.", "Mpo na koyeba sango mpe kosolola na basusu.")}</p>
      <Button asChild><a href={url} target="_blank" rel="noopener noreferrer">{x("Rejoindre le groupe", "Join the group", "Kokota na groupe")}</a></Button>
    </section>
  );
}

function PayFee({ member }: { member: Member }) {
  const x = useText();
  const { s } = useSiteData();
  const fr = member.country === "FR";
  const cur = fr ? "EUR" : (s("fee_cd_currency") || "USD");
  const sym = fr ? "€" : (s("fee_cd_currency") || "USD");
  const join = s(fr ? "fee_fr_join" : "fee_cd_join");
  const monthly = s(fr ? (member.category === "effectif" ? "fee_fr_monthly" : "fee_fr_sym") : (member.category === "effectif" ? "fee_cd_monthly" : "fee_cd_sym"));
  return (
    <div className="mt-4 space-y-3 rounded-xl border bg-card p-4">
      <h3 className="font-semibold text-primary">{x("1. Payer ma cotisation", "1. Pay my fee", "1. Kofuta mbongo na ngai")}</h3>
      <PaypalPay amount={monthly} currency={cur} label={monthly ? x(`Payer ma mensualité (${money(monthly, sym)}) avec PayPal`, `Pay my monthly fee (${money(monthly, sym)}) with PayPal`, `Kofuta sanza (${money(monthly, sym)}) na PayPal`) : x("Payer ma mensualité avec PayPal", "Pay my monthly fee with PayPal", "Kofuta sanza na PayPal")} />
      {join && <PaypalPay amount={join} currency={cur} label={x(`Payer mon droit d'adhésion (${money(join, sym)}) avec PayPal`, `Pay my membership fee (${money(join, sym)}) with PayPal`, `Kofuta mbongo ya kokota (${money(join, sym)}) na PayPal`)} />}
      {fr ? (s("bank_iban") && <BankInfo reference={`COTISATION-${member.last_name.toUpperCase()}`} />) : <MobileInfo />}
      <p className="text-xs text-muted-foreground">{x("2. Une fois le paiement fait, déclarez-le ci-dessous : la Fondation le confirmera.", "2. Once paid, declare it below: the Foundation will confirm it.", "2. Soki ofuti, yebisa yango awa na nse.")}</p>
    </div>
  );
}

function Resign({ member }: { member: Member }) {
  const x = useText();
  const { refetch } = useMe();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!window.confirm(x("Confirmez-vous votre démission de la Fondation Monique Mokelina ? Votre accès à l'espace membre sera fermé.", "Do you confirm your resignation from the Foundation? Your member area access will be closed.", "Ondimi kobima na lisangani?"))) return;
    setBusy(true);
    const { error } = await supabase.from("members").update({ status: "resigned", resign_reason: reason.trim().slice(0, 1000) }).eq("id", member.id);
    setBusy(false);
    if (error) { setErr(x("Envoi impossible. Réessayez ou écrivez-nous.", "Could not send. Try again or write to us.", "Ekoki kotindama te.")); return; }
    refetch();
  };
  return (
    <details className="rounded-2xl border p-5">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold text-muted-foreground"><LogOut className="size-4" />{x("Quitter la Fondation (démission)", "Leave the Foundation (resignation)", "Kobima na lisangani")}</summary>
      <div className="mt-4 space-y-3">
        <p className="text-sm">{x("Conformément aux statuts, tout membre peut démissionner à tout moment. Les cotisations déjà versées restent acquises à la Fondation.", "Under the statutes, any member may resign at any time. Fees already paid remain with the Foundation.", "Moto nyonso akoki kobima ntango nyonso.")}</p>
        <Field label={x("Motif (facultatif)", "Reason (optional)", "Ntina (soki olingi)")}><textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={3} className={inputClass} /></Field>
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button variant="destructive" disabled={busy} onClick={submit}>{busy ? "…" : x("Envoyer ma démission", "Send my resignation", "Kotinda bokei na ngai")}</Button>
      </div>
    </details>
  );
}

function Pending({ member }: { member: Member }) {
  const x = useText();
  const { s } = useSiteData();
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section className="space-y-4">
        <p className="rounded-md border border-gold bg-gold/10 p-4">
          {member.status === "refused"
            ? x("Votre demande d'adhésion n'a pas été acceptée. Écrivez-nous pour en parler.", "Your membership request was not accepted. Write to us to discuss it.", "Bosenga na yo endimami te. Bokomela biso.")
            : x("Votre adhésion est en attente de validation par le bureau. Vous pouvez déjà déclarer votre paiement.", "Your membership is awaiting approval by the board. You can already declare your payment.", "Bokoti na yo ezali kozela bondimi ya biro. Okoki koyebisa lifuti na yo.")}
        </p>
        {member.status !== "refused" && <PaymentDeclare memberId={member.id} country={member.country} />}
      </section>
      <section className="space-y-4">
        {member.country === "FR" ? <BankInfo reference={`ADHESION-${member.last_name.toUpperCase()}`} /> : <MobileInfo />}
        <PaypalPay amount={s(member.country === "FR" ? "fee_fr_join" : "fee_cd_join")} currency={member.country === "FR" ? "EUR" : (s("fee_cd_currency") || "USD")} label={x("Payer mon adhésion avec PayPal", "Pay my membership with PayPal", "Kofuta bokoti na PayPal")} />
      </section>
    </div>
  );
}

function Dossier({ member, onChange }: { member: Member; onChange: () => void }) {
  const x = useText();
  const files = useQuery({
    queryKey: ["my-files", member.id],
    queryFn: async () => (await supabase.from("member_files").select("*").eq("member_id", member.id).order("year", { ascending: false })).data as MemberFile[] ?? [],
  });
  const pays = useQuery({
    queryKey: ["my-payments", member.id],
    queryFn: async () => (await supabase.from("payments").select("*").eq("member_id", member.id).order("paid_at", { ascending: false })).data as Payment[] ?? [],
  });
  const identity = (files.data ?? []).filter((f) => f.category === "identity");
  const docs = (files.data ?? []).filter((f) => f.category !== "identity");
  const years = [...new Set(docs.map((d) => d.year))];
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
      {pays.data && <FeeBanner member={member} payments={pays.data} />}
      <div className="space-y-6">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary"><IdCard className="size-5" />{x("Ma carte de membre", "My membership card", "Carte na ngai")}</h2>
          <MemberCard member={member} />
          <div className="mt-3">
            {member.documents_consent_at
              ? <PhotoUpload member={member} onDone={() => onChange()} />
              : <p className="text-sm text-muted-foreground">{x("Pour ajouter votre photo, acceptez d'abord la conservation de vos documents (encadré « Déposer un document »).", "To add your photo, first accept that your documents are kept (“Upload a document” box).", "Mpo na kobakisa foto, ndima liboso ete mikanda na yo ebombama.")}</p>}
          </div>
        </section>
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary"><Wallet className="size-5" />{x("Mes cotisations", "My fees", "Mbongo na ngai")}</h2>
          <PaymentsList payments={pays.data ?? []} />
          <PayFee member={member} />
          <details className="mt-4 rounded-xl border p-4">
            <summary className="cursor-pointer font-semibold text-primary">{x("2. Déclarer un paiement déjà fait", "2. Declare a payment already made", "2. Koyebisa lifuti")}</summary>
            <div className="mt-4"><PaymentDeclare memberId={member.id} defaultKind="mensualite" country={member.country} onDone={() => pays.refetch()} /></div>
          </details>
        </section>
      </div>
      <div className="space-y-6">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary"><IdCard className="size-5" />{x("Ma pièce d'identité", "My ID document", "Mokanda ya identité")}</h2>
          <FileList files={identity} empty={x("Aucune pièce déposée.", "No document yet.", "Mokanda moko te.")} />
        </section>
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary"><FileText className="size-5" />{x("Mes documents", "My documents", "Mikanda na ngai")}</h2>
          {years.length ? years.map((y) => (
            <div key={y} className="mb-4">
              <h3 className="mb-2 font-semibold">{y}</h3>
              <FileList files={docs.filter((d) => d.year === y)} empty="" />
            </div>
          )) : <p className="text-muted-foreground">{x("Aucun document pour l'instant.", "No documents yet.", "Mikanda te naino.")}</p>}
        </section>
        <Uploader member={member} onDone={() => { files.refetch(); onChange(); }} />
        <WhatsappGroup />
        <Resign member={member} />
      </div>
    </div>
  );
}

function Uploader({ member, onDone }: { member: Member; onDone: () => void }) {
  const x = useText();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [consent, setConsent] = useState(!!member.documents_consent_at);
  const giveConsent = async () => {
    const { error } = await supabase.rpc("consent_documents");
    if (!error) { setConsent(true); onDone(); }
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("file") as File | null;
    if (!file || !file.size) return;
    if (file.size > 10 * 1024 * 1024) { setErr(x("Fichier trop lourd (10 Mo maximum).", "File too large (10 MB max).", "Fichier eleki monene (10 Mo).")); return; }
    setBusy(true); setErr("");
    const path = `${member.id}/${safeFileName(file.name)}`;
    const up = await supabase.storage.from("member-files").upload(path, file, { contentType: file.type || "application/octet-stream" });
    if (up.error) { setBusy(false); setErr(x("Envoi impossible.", "Upload failed.", "Ekoki kotindama te.")); return; }
    const ins = await supabase.from("member_files").insert({ member_id: member.id, title: String(f.get("title")).trim().slice(0, 150) || file.name, category: String(f.get("category")), year: Number(f.get("year")), file_path: path });
    setBusy(false);
    if (ins.error) { await supabase.storage.from("member-files").remove([path]); setErr(x("Envoi impossible.", "Upload failed.", "Ekoki kotindama te.")); return; }
    form.reset();
    onDone();
  };
  return (
    <section className="rounded-2xl border bg-card p-5">
      <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary"><Upload className="size-5" />{x("Déposer un document", "Upload a document", "Kotinda mokanda")}</h2>
      {!consent ? (
        <div className="space-y-3">
          <label className="flex items-start gap-3 text-sm">
            <input id="consent" type="checkbox" className="mt-1 size-4 accent-primary" />
            <span>{x("J'accepte que la Fondation conserve mes documents de façon confidentielle, consultables uniquement par moi et l'administratrice.", "I agree that the Foundation keeps my documents confidentially, viewable only by me and the administrator.", "Nandimi ete lisangani ebomba mikanda na ngai na kobombama, kaka ngai mpe mokambi bakoki kotala yango.")}</span>
          </label>
          <Button onClick={() => { const c = document.getElementById("consent") as HTMLInputElement | null; if (c?.checked) giveConsent(); }}>{x("Valider", "Confirm", "Kondima")}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label={x("Titre", "Title", "Motó ya likambo")}><input name="title" maxLength={150} required className={inputClass} /></Field></div>
          <Field label={x("Type", "Type", "Lolenge")}>
            <select name="category" className={inputClass}>
              <option value="document">{x("Document", "Document", "Mokanda")}</option>
              <option value="identity">{x("Pièce d'identité", "ID document", "Mokanda ya identité")}</option>
            </select>
          </Field>
          <Field label={x("Année", "Year", "Mobu")}><input name="year" type="number" min={1950} max={2200} defaultValue={new Date().getFullYear()} className={inputClass} /></Field>
          <div className="sm:col-span-2"><Field label={x("Fichier (PDF ou photo, 10 Mo max)", "File (PDF or photo, 10 MB max)", "Fichier (PDF to foto, 10 Mo)")}><input name="file" type="file" required accept=".pdf,image/*" className={inputClass} /></Field></div>
          {err && <p role="alert" className="text-destructive sm:col-span-2">{err}</p>}
          <Button type="submit" disabled={busy} className="sm:col-span-2">{busy ? "…" : x("Envoyer", "Send", "Kotinda")}</Button>
        </form>
      )}
    </section>
  );
}
