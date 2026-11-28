import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { seo } from "@/lib/seo";
import { useText } from "@/lib/labels";
import { PageHero } from "@/components/site/RichText";
import { Field, inputClass } from "@/components/forms/Fields";
import { useSiteData } from "@/lib/content";
import { phoneLoginEmail } from "@/lib/fees";

export const Route = createFileRoute("/connexion")({
  head: () => seo("Connexion", "Connexion à l'espace membre — Fondation Monique Mokelina."),
  component: Page,
});

type Mode = "login" | "forgot" | "reset";

function Page() {
  const x = useText();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [via, setVia] = useState<"email" | "phone">("email");
  const [country, setCountry] = useState<"FR" | "CD">("FR");
  const { s } = useSiteData();

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setMode("reset");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const goToSpace = async () => {
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;
    const r = uid ? await supabase.from("user_roles").select("role").eq("user_id", uid) : null;
    const admin = (r?.data ?? []).some((v: { role: string }) => v.role === "admin");
    navigate({ to: admin ? "/admin" : "/membre", replace: true });
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = via === "phone" ? phoneLoginEmail(String(f.get("phone") ?? ""), country) : String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await goToSpace();
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/connexion` });
        if (error) throw error;
        setMsg({ ok: true, text: x("Si cette adresse a un compte, un lien vient de vous être envoyé par email.", "If this address has an account, a link has just been emailed to you.", "Soki adresi oyo ezali na compte, lien etindami na email na bino.") });
      } else {
        if (password.length < 8) throw new Error("short");
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await goToSpace();
      }
    } catch (err) {
      const short = err instanceof Error && err.message === "short";
      setMsg({ ok: false, text: short
        ? x("Le mot de passe doit faire au moins 8 caractères.", "The password must be at least 8 characters.", "Mot de passe esengeli kozala na bilembo 8 to koleka.")
        : via === "phone"
          ? x("Numéro ou mot de passe incorrect. Vérifiez le pays choisi.", "Wrong number or password. Check the selected country.", "Nimero to mot de passe ezali malamu te.")
          : x("Email ou mot de passe incorrect.", "Wrong email or password.", "Email to mot de passe ezali malamu te.") });
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "login" ? x("Connexion", "Log in", "Kokota") : mode === "forgot" ? x("Mot de passe oublié", "Forgot password", "Mot de passe ebungi") : x("Nouveau mot de passe", "New password", "Mot de passe ya sika");

  return (
    <>
      <PageHero title={title} />
      <div className="container-page py-10">
        {mode === "forgot" ? (
          <div className="grid max-w-md gap-4">
            <p>{x("Écrivez-nous sur WhatsApp en donnant votre nom : la Fondation vous donne un nouveau mot de passe.", "Write to us on WhatsApp with your name: the Foundation will give you a new password.", "Bokomela biso na WhatsApp na nkombo na bino: lisangani ekopesa bino mot de passe ya sika.")}</p>
            <div className="flex flex-wrap gap-2">
              {s("whatsapp_number") && <Button asChild><a href={`https://wa.me/${s("whatsapp_number")}?text=${encodeURIComponent("Bonjour, j'ai oublié mon mot de passe pour l'espace membre. Mon nom : ")}`} target="_blank" rel="noopener noreferrer">WhatsApp France</a></Button>}
              {s("whatsapp_number_cd") && <Button asChild variant="outline"><a href={`https://wa.me/${s("whatsapp_number_cd")}?text=${encodeURIComponent("Bonjour, j'ai oublié mon mot de passe pour l'espace membre. Mon nom : ")}`} target="_blank" rel="noopener noreferrer">WhatsApp Congo (RDC)</a></Button>}
            </div>
            <button type="button" className="text-left text-sm text-primary underline" onClick={() => { setMode("login"); setMsg(null); }}>{x("Retour à la connexion", "Back to log in", "Kozonga na kokota")}</button>
          </div>
        ) : (
        <form onSubmit={submit} className="grid max-w-md gap-5">
          {mode === "login" && (
            <div className="grid grid-cols-2 gap-2" role="tablist">
              {(["email", "phone"] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={via === v} onClick={() => { setVia(v); setMsg(null); }} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${via === v ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
                  {v === "email" ? x("Avec mon mail", "With my email", "Na email") : x("Avec mon téléphone", "With my phone", "Na telefone")}
                </button>
              ))}
            </div>
          )}
          {mode === "login" && via === "email" && (
            <Field label="Email"><input name="email" type="email" required autoComplete="email" className={inputClass} /></Field>
          )}
          {mode === "login" && via === "phone" && (
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <Field label={x("Pays", "Country", "Mboka")}>
                <select value={country} onChange={(e) => setCountry(e.target.value as "FR" | "CD")} className={inputClass}><option value="FR">🇫🇷 +33</option><option value="CD">🇨🇩 +243</option></select>
              </Field>
              <Field label={x("Numéro de téléphone", "Phone number", "Nimero ya telefone")}><input name="phone" type="tel" required autoComplete="tel" placeholder={country === "CD" ? "08x xxx xxxx" : "06 xx xx xx xx"} className={inputClass} /></Field>
            </div>
          )}
          {(
            <Field label={mode === "reset" ? x("Nouveau mot de passe (8 caractères minimum)", "New password (min. 8 characters)", "Mot de passe ya sika (bilembo 8 to koleka)") : x("Mot de passe", "Password", "Mot de passe")}>
              <input name="password" type="password" required minLength={mode === "reset" ? 8 : undefined} autoComplete={mode === "reset" ? "new-password" : "current-password"} className={inputClass} />
            </Field>
          )}
          {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "rounded-md border border-success bg-success/10 p-3" : "text-destructive"}>{msg.text}</p>}
          <Button type="submit" disabled={busy}>
            {busy ? "…" : mode === "login" ? x("Se connecter", "Log in", "Kokota") : x("Enregistrer", "Save", "Kobomba")}
          </Button>
          {mode === "login" && (
            <div className="flex flex-wrap justify-between gap-3 text-sm">
              <button type="button" className="text-primary underline" onClick={() => { setMode("forgot"); setMsg(null); }}>{x("Mot de passe oublié ?", "Forgot password?", "Mot de passe ebungi?")}</button>
              <Link to="/adhesion" className="text-primary underline">{x("Pas encore membre ? Adhérer", "Not a member yet? Join", "Ozali naino moto ya lisangani te? Kokota")}</Link>
            </div>
          )}
        </form>
        )}
      </div>
    </>
  );
}
