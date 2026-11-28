import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin } from "lucide-react";
import { seo } from "@/lib/seo";
import { useText } from "@/lib/labels";
import { supabase } from "@/integrations/supabase/client";
import { PageHero, RichText } from "@/components/site/RichText";
import { Flag } from "@/components/site/Flags";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/agenda")({
  head: () => seo("Agenda", "Les prochains rendez-vous de la Fondation Monique Mokelina, en RDC et en France."),
  component: Page,
});

type Ev = { id: string; title: string; starts_on: string; time_label: string; place: string; country: "FR" | "CD"; description: string };

function Page() {
  const x = useText();
  const q = useQuery({
    queryKey: ["events-public"],
    queryFn: async () => ((await supabase.from("events").select("id,title,starts_on,time_label,place,country,description").eq("published", true).order("starts_on")).data ?? []) as Ev[],
  });
  const today = new Date().toISOString().slice(0, 10);
  const next = (q.data ?? []).filter((e) => e.starts_on >= today);
  const past = (q.data ?? []).filter((e) => e.starts_on < today).reverse().slice(0, 12);
  const day = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const Card = ({ e, old }: { e: Ev; old?: boolean }) => (
    <article className={`flex gap-4 rounded-2xl border bg-card p-5 shadow-soft ${old ? "opacity-70" : ""}`}>
      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-primary py-2 text-primary-foreground">
        <span className="font-display text-2xl font-semibold leading-none">{new Date(e.starts_on + "T12:00:00").getDate()}</span>
        <span className="text-xs uppercase">{new Date(e.starts_on + "T12:00:00").toLocaleDateString("fr-FR", { month: "short" })}</span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-semibold text-primary">{e.title}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1"><CalendarDays className="size-4" />{day(e.starts_on)}{e.time_label && ` · ${e.time_label}`}</span>
          <span className="flex items-center gap-1"><Flag country={e.country} className="h-3 w-4 rounded-[2px]" />{e.place || (e.country === "CD" ? "Congo (RDC)" : "France")}</span>
        </p>
        {e.description && <RichText text={e.description} className="mt-2 text-sm" />}
      </div>
    </article>
  );
  return (
    <>
      <PageHero title={x("Agenda", "Calendar", "Manaka")} intro={x("Nos prochains rendez-vous, à Kinshasa et en France. Venez nous rencontrer !", "Our upcoming events, in Kinshasa and in France. Come and meet us!", "Bokutani na biso oyo ekoya, na Kinshasa mpe na France.")} />
      <div className="container-page space-y-10 py-10">
        <section>
          <h2 className="mb-4 text-2xl font-semibold text-primary">{x("À venir", "Upcoming", "Oyo ekoya")}</h2>
          <div className="grid gap-4 lg:grid-cols-2">{next.map((e) => <Card key={e.id} e={e} />)}</div>
          {!next.length && (
            <div className="space-y-3 text-muted-foreground">
              <p>{q.isLoading ? "…" : x("Pas de rendez-vous annoncé pour le moment.", "No event announced yet.", "Bokutani naino te.")}</p>
              {!q.isLoading && <Button asChild variant="outline"><Link to="/contact">{x("Être tenu au courant", "Stay informed", "Koyeba sango")}</Link></Button>}
            </div>
          )}
        </section>
        {past.length > 0 && (
          <section>
            <h2 className="mb-4 text-2xl font-semibold text-primary">{x("Déjà passés", "Past events", "Oyo eleki")}</h2>
            <div className="grid gap-4 lg:grid-cols-2">{past.map((e) => <Card key={e.id} e={e} old />)}</div>
          </section>
        )}
      </div>
    </>
  );
}
