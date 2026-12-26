import { useEffect } from "react";
import Nav from "./Nav";

function Privacy() {
  return (
    <>
      <h2>What stays on your device</h2>
      <p>
        Recordings and camera feeds are screened in your browser. Your device
        connects directly to any gateway you choose. We do not routinely upload
        video. A downloaded report stays under your control. Keep it somewhere
        private.
      </p>
      <h2>What the service stores</h2>
      <p>
        Venturo Tech uses Render for hosting and PostgreSQL for records. Account
        data includes your email, password verifier, permissions, authentication
        settings, sessions and security events. We use these to sign you in,
        limit abuse and operate the pilot. An essential secure cookie identifies
        your session for up to 12 hours. Infrastructure providers may process
        connection details such as your IP address.
      </p>
      <p>
        Saving an observation, preset or shift sends its contents to the
        service. Shift records include revisions, times, labels, rates and the
        reason for the rate. A recipient you choose can view and export a shared
        record, see your email and see later updates. Check the address before
        sharing. Revocation stops future access through the service but cannot
        recall copies.
      </p>
      <h2>Downloading your shifts</h2>
      <p>
        You can download one page of saved shifts or up to 200 of your own
        shifts across all pages in one JSON file. Files can include labels,
        times, rates and cost estimates. They exclude unsaved edits, past
        revisions, recipient lists, translation notes and records shared with
        you. Use separate page downloads above 200 shifts. Downloads are
        unencrypted files on your device. Store them privately. Signing out,
        ending a trial or revoking access cannot erase those copies.
      </p>
      <h2>Optional processing</h2>
      <ul>
        <li>
          Cloud review can send measurements and approved outcomes to Meko for
          memory and to NVIDIA for assistance. Enabling image review can also
          send selected frames. Check automatic review settings before starting
          a feed.
        </li>
        <li>
          Dictation or speech features may send audio or alert text to
          AssemblyAI. Email verification and alerts use your address and the
          message contents through the configured mail provider.
        </li>
        <li>
          Local Hindi and Tamil summaries use fixed labels. If available,
          translating an English note sends only that note and language settings
          to Sarvam AI. Venturo does not save the note in your shift record. Do
          not include names, links, credentials or confidential details.
        </li>
      </ul>
      <p>
        Leave optional services off for local processing. Providers may process
        data in other countries under their own retention terms. Turning off an
        option stops future requests and cannot recall earlier disclosures.
      </p>
      <h2>Retention and your choices</h2>
      <p>
        Temporary practice accounts expire after 30 minutes. Ending a trial
        removes its records. Expired records are cleared at the next trial
        start. Standard account records, revisions and security logs can remain
        until removed or the pilot database is retired. We do not promise a
        fixed deletion period or permanent storage. Export records you need.
      </p>
      <p>
        Use your workspace to clear observation history, end sessions and change
        alert settings. Revoke device permissions in your browser. For access,
        correction, deletion or a privacy concern, contact your site
        administrator. The pilot contact is listed below. Never include footage,
        passwords or recovery codes in a request.
      </p>
    </>
  );
}
function Terms() {
  return (
    <>
      <h2>Who may use the pilot</h2>
      <p>
        Venturo Tech is a free supervised inspection pilot operated by
        RafalW3bCraft. Use it only if you can accept these terms and have
        permission to work with the equipment, records and footage involved. If
        you use it for an organisation, you must have authority to do so. Stop
        using the service if you disagree.
      </p>
      <h2>People make the decisions</h2>
      <p>
        Movement and lighting changes are clues. A person must verify
        interruptions, defect labels, translations and costs. Keep all plant
        safeguards and independent inspections in place. Do not use this service
        for emergency response, machine control, worker identification, employee
        evaluation or continuous unattended monitoring. Sampling can stop when a
        tab is hidden or closed.
      </p>
      <h2>Your account and materials</h2>
      <p>
        Use accurate account details and protect your credentials. You retain
        your material and permit processing only as needed to provide your
        chosen features. Obtain necessary permissions before recording or
        sharing. Use fictional data for temporary accounts. Do not upload
        confidential footage or use the shared pilot for operational plant
        records.
      </p>
      <p>
        Do not interfere with other users, evade limits, automate bulk signups,
        probe accounts, overload the service or submit unlawful content. We may
        limit or suspend access for misuse or to protect the service.
      </p>
      <h2>Sharing and exports</h2>
      <p>
        Only share records with authorised colleagues. A new recipient gets
        read-only access to the reviewed record, including later saved updates,
        until access is revoked. Check the address and permissions before
        sharing. Protect downloaded files and remove copies from shared devices.
      </p>
      <h2>Costs, availability and responsibility</h2>
      <p>
        There is no subscription or automatic billing. Trial allowances can
        change. Direct cost is an estimate based on inputs you supply. Confirm
        it against your records before taking action. The pilot may go offline,
        change or end. Export important work. We cannot guarantee accuracy,
        availability, delivery of alerts or recovery of lost data.
      </p>
      <p>
        The service is supplied as available. To the extent permitted by
        applicable law, the operator disclaims implied warranties and liability
        for indirect losses. These terms preserve rights and liabilities that
        law does not allow either party to exclude. The repository licence
        governs source code separately. Media may have separate licences.
      </p>
      <h2>Ending use and changes</h2>
      <p>
        You can stop using the pilot at any time. Sign out, revoke shared
        records and request account removal through your administrator. We will
        post updates here with a new effective date. Review material changes
        before continuing.
      </p>
    </>
  );
}
export default function Policy({ privacy }: { privacy: boolean }) {
  const title = privacy ? "Privacy notice" : "Pilot terms of use";
  useEffect(() => {
    document.title = title + " · Venturo Tech";
  }, [title]);
  return (
    <div className="desk policy">
      <Nav />
      <main>
        <small>VENTURO TECH · EFFECTIVE 26 DECEMBER 2026</small>
        <h1>{title}</h1>
        {privacy ? <Privacy /> : <Terms />}
        <h2>Contact</h2>
        <p>
          Contact the{" "}
          <a href="https://github.com/RafalW3bCraft">
            pilot operator, RafalW3bCraft
          </a>
          , through the contact details on the operator profile or your site
          administrator. Request a private channel before sending account
          details. Do not post personal data in public issues.
        </p>
        <a href={privacy ? "/terms" : "/privacy"}>
          {privacy ? "Terms of use" : "Privacy notice"}
        </a>{" "}
        · <a href="/account">Return to workspace</a>
      </main>
    </div>
  );
}
