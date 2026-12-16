"use client";

import { useCallback, useState } from "react";
import { useLenis } from "@/hooks/useLenis";
import OpeningAnimation from "@/components/OpeningAnimation";
import ScreeningRoom from "@/sections/ScreeningRoom";
import type { HomeJournalEntry } from "@/sections/ScreeningRoom";

export default function HomeExperience({ journal, noteCount }: { journal?: HomeJournalEntry; noteCount: number }) {
  const [openingDone, setOpeningDone] = useState(false);
  const lenisRef = useLenis();

  const handleOpeningComplete = useCallback(() => setOpeningDone(true), []);

  return (
    <div className="home-experience">
      <OpeningAnimation onComplete={handleOpeningComplete} />
      <div style={{ opacity: openingDone ? 1 : 0.92, transition: "opacity 0.9s ease" }}>
        <main>
          <ScreeningRoom journal={journal} noteCount={noteCount} lenisRef={lenisRef} />
        </main>
      </div>
    </div>
  );
}
