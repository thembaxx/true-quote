"use client";
import { useState } from "react";
import type { InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";

const guides = {
  en: {
    name: "English",
    month: "Indicative monthly amount",
    medical:
      "A co-payment is the part of a bill you pay yourself. Ask which hospitals you can use.",
    insurance: "An excess is the amount you pay towards a claim. Ask when it applies.",
    credit:
      "Check the fees and how much you will pay in total. A monthly figure alone does not tell you the total.",
    excess: "Excess",
    gp: "GP co-payment",
    fee: "Once-off initiation fee",
  },
  af: {
    name: "Afrikaans",
    month: "Geskatte maandelikse bedrag",
    medical:
      "’n Bybetaling is die deel van die rekening wat jy self betaal. Vra watter hospitale jy kan gebruik.",
    insurance: "Die bybetaling is die bedrag wat jy self vir ’n eis betaal. Vra wanneer dit geld.",
    credit:
      "Kontroleer die fooie en hoeveel jy altesaam sal betaal. Die maandbedrag alleen wys nie die volle koste nie.",
    excess: "Bybetaling per eis",
    gp: "Bybetaling vir ’n huisdokter",
    fee: "Eenmalige aanvangsfooi",
  },
  zu: {
    name: "isiZulu",
    month: "Inani elilinganiselwe ngenyanga",
    medical:
      "Inkokhelo eyengeziwe yingxenye yesikweletu ozikhokhela yona. Buza ukuthi yiziphi izibhedlela ongazisebenzisa.",
    insurance:
      "Uma ufaka isicelo sesinxephezelo, kungase kudingeke ukhokhe ingxenye yezindleko. Buza ukuthi lokhu kwenzeka nini.",
    credit:
      "Hlola izimali ezikhokhiswayo nokuthi uzokhokha malini sekukonke. Inani lanyanga zonke lilodwa alibonisi zonke izindleko.",
    excess: "Ingxenye oyikhokhayo uma ufaka isicelo sesinxephezelo",
    gp: "Ingxenye oyikhokhayo uma uvakashela udokotela",
    fee: "Imali yokuvula ekhokhwa kanye",
  },
  xh: {
    name: "isiXhosa",
    month: "Imali eqikelelweyo ngenyanga",
    medical:
      "Intlawulo eyongezelelweyo yinxalenye yetyala ozihlawulela yona. Buza ukuba zeziphi izibhedlele onokuzisebenzisa.",
    insurance:
      "Xa ufaka ibango, kusenokufuneka uhlawule inxalenye yeendleko. Buza ukuba oku kwenzeka nini.",
    credit:
      "Jonga imirhumo nemali oza kuyihlawula iyonke. Imali yenyanga iyodwa ayibonisi zonke iindleko.",
    excess: "Inxalenye oyihlawulayo xa ufaka ibango",
    gp: "Inxalenye oyihlawulayo xa undwendwela ugqirha",
    fee: "Umrhumo wokuqalisa ohlawulwa kanye",
  },
};
export function OfferGuide({ offer }: { offer: InlineOffer }) {
  const [lang, setLang] = useState<keyof typeof guides>("en");
  const guide = guides[lang];
  const [key, label] =
    offer.category === "medical"
      ? ["gpCopayZar", guide.gp]
      : offer.category === "insurance"
        ? ["excessZar", guide.excess]
        : ["initiationFeeZar", guide.fee];
  const amount = offer.attributes?.[key];
  return (
    <details>
      <summary className="cursor-pointer min-h-11 py-2 font-medium">Explain in my language</summary>
      <label>
        Short guide
        <select
          className="ml-2 min-h-11 rounded-input border border-line-strong bg-shell px-3"
          value={lang}
          onChange={(e) => setLang(e.target.value as keyof typeof guides)}
        >
          {Object.entries(guides).map(([code, g]) => (
            <option key={code} value={code}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <div className="space-y-2 py-2" lang={lang} aria-live="polite">
        <p>{guide[offer.category]}</p>
        {amount !== undefined && (
          <p className="text-catch">
            {label} · {formatZar(amount)}
          </p>
        )}
        <p>
          {guide.month} · {formatZar(offer.monthlyZar)}
        </p>
      </div>
      <p className="text-ink-muted">
        This short guide leaves the provider terms in their original language.
      </p>
    </details>
  );
}
