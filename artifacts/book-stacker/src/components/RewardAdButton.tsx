import { useState } from "react";
import { Clapperboard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adsAvailable, useRewardedLeft, watchRewardedAd } from "@/lib/ads";

/**
 * "Watch an ad for …" button. Shows nothing where there are no ads (a plain
 * browser). `onReward` runs only when the ad was watched to the end.
 */
export function RewardAdButton({
  label,
  onReward,
  testId,
  className = "",
}: {
  label: string;
  onReward: () => void;
  testId: string;
  className?: string;
}) {
  const left = useRewardedLeft();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!adsAvailable()) return null;
  const out = left <= 0;

  const watch = async () => {
    setBusy(true);
    setNote(null);
    const r = await watchRewardedAd();
    setBusy(false);
    if (r === "rewarded") onReward();
    else if (r === "closed") setNote("The ad was closed early, so no reward this time.");
    else setNote("No ad is available right now. Please try again later.");
  };

  return (
    <div className={className}>
      <Button
        variant="secondary"
        className="w-full"
        disabled={busy || out}
        onClick={() => void watch()}
        data-testid={testId}
      >
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Clapperboard className="w-4 h-4 mr-2" />}
        {busy ? "Loading ad…" : out ? "No more ads today" : label}
      </Button>
      {note && (
        <p className="mt-1.5 text-xs text-muted-foreground" data-testid={`${testId}-note`}>
          {note}
        </p>
      )}
    </div>
  );
}
