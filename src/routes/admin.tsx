import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LayoutDashboard, UserCheck, Users, Wallet, Mail, HandHeart, FolderLock, Settings, ArrowLeft, Upload, MapPin, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { seo } from "@/lib/seo";
import { useMe, safeFileName, type Member } from "@/lib/auth";
import { ASSOCIATION_FOLDERS } from "@/lib/labels";
import { PageHero } from "@/components/site/RichText";
import { Field, inputClass } from "@/components/forms/Fields";
import { MemberCard, PaymentsList, FileList, PhotoUpload, type MemberFile, type Payment } from "@/components/member/shared";
import { Flag } from "@/components/site/Flags";

export const Route = createFileRoute("/admin")({
  head: () => seo("Administration", "Administration — Fondation Monique Mokelina."),
  component: Page,
});

type Tab = "dash" | "pending" | "members" | "reps" | "payments" | "messages" | "volunteers" | "grants" | "docs" | "settings";
const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "dash", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "pending", label: "Adhésions à valider", icon: UserCheck },
  { id: "members", label: "Membres", icon: Users },
  { id: "reps", label: "Représentants Kinshasa", icon: MapPin },
  { id: "payments", label: "Cotisations et paiements", icon: Wallet },
  { id: "messages", label: "Messages", icon: Mail },
  { id: "volunteers", label: "Bénévoles et partenaires", icon: HandHeart },
  { id: "grants", label: "Subventions et calendrier", icon: CalendarClock },
  { id: "docs", label: "Documents de la Fondation", icon: FolderLock },
  { id: "settings", label: "Réglages du site", icon: Settings },
];

const fmt = (d: string) => new Date(d).toLocaleDateString("fr-FR");
const fullName = (m: { first_name: string; last_name: string }) => `${m.first_name} ${m.last_name}`.trim();

function useTable<T>(table: string, order = "created_at") {
  return useQuery({
    queryKey: ["admin", table],
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select("*").order(order, { ascending: false });
      if (error) throw error;
      return (data ?? []) as T[];
    },
  });
}

function TodoBanner({ go }: { go: (t: Tab) => void }) {
  const qc = useQueryClient();
  const done = useQuery({ queryKey: ["admin", "todo_pv"], queryFn: async () => (await supabase.from("site_settings").select("value").eq("key", "todo_pv_done").maybeSingle()).data?.value === "1" });
  if (done.data !== false) return null;
  const finish = async () => {
    if (!window.confirm("Le PV d'ouverture de l'antenne France est signé et déposé dans « Documents de la Fondation » ?")) return;
    await supabase.from("site_settings").upsert({ key: "todo_pv_done", value: "1" });
    qc.invalidateQueries({ queryKey: ["admin", "todo_pv"] });
  };
  return (
    <div className="container-page pt-6">
      <div className="todo-blink rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-sm">
        <p className="font-semibold text-destructive">🔴 À faire : faire signer le procès-verbal d'ouverture de l'antenne France</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Compléter les parties en rouge du PV (date, lieu, adresse à Pantin, membres à désigner).</li>
          <li>Le faire signer par le Président du CA et le/la secrétaire de séance, en 3 exemplaires.</li>
          <li>Le déposer dans <button onClick={() => go("docs")} className="font-semibold text-primary underline">Documents de la Fondation</button>, dossier « Statuts et règlement intérieur ».</li>
          <li>Ensuite : déclaration à la préfecture de la Seine-Saint-Denis (voir <button onClick={() => go("grants")} className="font-semibold text-primary underline">Subventions et calendrier</button>, ligne « Prérequis »).</li>
        </ol>
        <button onClick={finish} className="mt-3 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">C'est fait</button>
      </div>
    </div>
  );
}

function Page() {
  const { session, loading, isAdmin } = useMe();
  const [tab, setTab] = useState<Tab>("dash");
  if (loading) return <div className="container-page py-16">Chargement…</div>;
  if (!session || !isAdmin)
    return (
      <>
        <PageHero title="Administration" />
        <div className="container-page space-y-4 py-10">
          <p>Cet espace est réservé à l'administration de la Fondation.</p>
          <Button asChild><Link to="/connexion">Connexion</Link></Button>
        </div>
      </>
    );
  return (
    <>
      <PageHero title="Administration" />
      <TodoBanner go={setTab} />
      <div className="container-page grid gap-6 py-8 lg:grid-cols-[240px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col" aria-label="Menu administration">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${tab === t.id ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
              <t.icon className="size-4" />{t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === "dash" && <Dashboard go={setTab} />}
          {tab === "pending" && <PendingMembers />}
          {tab === "members" && <MembersTab />}
          {tab === "reps" && <RepsTab />}
          {tab === "payments" && <PaymentsTab />}
          {tab === "messages" && <MessagesTab />}
          {tab === "volunteers" && <VolunteersTab />}
          {tab === "grants" && <GrantsTab />}
          {tab === "docs" && <DocsTab />}
          {tab === "settings" && <SettingsTab />}
        </div>
      </div>
    </>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 text-2xl font-semibold text-primary">{children}</h2>;
}

function Dashboard({ go }: { go: (t: Tab) => void }) {
  const members = useTable<Member>("members");
  const pays = useTable<Payment>("payments");
  const msgs = useTable<{ handled: boolean }>("contact_messages");
  const vols = useTable<{ handled: boolean }>("volunteer_requests");
  const cards: { label: string; n: number; tab: Tab }[] = [
    { label: "Adhésions à valider", n: (members.data ?? []).filter((m) => m.status === "pending").length, tab: "pending" },
    { label: "Paiements à confirmer", n: (pays.data ?? []).filter((p) => p.status === "pending").length, tab: "payments" },
    { label: "Messages non traités", n: (msgs.data ?? []).filter((m) => !m.handled).length, tab: "messages" },
    { label: "Bénévoles et partenaires", n: (vols.data ?? []).filter((m) => !m.handled).length, tab: "volunteers" },
    { label: "Membres validés", n: (members.data ?? []).filter((m) => m.status === "validated").length, tab: "members" },
  ];
  return (
    <>
      <H>Tableau de bord</H>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <button key={c.label} onClick={() => go(c.tab)} className="rounded-2xl border bg-card p-5 text-left shadow-soft hover:border-primary">
            <p className="font-display text-4xl font-semibold text-primary">{c.n}</p>
            <p className="mt-1 text-sm text-muted-foreground">{c.label}</p>
          </button>
        ))}
      </div>
    </>
  );
}

function PendingMembers() {
  const qc = useQueryClient();
  const members = useTable<Member>("members");
  const list = (members.data ?? []).filter((m) => m.status === "pending");
  const setStatus = async (id: string, status: "validated" | "refused") => {
    await supabase.from("members").update({ status }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin"] });
  };
  return (
    <>
      <H>Adhésions à valider</H>
      {!list.length && <p className="text-muted-foreground">Aucune adhésion en attente.</p>}
      <ul className="space-y-3">
        {list.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
            <div className="flex-1">
              <p className="font-semibold">{fullName(m)} <span className="text-sm font-normal text-muted-foreground">· <Flag country={m.country} className="inline h-3 w-4 rounded-[2px]" /> {m.country === "CD" ? "Congo (RDC)" : "France"} · {m.city}</span></p>
              <p className="text-sm text-muted-foreground">{m.email} · {m.phone} · {m.category} · demandé le {fmt(m.created_at)}</p>
            </div>
            <Button size="sm" onClick={() => setStatus(m.id, "validated")}>Valider</Button>
            <Button size="sm" variant="outline" onClick={() => { if (window.confirm(`Refuser l'adhésion de ${fullName(m)} ?`)) setStatus(m.id, "refused"); }}>Refuser</Button>
          </li>
        ))}
      </ul>
    </>
  );
}

function MembersTab() {
  const members = useTable<Member>("members", "member_number");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Member | null>(null);
  const [adding, setAdding] = useState(false);
  if (open) return <MemberSheet member={open} back={() => { setOpen(null); members.refetch(); }} />;
  const filtered = (members.data ?? [])
    .filter((m) => `${m.first_name} ${m.last_name} ${m.email ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.last_name.localeCompare(b.last_name, "fr") || a.first_name.localeCompare(b.first_name, "fr"));
  const statusLabel: Record<string, string> = { pending: "En attente", validated: "Validé", refused: "Refusé", founder: "Fondateur · à compléter" };
  const groups: { country: "FR" | "CD"; title: string }[] = [{ country: "FR", title: "France" }, { country: "CD", title: "Congo (RDC)" }];
  return (
    <>
      <H>Membres</H>
      <div className="mb-6 flex flex-wrap gap-3">
        <input placeholder="Rechercher un nom ou un email" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} max-w-xs`} />
        <Button variant="outline" onClick={() => setAdding((v) => !v)}>Ajouter une fiche</Button>
      </div>
      {adding && <AddMember onDone={() => { setAdding(false); members.refetch(); }} />}
      <div className="space-y-8">
        {groups.map((g) => {
          const list = filtered.filter((m) => m.country === g.country);
          return (
            <section key={g.country}>
              <h3 className="mb-3 flex items-center gap-3 text-xl font-semibold text-primary">
                <Flag country={g.country} className="h-5 w-7 rounded-sm shadow" />{g.title}
                <span className="rounded-full bg-muted px-2 py-0.5 text-sm font-normal text-muted-foreground">{list.length} membre{list.length > 1 ? "s" : ""}</span>
              </h3>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-left"><tr><th className="p-3">Nom (ordre alphabétique)</th><th className="p-3">Statut</th><th className="p-3">Compte</th></tr></thead>
                  <tbody>
                    {list.map((m) => (
                      <tr key={m.id} className="cursor-pointer border-t hover:bg-accent" onClick={() => setOpen(m)}>
                        <td className="p-3 font-semibold text-primary underline">{m.last_name} {m.first_name}</td>
                        <td className="p-3">{statusLabel[m.status] ?? m.status}</td>
                        <td className="p-3">{m.user_id ? "Oui" : "Non"}</td>
                      </tr>
                    ))}
                    {!list.length && <tr><td colSpan={3} className="p-3 text-muted-foreground">Aucun membre.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function AddMember({ onDone }: { onDone: () => void }) {
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim().toLowerCase();
    await supabase.from("members").insert({
      first_name: String(f.get("first_name")).trim(), last_name: String(f.get("last_name")).trim().toUpperCase(),
      email: email || null, country: String(f.get("country")), city: String(f.get("city")).trim(), status: "founder", founder: f.get("founder") === "on",
    });
    onDone();
  };
  return (
    <form onSubmit={submit} className="mb-6 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3">
      <Field label="Prénom"><input name="first_name" className={inputClass} /></Field>
      <Field label="Nom"><input name="last_name" required className={inputClass} /></Field>
      <Field label="Email (pour relier son futur compte)"><input name="email" type="email" className={inputClass} /></Field>
      <Field label="Pays"><select name="country" className={inputClass}><option value="FR">France</option><option value="CD">Congo (RDC)</option></select></Field>
      <Field label="Ville"><input name="city" className={inputClass} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="founder" className="size-4 accent-primary" /> Membre fondateur</label>
      <Button type="submit" className="sm:col-span-3">Enregistrer la fiche</Button>
    </form>
  );
}

function MemberSheet({ member: initial, back }: { member: Member; back: () => void }) {
  const [member, setMember] = useState(initial);
  const files = useQuery({ queryKey: ["admin-files", member.id], queryFn: async () => ((await supabase.from("member_files").select("*").eq("member_id", member.id).order("year", { ascending: false })).data ?? []) as MemberFile[] });
  const pays = useQuery({ queryKey: ["admin-pays", member.id], queryFn: async () => ((await supabase.from("payments").select("*").eq("member_id", member.id).order("paid_at", { ascending: false })).data ?? []) as Payment[] });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const patch = {
      first_name: String(f.get("first_name")).trim(), last_name: String(f.get("last_name")).trim(),
      email: String(f.get("email")).trim().toLowerCase() || null, phone: String(f.get("phone")).trim(), city: String(f.get("city")).trim(),
      country: String(f.get("country")), category: String(f.get("category")), status: String(f.get("status")),
    };
    const { data, error } = await supabase.from("members").update(patch).eq("id", member.id).select().single();
    if (error) { setErr(error.code === "23505" ? "Cet email est déjà utilisé par un autre membre." : "Enregistrement impossible."); return; }
    setErr("");
    if (data) { setMember(data as Member); setSaved(true); setTimeout(() => setSaved(false), 2500); }
  };
  const upload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("file") as File | null;
    if (!file || !file.size) return;
    setBusy(true);
    const path = `${member.id}/${safeFileName(file.name)}`;
    const up = await supabase.storage.from("member-files").upload(path, file, { contentType: file.type || "application/octet-stream" });
    if (!up.error) await supabase.from("member_files").insert({ member_id: member.id, title: String(f.get("title")).trim() || file.name, category: String(f.get("category")), year: Number(f.get("year")), file_path: path });
    setBusy(false);
    form.reset();
    files.refetch();
  };
  const removeFile = async (file: { id: string; file_path: string }) => {
    await supabase.storage.from("member-files").remove([file.file_path]);
    await supabase.from("member_files").delete().eq("id", file.id);
    files.refetch();
  };
  return (
    <>
      <Button variant="ghost" onClick={back} className="mb-4"><ArrowLeft />Retour à la liste</Button>
      <H>{fullName(member)}</H>
      <div className="grid gap-8 xl:grid-cols-2">
        <div className="space-y-6">
          <MemberCard member={member} />
          <PhotoUpload member={member} onDone={(m) => setMember(m)} />
          <form onSubmit={save} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
            <Field label="Prénom"><input name="first_name" defaultValue={member.first_name} className={inputClass} /></Field>
            <Field label="Nom"><input name="last_name" defaultValue={member.last_name} className={inputClass} /></Field>
            <Field label="Email"><input name="email" type="email" defaultValue={member.email ?? ""} className={inputClass} /></Field>
            <Field label="Téléphone"><input name="phone" defaultValue={member.phone} className={inputClass} /></Field>
            <Field label="Ville"><input name="city" defaultValue={member.city} className={inputClass} /></Field>
            <Field label="Pays"><select name="country" defaultValue={member.country} className={inputClass}><option value="FR">France</option><option value="CD">Congo (RDC)</option></select></Field>
            <Field label="Catégorie"><select name="category" defaultValue={member.category} className={inputClass}><option value="effectif">Effectif</option><option value="sympathisant">Sympathisant</option></select></Field>
            <Field label="Statut"><select name="status" defaultValue={member.status} className={inputClass}><option value="pending">En attente</option><option value="validated">Validé</option><option value="refused">Refusé</option><option value="founder">Fondateur · à compléter</option></select></Field>
            <p className="text-xs text-muted-foreground sm:col-span-2">Compte relié : {member.user_id ? "oui" : "non"} · Consentement documents : {member.documents_consent_at ? `oui, le ${fmt(member.documents_consent_at)}` : "pas encore"}</p>
            {err && <p role="alert" className="text-sm text-destructive sm:col-span-2">{err}</p>}
            <Button type="submit" className="sm:col-span-2">{saved ? "Enregistré ✓" : "Enregistrer"}</Button>
          </form>
          <section><h3 className="mb-2 font-semibold text-primary">Cotisations</h3><PaymentsList payments={pays.data ?? []} /></section>
        </div>
        <div className="space-y-6">
          <section><h3 className="mb-2 font-semibold text-primary">Documents du membre</h3><FileList files={files.data ?? []} empty="Aucun document." onDelete={removeFile} /></section>
          <form onSubmit={upload} className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
            <h3 className="flex items-center gap-2 font-semibold text-primary sm:col-span-2"><Upload className="size-4" />Ajouter un document</h3>
            <p className="rounded-md bg-gold/10 p-2 text-xs sm:col-span-2">Pour une pièce d'identité, gardez l'accord écrit du membre (un message WhatsApp suffit).</p>
            <div className="sm:col-span-2"><Field label="Titre"><input name="title" required maxLength={150} className={inputClass} /></Field></div>
            <Field label="Type"><select name="category" className={inputClass}><option value="identity">Pièce d'identité (carte d'électeur…)</option><option value="card">Carte de membre</option><option value="document">Autre document</option></select></Field>
            <Field label="Année"><input name="year" type="number" defaultValue={new Date().getFullYear()} className={inputClass} /></Field>
            <div className="sm:col-span-2"><Field label="Fichier (PDF ou photo)"><input name="file" type="file" required accept=".pdf,image/*" className={inputClass} /></Field></div>
            <Button type="submit" disabled={busy} className="sm:col-span-2">{busy ? "Envoi…" : "Ajouter"}</Button>
          </form>
        </div>
      </div>
    </>
  );
}

function PaymentsTab() {
  const qc = useQueryClient();
  const pays = useTable<Payment>("payments");
  const members = useTable<Member>("members");
  const name = (id: string) => { const m = (members.data ?? []).find((x) => x.id === id); return m ? fullName(m) : "—"; };
  const setStatus = async (id: string, status: string) => { await supabase.from("payments").update({ status }).eq("id", id); qc.invalidateQueries({ queryKey: ["admin"] }); };
  return (
    <>
      <H>Cotisations et paiements</H>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left"><tr><th className="p-3">Date</th><th className="p-3">Membre</th><th className="p-3">Type</th><th className="p-3">Montant</th><th className="p-3">Moyen / réf.</th><th className="p-3">Statut</th></tr></thead>
          <tbody>
            {(pays.data ?? []).map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-3">{fmt(p.paid_at)}</td><td className="p-3">{name(p.member_id)}</td>
                <td className="p-3">{p.kind === "adhesion" ? "Adhésion" : "Mensualité"}</td>
                <td className="p-3 font-semibold">{Number(p.amount).toFixed(2)} {p.currency}</td>
                <td className="p-3">{p.method} {p.reference && `· ${p.reference}`}</td>
                <td className="p-3">{p.status === "pending" ? (
                  <span className="flex gap-2"><Button size="sm" onClick={() => setStatus(p.id, "validated")}>Confirmer</Button><Button size="sm" variant="outline" onClick={() => setStatus(p.id, "refused")}>Refuser</Button></span>
                ) : p.status === "validated" ? "Confirmé" : "Refusé"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!pays.data?.length && <p className="p-4 text-muted-foreground">Aucun paiement déclaré.</p>}
      </div>
    </>
  );
}

function Handled({ table, id, handled }: { table: string; id: string; handled: boolean }) {
  const qc = useQueryClient();
  return (
    <label className="flex items-center gap-2 text-xs">
      <input type="checkbox" checked={handled} className="size-4 accent-primary" onChange={async (e) => { await supabase.from(table).update({ handled: e.target.checked }).eq("id", id); qc.invalidateQueries({ queryKey: ["admin", table] }); }} />
      Traité
    </label>
  );
}

type Msg = { id: string; name: string; email: string; country: string; subject: string; message: string; handled: boolean; created_at: string };
function MessagesTab() {
  const msgs = useTable<Msg>("contact_messages");
  return (
    <>
      <H>Messages</H>
      <ul className="space-y-3">
        {(msgs.data ?? []).map((m) => (
          <li key={m.id} className={`rounded-xl border p-4 ${m.handled ? "bg-muted/40" : "bg-card"}`}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <strong>{m.name}</strong><a href={`mailto:${m.email}`} className="text-primary underline">{m.email}</a>
              <span className="text-muted-foreground">· {m.country} · {m.subject} · {fmt(m.created_at)}</span>
              <span className="ml-auto"><Handled table="contact_messages" id={m.id} handled={m.handled} /></span>
            </div>
            <p className="mt-2 whitespace-pre-line">{m.message}</p>
          </li>
        ))}
        {!msgs.data?.length && <p className="text-muted-foreground">Aucun message.</p>}
      </ul>
    </>
  );
}

type Vol = { id: string; kind: string; name: string; email: string; phone: string; country: string; city: string; activities: string[]; availability: string; structure_type: string; proposal: string; message: string; handled: boolean; created_at: string };
type Rep = { id: string; full_name: string; phone: string | null; role: string | null; city: string; notes: string | null; created_at: string };
function RepsTab() {
  const qc = useQueryClient();
  const reps = useQuery({
    queryKey: ["admin", "representatives"],
    queryFn: async () => {
      const { data, error } = await supabase.from("representatives").select("*").order("full_name");
      if (error) throw error;
      return (data ?? []) as Rep[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "representatives"] });
  const update = async (id: string, patch: Partial<Rep>) => { await supabase.from("representatives").update(patch).eq("id", id); refresh(); };
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget; const f = new FormData(form);
    const full_name = String(f.get("full_name") ?? "").trim();
    if (!full_name) return;
    await supabase.from("representatives").insert({ full_name, phone: String(f.get("phone") ?? "").trim() || null, role: String(f.get("role") ?? "").trim() || null, city: String(f.get("city") ?? "Kinshasa").trim() || "Kinshasa" });
    form.reset(); refresh();
  };
  const remove = async (r: Rep) => { if (window.confirm(`Supprimer la fiche de ${r.full_name} ?`)) { await supabase.from("representatives").delete().eq("id", r.id); refresh(); } };
  const wa = (p: string) => p.replace(/\D/g, "").replace(/^00/, "");
  return (
    <>
      <H>Représentants Kinshasa</H>
      <p className="mb-4 rounded-md bg-gold/10 p-3 text-sm">Fiches internes : ces numéros ne sont jamais affichés sur le site public. Le numéro public du Congo (RDC) se règle dans « Réglages du site ».</p>
      <ul className="space-y-2">
        {(reps.data ?? []).map((r) => (
          <li key={r.id} className="grid gap-2 rounded-xl border bg-card p-3 text-sm sm:grid-cols-[1.4fr_1fr_1.2fr_auto] sm:items-center">
            <strong>{r.full_name}</strong>
            <span>{r.phone ? <><a className="text-primary underline" href={`tel:+${wa(r.phone)}`}>{r.phone}</a> · <a className="text-primary underline" href={`https://wa.me/${wa(r.phone)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></> : <span className="text-muted-foreground">Pas de numéro</span>}</span>
            <input defaultValue={r.role ?? ""} placeholder="Fonction" className={inputClass} onBlur={(e) => e.target.value !== (r.role ?? "") && update(r.id, { role: e.target.value || null })} />
            <button onClick={() => remove(r)} className="text-xs text-destructive underline">Supprimer</button>
          </li>
        ))}
        {!reps.data?.length && <p className="text-muted-foreground">Aucun représentant.</p>}
      </ul>
      <form onSubmit={add} className="mt-6 grid gap-3 rounded-xl border p-4 sm:grid-cols-4">
        <Field label="Nom, post-nom, prénom"><input name="full_name" required maxLength={150} className={inputClass} /></Field>
        <Field label="Téléphone"><input name="phone" maxLength={40} placeholder="+243 …" className={inputClass} /></Field>
        <Field label="Fonction"><input name="role" maxLength={120} className={inputClass} /></Field>
        <Field label="Ville"><input name="city" defaultValue="Kinshasa" maxLength={80} className={inputClass} /></Field>
        <div className="sm:col-span-4"><Button type="submit">Ajouter</Button></div>
      </form>
    </>
  );
}

function VolunteersTab() {
  const vols = useTable<Vol>("volunteer_requests");
  const kindLabel: Record<string, string> = { benevole: "Bénévole", partenaire: "Partenaire", materiel: "Donateur de matériel" };
  return (
    <>
      <H>Bénévoles et partenaires</H>
      <ul className="space-y-3">
        {(vols.data ?? []).map((v) => (
          <li key={v.id} className={`rounded-xl border p-4 text-sm ${v.handled ? "bg-muted/40" : "bg-card"}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{kindLabel[v.kind] ?? v.kind}</span>
              <strong>{v.name}</strong><a href={`mailto:${v.email}`} className="text-primary underline">{v.email}</a>
              {v.phone && <span>· {v.phone}</span>}
              <span className="text-muted-foreground">· {v.city} ({v.country}) · {fmt(v.created_at)}</span>
              <span className="ml-auto"><Handled table="volunteer_requests" id={v.id} handled={v.handled} /></span>
            </div>
            {v.activities?.length > 0 && <p className="mt-2">Activités : {v.activities.join(", ")} · {v.availability}</p>}
            {v.structure_type && <p className="mt-2">Structure : {v.structure_type} — {v.proposal}</p>}
            {v.message && <p className="mt-2 whitespace-pre-line">{v.message}</p>}
          </li>
        ))}
        {!vols.data?.length && <p className="text-muted-foreground">Aucune demande.</p>}
      </ul>
    </>
  );
}

type Grant = { id: string; category: string; title: string; funder: string | null; period: string | null; deadline: string | null; prepare: string | null; key_points: string | null; url: string | null; status: string; notes: string | null };
const GRANT_CATS = ["Prérequis", "Collectivités", "État et solidarité internationale", "Fondations et entreprises", "Journées et campagnes"];
const GRANT_STATUS = ["À préparer", "En cours", "Déposé", "Obtenu", "Refusé", "Pas encore éligible"];
function GrantsTab() {
  const qc = useQueryClient();
  const [cat, setCat] = useState<string>("Tous");
  const grants = useQuery({
    queryKey: ["admin", "grants"],
    queryFn: async () => {
      const { data, error } = await supabase.from("grants").select("*").order("deadline", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as Grant[];
    },
  });
  const update = async (id: string, patch: Partial<Grant>) => { await supabase.from("grants").update(patch).eq("id", id); qc.invalidateQueries({ queryKey: ["admin", "grants"] }); };
  const today = new Date(new Date().toDateString()).getTime();
  const rows = (grants.data ?? []).filter((g) => cat === "Tous" || g.category === cat);
  const cats = GRANT_CATS.filter((c) => cat === "Tous" || c === cat);
  return (
    <>
      <H>Subventions et calendrier</H>
      <p className="mb-4 rounded-md bg-gold/10 p-3 text-sm">Visible seulement par l'administration. Les dates suivent le calendrier des années précédentes : vérifiez-les sur le site du financeur à l'ouverture de chaque appel.</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {["Tous", ...GRANT_CATS].map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-sm ${cat === c ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{c}</button>
        ))}
      </div>
      {cats.map((c) => {
        const list = rows.filter((g) => g.category === c);
        if (!list.length) return null;
        return (
          <section key={c} className="mb-6">
            <h3 className="mb-2 font-display text-lg font-semibold text-primary">{c}</h3>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr><th className="p-3">Dispositif</th><th className="p-3">Quand</th><th className="p-3">À préparer</th><th className="p-3">À ne pas louper</th><th className="p-3">Statut</th></tr>
                </thead>
                <tbody>
                  {list.map((g) => {
                    const days = g.deadline ? Math.round((new Date(g.deadline).getTime() - today) / 86400000) : null;
                    const badge = days === null ? null : days < 0 ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs">passé</span> : <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${days <= 45 ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"}`}>J-{days}</span>;
                    return (
                      <tr key={g.id} className="border-t align-top">
                        <td className="p-3"><strong>{g.url ? <a href={g.url} target="_blank" rel="noopener noreferrer" className="text-primary underline">{g.title}</a> : g.title}</strong>{g.funder && <div className="text-xs text-muted-foreground">{g.funder}</div>}</td>
                        <td className="p-3"><div>{g.period}</div>{g.deadline && <div className="mt-1 flex items-center gap-2 text-xs">{fmt(g.deadline)} {badge}</div>}</td>
                        <td className="p-3">{g.prepare}</td>
                        <td className="p-3 whitespace-pre-line">{g.key_points}</td>
                        <td className="p-3">
                          <select value={g.status} onChange={(e) => update(g.id, { status: e.target.value })} className={inputClass}>{GRANT_STATUS.map((st) => <option key={st}>{st}</option>)}</select>
                          <textarea defaultValue={g.notes ?? ""} placeholder="Notes" rows={2} className={`${inputClass} mt-2`} onBlur={(e) => e.target.value !== (g.notes ?? "") && update(g.id, { notes: e.target.value || null })} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {!grants.data?.length && <p className="text-muted-foreground">Aucune ligne.</p>}
    </>
  );
}

type Doc = { id: string; folder: string; title: string; file_path: string; created_at: string };
function DocsTab() {
  const docs = useTable<Doc>("association_documents");
  const [folder, setFolder] = useState<string>(ASSOCIATION_FOLDERS[0]);
  const [busy, setBusy] = useState(false);
  const upload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("file") as File | null;
    if (!file || !file.size) return;
    setBusy(true);
    const path = `${ASSOCIATION_FOLDERS.indexOf(folder as never)}/${safeFileName(file.name)}`;
    const up = await supabase.storage.from("association").upload(path, file, { contentType: file.type || "application/octet-stream" });
    if (!up.error) await supabase.from("association_documents").insert({ folder, title: String(f.get("title")).trim() || file.name, file_path: path });
    setBusy(false);
    form.reset();
    docs.refetch();
  };
  const remove = async (d: { id: string; file_path: string }) => {
    await supabase.storage.from("association").remove([d.file_path]);
    await supabase.from("association_documents").delete().eq("id", d.id);
    docs.refetch();
  };
  return (
    <>
      <H>Documents de la Fondation</H>
      <div className="mb-4 flex flex-wrap gap-2">
        {ASSOCIATION_FOLDERS.map((f) => (
          <button key={f} onClick={() => setFolder(f)} className={`rounded-full border px-3 py-1.5 text-sm ${folder === f ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
            {f} ({(docs.data ?? []).filter((d) => d.folder === f).length})
          </button>
        ))}
      </div>
      <FileList bucket="association" files={(docs.data ?? []).filter((d) => d.folder === folder)} empty="Ce dossier est vide." onDelete={remove} />
      <form onSubmit={upload} className="mt-6 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label={`Ajouter dans « ${folder} » — titre`}><input name="title" required maxLength={200} className={inputClass} /></Field>
        <Field label="Fichier"><input name="file" type="file" required className={inputClass} /></Field>
        <Button type="submit" disabled={busy}>{busy ? "Envoi…" : "Ajouter"}</Button>
      </form>
    </>
  );
}

const SETTINGS: { key: string; label: string; help?: string }[] = [
  { key: "bank_holder", label: "Titulaire du compte" },
  { key: "bank_name", label: "Banque" },
  { key: "bank_iban", label: "IBAN" },
  { key: "bank_bic", label: "BIC" },
  { key: "paypal_url", label: "Lien PayPal", help: "Commence par https:// — le bouton PayPal reste caché tant que c'est vide." },
  { key: "mobile_holder", label: "Mobile money — bénéficiaire" },
  { key: "mpesa_number", label: "M-Pesa" },
  { key: "orange_number", label: "Orange Money" },
  { key: "airtel_number", label: "Airtel Money" },
  { key: "contact_phone", label: "Téléphone affiché — France" },
  { key: "whatsapp_number", label: "Numéro WhatsApp (format international sans +, ex. 33758452275)" },
  { key: "contact_phone_cd", label: "Téléphone affiché — Congo (RDC)" },
  { key: "whatsapp_number_cd", label: "WhatsApp Congo (RDC) (format international sans +, ex. 243890704411)" },
  { key: "contact_email", label: "Email de contact" },
  { key: "fee_fr_join", label: "France — droit d'adhésion (€)" },
  { key: "fee_fr_monthly", label: "France — mensualité membre effectif (€)" },
  { key: "fee_fr_sym", label: "France — mensualité minimum sympathisant (€)" },
  { key: "fee_cd_join", label: "Congo (RDC) — droit d'adhésion" },
  { key: "fee_cd_monthly", label: "Congo (RDC) — mensualité membre effectif" },
  { key: "fee_cd_sym", label: "Congo (RDC) — mensualité minimum sympathisant" },
  { key: "fee_cd_currency", label: "Congo (RDC) — devise (USD ou CDF)" },
];
function SettingsTab() {
  const qc = useQueryClient();
  const rows = useQuery({ queryKey: ["admin", "settings"], queryFn: async () => Object.fromEntries(((await supabase.from("site_settings").select("key,value")).data ?? []).map((r: { key: string; value: string }) => [r.key, r.value])) as Record<string, string> });
  const [saved, setSaved] = useState(false);
  if (!rows.data) return <p>Chargement…</p>;
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const payload = SETTINGS.map((s) => ({ key: s.key, value: String(f.get(s.key) ?? "").trim(), updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("site_settings").upsert(payload);
    if (!error) { setSaved(true); qc.invalidateQueries(); setTimeout(() => setSaved(false), 2500); }
  };
  return (
    <>
      <H>Réglages du site</H>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {SETTINGS.map((s) => (
          <Field key={s.key} label={s.label}>
            <input name={s.key} defaultValue={rows.data?.[s.key] ?? ""} className={inputClass} />
            {s.help && <span className="text-xs font-normal text-muted-foreground">{s.help}</span>}
          </Field>
        ))}
        <Button type="submit" className="sm:col-span-2">{saved ? "Enregistré ✓" : "Enregistrer les réglages"}</Button>
      </form>
    </>
  );
}
