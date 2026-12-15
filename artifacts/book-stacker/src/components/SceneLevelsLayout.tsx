/** Shared page frame for the Discovery and Puzzle level lists. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BooksMeter } from "@/components/BooksMeter";

export function SceneLevelsLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: (notify: (msg: string) => void) => ReactNode;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = (msg: string) => {
    setNotice(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(null), 2600);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="min-h-screen pb-16">
      <div className="sticky top-0 z-30 bg-background/85 backdrop-blur border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link href="/modes">
            <Button variant="ghost" size="sm" data-testid="button-back-scenes">
              <ArrowLeft className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Modes</span>
            </Button>
          </Link>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-primary truncate">{title}</h1>
          <div className="flex-1" />
          <BooksMeter />
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4">
        <p className="mt-5 mb-6 font-serif italic text-muted-foreground">{subtitle}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">{children(notify)}</div>
      </div>

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full font-serif text-sm text-amber-100 border border-amber-500/50"
            style={{ background: "hsl(22 45% 12% / .95)", boxShadow: "0 8px 22px rgba(0,0,0,.55)" }}
            data-testid="scene-notice"
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
