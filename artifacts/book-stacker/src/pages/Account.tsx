import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, BadgeCheck, KeyRound, Loader2, LogOut, Mail, Pencil, Trash2 } from "lucide-react";
import { panelCard, panelClass } from "@/lib/panelLook";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePageSkin } from "@/lib/skin";
import { signedOutEmail } from "@/lib/cloud";
import {
  AccountError,
  changePassword,
  createAccount,
  deleteAccount,
  fetchAccount,
  forgotPassword,
  rename,
  resetPassword,
  sendVerifyCode,
  signIn,
  signInWithGoogle,
  signOut,
  verifyEmail,
  type Account as AccountT,
  type ProgressSummary,
  type SaveChoice,
} from "@/lib/account";
import { GoogleCancelled, nativeGoogleAvailable, nativeGoogleSignIn } from "@/lib/native";
import { finishWelcome, setWelcomeStart, welcomeStart } from "@/lib/welcome";
import { DayRoomBackdrop } from "@/pages/Welcome";

/** In the Android app; in development a stand-in token tries the same flow in the browser. */
const GOOGLE_HERE = nativeGoogleAvailable() || import.meta.env.DEV;
async function googleToken(): Promise<string> {
  if (nativeGoogleAvailable()) return nativeGoogleSignIn();
  const id = window.prompt("Development only: a made-up Google account id", "tester1");
  if (!id) throw new GoogleCancelled();
  return `dev-google:${id}`;
}

type View =
  | { name: "loading" }
  | { name: "offline"; message: string }
  | { name: "home" }
  | { name: "register" }
  | { name: "signin" }
  | { name: "forgot" }
  | { name: "reset"; email: string }
  | { name: "verify"; justCreated: boolean; emailSent: boolean }
  | { name: "password" }
  | { name: "rename" }
  | { name: "choose"; choice: SaveChoice }
  | { name: "confirm-signout" }
  | { name: "confirm-delete" }
  | { name: "welcome-google" };

const message = (e: unknown) => (e instanceof AccountError ? e.message : "Something went wrong. Please try again.");

export default function Account() {
  usePageSkin();
  const [view, setView] = useState<View>({ name: "loading" });
  const [account, setAccount] = useState<AccountT | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const signedOutAs = signedOutEmail();
  // Opened from the welcome screen: start on that form, and go back (or on to
  // the game) instead of showing this page's home.
  const [welcome] = useState(() => welcomeStart());
  const [, navigate] = useLocation();
  const leaveWelcome = (signedIn: boolean) => {
    if (signedIn) finishWelcome();
    setWelcomeStart(null);
    navigate("/");
  };

  const load = () => {
    setView({ name: "loading" });
    fetchAccount()
      .then((a) => {
        setAccount(a);
        if (welcome && !a.isGuest) return leaveWelcome(true);
        if (welcome) return setView(welcome === "google" ? { name: "welcome-google" } : welcome === "signin" ? { name: "signin" } : { name: "register" });
        setView({ name: "home" });
      })
      .catch((e) => setView({ name: "offline", message: message(e) }));
  };
  useEffect(load, []);

  const go = (v: View, note: string | null = null) => {
    if (welcome && v.name === "home") return leaveWelcome(!!account && !account.isGuest);
    setNotice(note);
    setView(v);
  };

  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  /** Runs Google sign-in. */
  const google = async () => {
    setGoogleBusy(true);
    setGoogleError(null);
    try {
      const r = await signInWithGoogle(await googleToken());
      if (r.kind === "choose") go({ name: "choose", choice: r.choice });
      else load();
    } catch (e) {
      if (!(e instanceof GoogleCancelled)) setGoogleError(e instanceof Error ? e.message : message(e));
    } finally {
      setGoogleBusy(false);
    }
  };
  const googleButton = (label: string) =>
    GOOGLE_HERE && (
      <>
        <Button variant="outline" className="w-full bg-white text-neutral-800 hover:bg-neutral-100" disabled={googleBusy} onClick={() => void google()} data-testid="button-google">
          {googleBusy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <GoogleG />}
          {googleBusy ? "Please wait…" : label}
        </Button>
        {googleError && (
          <p className="text-sm text-destructive" role="alert" data-testid="google-error">
            {googleError}
          </p>
        )}
      </>
    );

  // From the welcome screen, Google sign-in starts straight away.
  const [googleStarted, setGoogleStarted] = useState(false);
  useEffect(() => {
    if (view.name === "welcome-google" && !googleStarted) {
      setGoogleStarted(true);
      void google();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.name]);

  return (
    <div className={welcome ? "fixed inset-0 overflow-y-auto" : "ocean-page min-h-screen"} data-welcome={welcome ? "1" : undefined}>
      {welcome && (
        <div className="fixed inset-0 -z-0">
          <DayRoomBackdrop />
          {/* Dimmed like the pause menu, so the card stands out. */}
          <div className="absolute inset-0" style={{ background: "rgba(10,6,3,.55)", backdropFilter: "blur(2px)" }} />
        </div>
      )}
      <div className="relative min-h-screen px-4 py-8 max-w-md mx-auto">
        <div className="flex items-center gap-3 mb-8">
          {welcome ? (
            <Button variant="ghost" size="sm" className="bg-[#2a1708]/75 text-amber-50 hover:bg-[#2a1708]/90" onClick={() => leaveWelcome(false)} data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back
            </Button>
          ) : (
            <Link href="/settings">
              <Button variant="ghost" size="sm" data-testid="button-back">
                <ArrowLeft className="w-4 h-4 mr-1" />
                Settings
              </Button>
            </Link>
          )}
          <h1 className={welcome ? "font-display text-3xl welcome-title" : "font-serif font-bold text-3xl"}>{welcome ? "Cozy Corner" : "Account"}</h1>
        </div>

        {notice && (
          <p className="mb-4 rounded-md border border-primary/40 bg-primary/10 p-3 text-sm" data-testid="account-notice">
            {notice}
          </p>
        )}

        {view.name === "loading" && (
          <section className={`rounded-2xl border-2 p-8 flex flex-col items-center gap-3 ${panelClass()}`} style={panelCard()} data-testid="account-loading">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading…</p>
          </section>
        )}

        {view.name === "welcome-google" && (
          <Card title="Continue with Google">
            <div className="space-y-2">
              {googleButton("Continue with Google")}
              <Button variant="ghost" className="w-full" onClick={() => leaveWelcome(false)}>
                Back
              </Button>
            </div>
          </Card>
        )}

        {view.name === "offline" && (
          <Card title="Can't reach your account">
            <p className="text-sm mb-4">{view.message}</p>
            <Button className="w-full" onClick={load}>
              Try again
            </Button>
          </Card>
        )}

        {view.name === "home" && account?.isGuest && (
          <Card title="You're playing as a guest">
            {signedOutAs && (
              <p className="text-sm mb-3 rounded-md border border-amber-400/60 p-3" data-testid="signed-out-notice">
                You were signed out of {signedOutAs}, maybe because its password was changed. Sign in again to carry on
                with that account.
              </p>
            )}
            <p className="text-sm text-muted-foreground mb-4">
              Your progress is backed up, but only this device can get it back. Create an account to keep it safe if you
              lose or change your phone, and to play on other devices.
            </p>
            <div className="space-y-2">
              {googleButton("Continue with Google")}
              <Button className="w-full" onClick={() => go({ name: "register" })} data-testid="button-register">
                Create account with email
              </Button>
              <Button variant="outline" className="w-full" onClick={() => go({ name: "signin" })} data-testid="button-signin">
                I already have an account
              </Button>
            </div>
          </Card>
        )}

        {view.name === "home" && account && !account.isGuest && (
          <Card title={account.displayName ?? "Your account"}>
            <dl className="text-sm space-y-2 mb-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 shrink-0" />
                <span className="break-all" data-testid="account-email">
                  {account.email}
                </span>
                {account.emailVerified ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400" data-testid="email-verified">
                    <BadgeCheck className="w-4 h-4" /> Confirmed
                  </span>
                ) : (
                  <span className="text-xs text-amber-400">Not confirmed</span>
                )}
              </div>
              {account.google && (
                <p className="flex items-center gap-2 text-muted-foreground" data-testid="google-linked">
                  <GoogleG /> Signed in with Google
                </p>
              )}
            </dl>
            <div className="space-y-2">
              {!account.emailVerified && (
                <Button className="w-full" onClick={() => go({ name: "verify", justCreated: false, emailSent: false })} data-testid="button-verify">
                  <BadgeCheck className="w-4 h-4 mr-2" /> Confirm my email
                </Button>
              )}
              <Button variant="outline" className="w-full" onClick={() => go({ name: "rename" })} data-testid="button-rename">
                <Pencil className="w-4 h-4 mr-2" /> Change name
              </Button>
              {account.hasPassword && (
                <Button variant="outline" className="w-full" onClick={() => go({ name: "password" })} data-testid="button-password">
                  <KeyRound className="w-4 h-4 mr-2" /> Change password
                </Button>
              )}
              {!account.google && googleButton("Add Google sign-in")}
              <Button variant="outline" className="w-full" onClick={() => go({ name: "confirm-signout" })} data-testid="button-signout">
                <LogOut className="w-4 h-4 mr-2" /> Sign out
              </Button>
            </div>
          </Card>
        )}

        {view.name === "home" && account && (
          <div className="mt-6">
            <Button
              variant="ghost"
              className="w-full text-destructive"
              onClick={() => go({ name: "confirm-delete" })}
              data-testid="button-delete"
            >
              <Trash2 className="w-4 h-4 mr-2" /> Delete {account.isGuest ? "my data" : "my account"}
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground break-all">Player ID: {account.playerId}</p>
          </div>
        )}

        {view.name === "register" && (
          <RegisterForm
            onCancel={() => go({ name: "home" })}
            onDone={(a, emailSent) => {
              setAccount(a);
              go({ name: "verify", justCreated: true, emailSent });
            }}
          />
        )}

        {view.name === "signin" && (
          <SignInForm
            onCancel={() => go({ name: "home" })}
            onForgot={() => go({ name: "forgot" })}
            onChoose={(choice) => go({ name: "choose", choice })}
            onDone={() => load()}
          />
        )}

        {view.name === "forgot" && (
          <ForgotForm onCancel={() => go({ name: "signin" })} onSent={(email) => go({ name: "reset", email }, "If that email has an account, we've sent it a 6-digit code.")} />
        )}

        {view.name === "reset" && (
          <ResetForm
            email={view.email}
            onCancel={() => go({ name: "signin" })}
            onDone={() => go({ name: "signin" }, "Your password is changed. Sign in with your new password.")}
          />
        )}

        {view.name === "verify" && (
          <VerifyForm
            justCreated={view.justCreated}
            emailSent={view.emailSent}
            email={account?.email ?? ""}
            onLater={() => go({ name: "home" })}
            onDone={(a) => {
              setAccount(a);
              go({ name: "home" }, "Your email is confirmed.");
            }}
          />
        )}

        {view.name === "password" && (
          <PasswordForm onCancel={() => go({ name: "home" })} onDone={() => go({ name: "home" }, "Password changed. Your other devices are signed out.")} />
        )}

        {view.name === "rename" && account && (
          <RenameForm
            current={account.displayName ?? ""}
            onCancel={() => go({ name: "home" })}
            onDone={(a) => {
              setAccount(a);
              go({ name: "home" });
            }}
          />
        )}

        {view.name === "choose" && <ChooseSave choice={view.choice} onCancelled={() => go({ name: "home" })} />}

        {view.name === "confirm-signout" && (
          <Confirm
            title="Sign out?"
            body="Your progress is saved in your account. This device will start fresh as a guest until you sign in again."
            action="Sign out"
            onCancel={() => go({ name: "home" })}
            run={signOut}
          />
        )}

        {view.name === "confirm-delete" && account && (
          <Confirm
            title={account.isGuest ? "Delete your data?" : "Delete your account?"}
            body={
              account.isGuest
                ? "This deletes your cloud backup and this device's progress. It can't be undone."
                : "This deletes your account, its cloud backup and this device's progress, for good. It can't be undone."
            }
            action="Delete for good"
            destructive
            onCancel={() => go({ name: "home" })}
            run={deleteAccount}
          />
        )}
      </div>
    </div>
  );
}

/* ───────────── Pieces ───────────── */

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    // The pause menu's card (pages/Game.tsx GameDialog): same wood / porcelain look.
    <section
      className={`rounded-2xl border-2 p-6 [&_input]:bg-black/30 [&_input]:border-amber-100/35 [&_input]:text-amber-50 ${panelClass()}`}
      style={panelCard()}
    >
      <h2 className="font-serif text-3xl mb-4 text-primary text-center">{title}</h2>
      {children}
    </section>
  );
}

/** A form with a busy state and an error line. */
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = (fn: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

function Field(props: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  hint?: string;
  inputMode?: "numeric" | "email";
  maxLength?: number;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={props.id}>{props.label}</Label>
      <Input
        id={props.id}
        type={props.type ?? "text"}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        maxLength={props.maxLength}
        data-testid={`input-${props.id}`}
      />
      {props.hint && <p className="text-xs text-muted-foreground">{props.hint}</p>}
    </div>
  );
}

function FormCard(props: {
  title: string;
  intro?: ReactNode;
  busy: boolean;
  error: string | null;
  submitLabel: string;
  onSubmit: (e: FormEvent) => void;
  onCancel?: () => void;
  cancelLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Card title={props.title}>
      {props.intro && <div className="text-sm text-muted-foreground mb-4">{props.intro}</div>}
      <form onSubmit={props.onSubmit} className="space-y-3" noValidate>
        {props.children}
        {props.error && (
          <p className="text-sm text-destructive" role="alert" data-testid="form-error">
            {props.error}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          {props.onCancel && (
            <Button type="button" variant="outline" className="flex-1" onClick={props.onCancel} disabled={props.busy}>
              {props.cancelLabel ?? "Back"}
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={props.busy} data-testid="button-submit">
            {props.busy ? "Please wait…" : props.submitLabel}
          </Button>
        </div>
      </form>
      {props.footer}
    </Card>
  );
}

function RegisterForm({ onCancel, onDone }: { onCancel: () => void; onDone: (a: AccountT, emailSent: boolean) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  return (
    <FormCard
      title="Create account"
      intro="Everything you've played so far comes with you."
      busy={busy}
      error={error}
      submitLabel="Create account"
      onCancel={onCancel}
      onSubmit={submit(async () => {
        // Shown in the profile instead of the email (same rules as the server).
        const n = name.trim();
        if (n.length < 2) throw new AccountError("Please enter a name (at least 2 characters).");
        if (!/^[\p{L}\p{N} _.'-]+$/u.test(n)) throw new AccountError("Names can use letters, numbers, spaces and . _ ' -");
        const r = await createAccount(email, password, n);
        onDone(r.account, r.emailSent);
      })}
    >
      <Field id="name" label="Name" value={name} onChange={setName} autoComplete="nickname" maxLength={24} hint="Shown on your profile." />
      <Field id="email" label="Email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="email" />
      <Field id="password" label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters." />
    </FormCard>
  );
}

/** Google's "G" mark, for Google sign-in buttons. */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="mr-2 h-4 w-4 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function SignInForm(props: { onCancel: () => void; onForgot: () => void; onChoose: (c: SaveChoice) => void; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  return (
    <FormCard
      title="Sign in"
      busy={busy}
      error={error}
      submitLabel="Sign in"
      onCancel={props.onCancel}
      onSubmit={submit(async () => {
        const choice = await signIn(email, password);
        if (choice) props.onChoose(choice);
        else props.onDone();
      })}
      footer={
        <button type="button" className="mt-4 text-sm underline text-muted-foreground" onClick={props.onForgot} data-testid="link-forgot">
          Forgot your password?
        </button>
      }
    >
      <Field id="email" label="Email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="email" />
      <Field id="password" label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
    </FormCard>
  );
}

function ForgotForm({ onCancel, onSent }: { onCancel: () => void; onSent: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const { busy, error, submit } = useSubmit();
  return (
    <FormCard
      title="Forgot password"
      intro="We'll email you a 6-digit code to set a new password."
      busy={busy}
      error={error}
      submitLabel="Send code"
      onCancel={onCancel}
      onSubmit={submit(async () => {
        await forgotPassword(email);
        onSent(email);
      })}
    >
      <Field id="email" label="Email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="email" />
    </FormCard>
  );
}

function ResetForm({ email, onCancel, onDone }: { email: string; onCancel: () => void; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  return (
    <FormCard
      title="Set a new password"
      intro={<>Enter the code we sent to {email}. It works for 15 minutes.</>}
      busy={busy}
      error={error}
      submitLabel="Save new password"
      onCancel={onCancel}
      onSubmit={submit(async () => {
        await resetPassword(email, code, password);
        onDone();
      })}
    >
      <Field id="code" label="Code" inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" maxLength={6} />
      <Field id="password" label="New password" type="password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters." />
    </FormCard>
  );
}

function VerifyForm(props: { justCreated: boolean; emailSent: boolean; email: string; onLater: () => void; onDone: (a: AccountT) => void }) {
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(props.emailSent);
  const { busy, error, submit } = useSubmit();
  const resend = useSubmit();
  return (
    <FormCard
      title={props.justCreated ? "Account created!" : "Confirm your email"}
      intro={
        sent ? (
          <>We sent a 6-digit code to {props.email}. Enter it to confirm your email; you'll need it if you ever forget your password.</>
        ) : (
          <>Confirm {props.email} so you can reset your password if you ever forget it.</>
        )
      }
      busy={busy}
      error={error ?? resend.error}
      submitLabel="Confirm"
      onCancel={props.onLater}
      cancelLabel="Later"
      onSubmit={submit(async () => props.onDone(await verifyEmail(code)))}
      footer={
        <button
          type="button"
          className="mt-4 text-sm underline text-muted-foreground disabled:opacity-50"
          disabled={resend.busy}
          onClick={() =>
            void resend.submit(async () => {
              await sendVerifyCode();
              setSent(true);
            })()
          }
          data-testid="button-resend"
        >
          {sent ? "Send a new code" : "Send me a code"}
        </button>
      }
    >
      <Field id="code" label="Code" inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" maxLength={6} />
    </FormCard>
  );
}

function PasswordForm({ onCancel, onDone }: { onCancel: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const { busy, error, submit } = useSubmit();
  return (
    <FormCard
      title="Change password"
      busy={busy}
      error={error}
      submitLabel="Change password"
      onCancel={onCancel}
      onSubmit={submit(async () => {
        await changePassword(current, next);
        onDone();
      })}
    >
      <Field id="current" label="Current password" type="password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <Field id="new" label="New password" type="password" value={next} onChange={setNext} autoComplete="new-password" hint="At least 8 characters." />
    </FormCard>
  );
}

function RenameForm({ current, onCancel, onDone }: { current: string; onCancel: () => void; onDone: (a: AccountT) => void }) {
  const [name, setName] = useState(current);
  const { busy, error, submit } = useSubmit();
  return (
    <FormCard title="Change name" busy={busy} error={error} submitLabel="Save" onCancel={onCancel} onSubmit={submit(async () => onDone(await rename(name)))}>
      <Field id="name" label="Name" value={name} onChange={setName} autoComplete="nickname" maxLength={24} />
    </FormCard>
  );
}

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

function Summary({ title, s }: { title: string; s: ProgressSummary }) {
  return (
    <div className="flex-1 rounded-md border border-border p-3 text-sm">
      <p className="font-medium mb-1">{title}</p>
      <p>{plural(s.levels, "level")}</p>
      <p>{plural(s.stars, "star")}</p>
      <p>{plural(s.coins, "coin")}</p>
    </div>
  );
}

function ChooseSave({ choice, onCancelled }: { choice: SaveChoice; onCancelled: () => void }) {
  const { busy, error, submit } = useSubmit();
  return (
    <Card title="Which progress do you want?">
      <p className="text-sm text-muted-foreground mb-4">
        This device and your account both have progress. Pick one to keep. The other one will be replaced.
      </p>
      <div className="flex gap-2 mb-4" data-testid="save-summaries">
        <Summary title="This device" s={choice.device} />
        <Summary title="Your account" s={choice.account} />
      </div>
      {error && <p className="text-sm text-destructive mb-2">{error}</p>}
      <div className="space-y-2">
        <Button className="w-full" disabled={busy} onClick={() => void submit(async () => choice.useAccount())()} data-testid="button-use-account">
          Use my account's progress
        </Button>
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() =>
            void submit(async () => {
              await choice.keepDevice();
              window.location.reload();
            })()
          }
          data-testid="button-keep-device"
        >
          Keep this device's progress
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          disabled={busy}
          onClick={() =>
            void submit(async () => {
              await choice.cancel();
              onCancelled();
            })()
          }
        >
          Cancel, don't sign in
        </Button>
      </div>
    </Card>
  );
}

function Confirm(props: { title: string; body: string; action: string; destructive?: boolean; onCancel: () => void; run: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit();
  return (
    <Card title={props.title}>
      <p className="text-sm mb-4">{props.body}</p>
      {error && <p className="text-sm text-destructive mb-2">{error}</p>}
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={props.onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant={props.destructive ? "destructive" : "default"}
          className="flex-1"
          disabled={busy}
          onClick={() => void submit(props.run)()}
          data-testid="button-confirm"
        >
          {busy ? "Please wait…" : props.action}
        </Button>
      </div>
    </Card>
  );
}
