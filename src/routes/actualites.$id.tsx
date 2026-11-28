import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { seo } from "@/lib/seo";
import { useText } from "@/lib/labels";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate } from "@/lib/news";
import { PageHero, RichText } from "@/components/site/RichText";

export const Route = createFileRoute("/actualites/$id")({
  head: () => seo("Actualité", "Actualité — Fondation Monique Mokelina."),
  component: Page,
});

function Page() {
  const x = useText();
  const { id } = Route.useParams();
  const q = useQuery({
    queryKey: ["news-item", id],
    queryFn: async () => (await supabase.from("news").select("title,excerpt,body,image_url,published_at,place").eq("id", id).eq("published", true).maybeSingle()).data as { title: string; excerpt: string; body: string; image_url: string; published_at: string; place: string } | null,
  });
  const n = q.data;
  return (
    <>
      <PageHero title={n?.title ?? x("Actualité", "News", "Sango")} {...(n ? { intro: `${fmtDate(n.published_at)}${n.place === "CD" ? " · Kinshasa (RDC)" : n.place === "FR" ? " · France" : ""}` } : {})} />
      <article className="container-page max-w-3xl py-10">
        <Link to="/actualites" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="size-4" />{x("Toutes les actualités", "All news", "Sango nyonso")}</Link>
        {q.isLoading && <p>…</p>}
        {!q.isLoading && !n && <p className="text-muted-foreground">{x("Cette actualité n'existe pas ou n'est plus en ligne.", "This news item does not exist or is no longer online.", "Sango oyo ezali te.")}</p>}
        {n && (
          <>
            {n.image_url && <img src={n.image_url} alt="" className="mb-6 w-full rounded-2xl border object-cover" />}
            {n.excerpt && <p className="mb-4 text-lg font-semibold">{n.excerpt}</p>}
            <RichText text={n.body} />
          </>
        )}
      </article>
    </>
  );
}
