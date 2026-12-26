import { useState } from "react";
import { request, download, type Member } from "./work";
import type { CostResult } from "./cost";

type Translation = {
  text: string;
  target: string;
  elapsed_ms: number;
  characters: number;
};
const words = {
  "hi-IN": [
    "पाली का सारांश",
    "पुष्ट अनियोजित ठहराव",
    "नियोजित विराम",
    "संदिग्ध समय (लागत में शामिल नहीं)",
    "अनुमानित प्रत्यक्ष लागत",
    "अज्ञात",
    "सेकंड",
  ],
  "ta-IN": [
    "பணி நேரச் சுருக்கம்",
    "உறுதிப்படுத்தப்பட்ட திட்டமிடாத நிறுத்தம்",
    "திட்டமிட்ட இடைவேளை",
    "உறுதியாகாத நேரம் (செலவில் சேர்க்கப்படவில்லை)",
    "மதிப்பிடப்பட்ட நேரடிச் செலவு",
    "தெரியவில்லை",
    "விநாடிகள்",
  ],
};
export default function Handover({
  me,
  result,
  cost,
  windowText,
}: {
  me: Member;
  result: CostResult;
  cost: string;
  windowText: string;
}) {
  const [language, choose] = useState<keyof typeof words>("hi-IN");
  const [note, edit] = useState("");
  const [translation, show] = useState<Translation>();
  const [error, fail] = useState("");
  const [pending, wait] = useState(false);
  const labels = words[language];
  const lines = [
    labels[0],
    windowText,
    ...[
      result.eligibleSeconds,
      result.plannedExcludedSeconds,
      result.suspectedSeconds,
    ].map((n, i) => labels[i + 1] + " · " + n + " " + labels[6]),
    labels[4] + " · " + (result.estimatedCostMinor === null ? labels[5] : cost),
  ];
  async function translate() {
    if (pending || !note.trim()) return;
    wait(true);
    fail("");
    show(undefined);
    try {
      show(
        await request<Translation>(
          "handover/translate",
          { target: language, text: note.trim() },
          me.id,
        ),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="handover">
      <summary>Shift handover in Hindi or Tamil</summary>
      <p>
        Review the totals above before sharing. This summary uses local labels
        and the same figures as your shift record.
      </p>
      <label>
        Handover language
        <select
          value={language}
          disabled={pending}
          onChange={(e) => {
            choose(e.target.value as keyof typeof words);
            show(undefined);
            fail("");
          }}
        >
          <option value="hi-IN">Hindi · हिन्दी</option>
          <option value="ta-IN">Tamil · தமிழ்</option>
        </select>
      </label>
      <div lang={language} className="translated">
        <strong>{lines[0]}</strong>
        {lines.slice(1).map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>
      {me.sarvam ? (
        <>
          <label>
            English note for the next shift
            <textarea
              rows={3}
              value={note}
              disabled={pending}
              maxLength={500}
              placeholder="Check the guide rail at the next planned break."
              onChange={(e) => {
                edit(e.target.value);
                show(undefined);
                fail("");
              }}
            />
          </label>
          <p>
            Only the note goes to Sarvam AI when you translate. Omit names,
            credentials, links and confidential details. Check times, units and
            instructions with a fluent colleague. If written numbers differ, the
            download keeps only the English note alongside the local summary.
          </p>
          <button
            type="button"
            disabled={pending || !note.trim()}
            onClick={translate}
          >
            {pending ? "Translating…" : "Translate note with Sarvam AI"}
          </button>
          {error && <p role="alert">{error}</p>}
          {translation && (
            <div role="status">
              <p lang={translation.target}>{translation.text}</p>
              <small>
                Sarvam AI · {translation.characters} characters ·{" "}
                {translation.elapsed_ms} ms
              </small>
            </div>
          )}
        </>
      ) : (
        <p>
          Custom note translation with Sarvam AI is{" "}
          {me.trial
            ? "off in temporary workspaces"
            : "unavailable on this server"}
          . You can still download the local summary.
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          download(
            [
              me.trial ? "Practice data · Local summary" : "Local summary",
              ...lines,
              "",
              ...(me.sarvam && note.trim()
                ? [
                    "English original",
                    note.trim(),
                    "",
                    ...(translation
                      ? [
                          "Machine translation by Sarvam AI. Verify with the English original.",
                          translation.text,
                        ]
                      : ["No translated note included."]),
                  ]
                : []),
            ].join("\n"),
            "venturo-shift-" + language + ".txt",
          )
        }
      >
        Download handover
      </button>
    </details>
  );
}
