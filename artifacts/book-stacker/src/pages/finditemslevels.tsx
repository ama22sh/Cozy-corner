/** Discovery Mode level list: hidden-item scenes. */
import { Clock, Puzzle } from "lucide-react";
import { SceneCard } from "@/components/SceneCard";
import { SceneLevelsLayout } from "@/components/SceneLevelsLayout";
import { discoveryLevels } from "@/game/modeLevels";

function fmt(sec: number) {
  return `${Math.floor(sec / 60).toString().padStart(2, "0")}:${(sec % 60).toString().padStart(2, "0")}`;
}

export default function FindItemsLevels() {
  return (
    <SceneLevelsLayout title="Discovery Mode" subtitle="Step into a room and find every hidden item before time runs out.">
      {(notify) =>
        discoveryLevels.map((lvl, i) => (
          <SceneCard
            key={lvl.id}
            index={i}
            title={lvl.title}
            picture={lvl.picture}
            aspect="1 / 1"
            testId={`discovery-${lvl.id}`}
            onPlay={() => notify(`${lvl.title} opens soon — the hunt is being prepared.`)}
            stats={
              <>
                <span className="flex items-center gap-1.5">
                  <Puzzle className="w-4 h-4 text-amber-400 fill-amber-400/30" /> 0 / {lvl.items}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-400" /> {fmt(lvl.timeLimit)}
                </span>
              </>
            }
          />
        ))
      }
    </SceneLevelsLayout>
  );
}
