import { useState } from "react";
import { Download, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_VERSION, openStore, useServerNotice } from "@/lib/serverConfig";

/**
 * What the server asks the game to show (see lib/serverConfig.ts):
 * a blocking "update needed" screen, an optional-update note and a
 * maintenance note.
 */
export function ServerNotices() {
  const n = useServerNotice();
  const [hideUpdate, setHideUpdate] = useState(false);
  const [hideMaintenance, setHideMaintenance] = useState(false);

  if (n.mustUpdate) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-6" role="alertdialog" aria-modal="true" data-testid="update-required">
        <div className="max-w-sm rounded-md border border-border bg-card p-6 text-center">
          <Download className="mx-auto mb-3 h-8 w-8 text-primary" />
          <h2 className="mb-2 font-serif text-xl text-primary">Time to update</h2>
          <p className="mb-5 text-sm text-muted-foreground">
            This version of Cozy Corner ({APP_VERSION}) is too old to keep playing. Update it from the Play Store; your
            progress stays safe.
          </p>
          <Button className="w-full" onClick={openStore} data-testid="button-update">
            Update
          </Button>
        </div>
      </div>
    );
  }

  const bars = [];
  if (n.maintenance && !hideMaintenance) {
    bars.push(
      <Bar key="m" icon={<Wrench className="h-4 w-4 shrink-0" />} onClose={() => setHideMaintenance(true)} testId="maintenance-note">
        {n.maintenance}
      </Bar>,
    );
  }
  if (n.canUpdate && !hideUpdate) {
    bars.push(
      <Bar key="u" icon={<Download className="h-4 w-4 shrink-0" />} onClose={() => setHideUpdate(true)} testId="update-note">
        A new version is ready.{" "}
        <button type="button" className="underline" onClick={openStore}>
          Update
        </button>
      </Bar>,
    );
  }
  if (!bars.length) return null;
  return <div className="pointer-events-none fixed inset-x-0 top-2 z-[90] flex flex-col items-center gap-2 px-3">{bars}</div>;
}

function Bar({ icon, children, onClose, testId }: { icon: React.ReactNode; children: React.ReactNode; onClose: () => void; testId: string }) {
  return (
    <div className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-md border border-border bg-card/95 px-3 py-2 text-sm shadow-lg" data-testid={testId}>
      {icon}
      <span className="flex-1">{children}</span>
      <button type="button" aria-label="Close" onClick={onClose} className="opacity-70 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
