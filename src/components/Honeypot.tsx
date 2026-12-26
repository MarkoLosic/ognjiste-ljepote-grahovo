const FIELD = "ostavite_prazno";

/** A field people never see. Bots that fill in every input give themselves away. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Ostavite prazno
        <input type="text" name={FIELD} tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" />
      </label>
    </div>
  );
}

export function isBot(form: HTMLFormElement) {
  return Boolean(new FormData(form).get(FIELD));
}

/** Raised by the form_limits migration. */
export function isRateLimited(error: unknown) {
  return (error as { code?: string } | null)?.code === "PT429";
}

export function PrivacyLink({ children }: { children: string }) {
  // A new tab keeps whatever the visitor has already typed.
  return <a className="underline underline-offset-2" href="/privatnost" target="_blank" rel="noopener">{children}</a>;
}
