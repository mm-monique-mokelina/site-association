import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { seo } from "@/lib/seo";
import { useText } from "@/lib/labels";
import { supabase } from "@/integrations/supabase/client";
import { PageHero } from "@/components/site/RichText";
import { NewsCard } from "@/components/site/NewsCard";

export const Route = createFileRoute("/actualites/")({
  head: () => seo("Actualités", "Nouvelles de Kinshasa et de France — Fondation Monique Mokelina."),
  component: Page,
});

type Row = { id: string; title: string; excerpt: string; image_url: string; published_at: string; place: string };

function Page() {
  const x = useText();
  const [f, setF] = useState<"all" | "CD" | "FR">("all");
  const q = useQuery({
    queryKey: ["news-list"],
    queryFn: async () => ((await supabase.from("news").select("id,title,excerpt,image_url,published_at,place").eq("published", true).order("published_at", { ascending: false })).data ?? []) as Row[],
  });
  const list = (q.data ?? []).filter((n) => f === "all" || n.place === f || n.place === "ALL");
  const tabs = [
    { id: "all" as const, label: x("Toutes", "All", "Nyonso") },
    { id: "CD" as const, label: x("Nouvelles de Kinshasa", "News from Kinshasa", "Sango ya Kinshasa") },
    { id: "FR" as const, label: x("En France", "In France", "Na France") },
  ];
  return (
    <>
      <PageHero title={x("Actualités", "News", "Sango")} intro={x("Les nouvelles de nos actions à Kinshasa et en France.", "News of our work in Kinshasa and in France.", "Sango ya misala na biso na Kinshasa mpe na France.")} />
      <div className="container-page py-10">
        <div className="mb-6 flex flex-wrap gap-2" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={f === t.id} onClick={() => setF(t.id)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${f === t.id ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>{t.label}</button>
          ))}
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((n) => <NewsCard key={n.id} n={n} />)}
        </div>
        {!list.length && <p className="text-muted-foreground">{q.isLoading ? "…" : x("Pas encore de nouvelles ici. Revenez bientôt !", "No news here yet. Come back soon!", "Sango naino te. Bozonga noki!")}</p>}
      </div>
    </>
  );
}
