import { CONTACT_EMAIL, CONTACT_PHONE, hasContactChannel } from "@/lib/contact";

/**
 * The reachable-operator sentence for the legal pages. When a contact
 * channel is configured it prints it; until then it says so plainly, so the
 * privacy promise never depends on details nobody published.
 */
export function ContactNote({ variant }: { variant: "rights" | "help" }) {
  if (!hasContactChannel) {
    // A production build cannot ship without a contact channel (next.config.ts
    // fails the build). This fallback only covers local development and tests
    // and still tells the person what to quote with a privacy request.
    return variant === "rights" ? (
      <>Quote your comparison id in any request you make.</>
    ) : (
      <>Quote your comparison reference if you have one.</>
    );
  }

  return (
    <>
      Email{" "}
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="inline-flex min-h-11 items-center -my-2.5 px-0.5 underline underline-offset-4 transition-colors duration-micro ease-ui active:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {CONTACT_EMAIL}
      </a>
      {CONTACT_PHONE ? (
        <>
          {" "}
          or call{" "}
          <a
            href={`tel:${CONTACT_PHONE.replace(/[\s()-]/g, "")}`}
            className="inline-flex min-h-11 items-center -my-2.5 px-0.5 underline underline-offset-4 transition-colors duration-micro ease-ui active:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {CONTACT_PHONE}
          </a>
        </>
      ) : null}
      {variant === "rights"
        ? ", quoting your comparison id so the right record can be found."
        : " and quote your comparison reference if you have one."}
    </>
  );
}
