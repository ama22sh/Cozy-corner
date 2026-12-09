/** Puzzle Mode level list: jigsaw pictures. */
import { Puzzle } from "lucide-react";
import { SceneCard } from "@/components/SceneCard";
import { SceneLevelsLayout } from "@/components/SceneLevelsLayout";
import { puzzleLevels } from "@/game/modeLevels";

export default function PuzzleLevels() {
  return (
    <SceneLevelsLayout title="Puzzle Mode" subtitle="Pick a picture and piece it back together.">
      {(notify) =>
        puzzleLevels.map((lvl, i) => (
          <SceneCard
            key={lvl.id}
            index={i}
            title={lvl.title}
            picture={lvl.picture}
            aspect="5 / 4"
            testId={`puzzle-${lvl.id}`}
            onPlay={() => notify(`${lvl.title} opens soon — the pieces are being cut.`)}
            stats={
              <span className="flex items-center gap-1.5">
                <Puzzle className="w-4 h-4 text-amber-400 fill-amber-400/30" />
                {lvl.pieces.toLocaleString("en-US")} pieces
              </span>
            }
          />
        ))
      }
    </SceneLevelsLayout>
  );
}
