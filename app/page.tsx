import HomeExperience from "@/components/HomeExperience";
import { getPublicEntries } from "@/lib/content";

export default function HomePage() {
  const latest = getPublicEntries("journal")[0];
  return (
    <HomeExperience
      // Only what the homepage needs crosses to the client, never the markdown body.
      journal={latest ? { slug: latest.slug, title: latest.title, date: latest.date, excerpt: latest.excerpt } : undefined}
      noteCount={getPublicEntries("notes").length}
    />
  );
}
