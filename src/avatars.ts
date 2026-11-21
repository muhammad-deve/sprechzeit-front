// Illustrated portraits for the conversation partners, drawn as inline SVG.
// Each voice has a hand-picked look; the background is the voice's orb
// gradient so the avatar and the orb read as the same person.

import type { OrbColors } from "./orb";

type Hair =
  | "short"
  | "quiff"
  | "buzz"
  | "bald"
  | "curlyShort"
  | "sidePart"
  | "long"
  | "bob"
  | "bun"
  | "ponytail"
  | "curly"
  | "pixie";

interface Look {
  skin: string;
  hair: Hair;
  hairColor: string;
  shirt: string;
  glasses?: boolean;
  beard?: "full" | "stubble";
  earrings?: boolean;
}

const SKIN = { a: "#F6D2B8", b: "#EBB896", c: "#D9A07A", d: "#B9784F", e: "#8D5A3B", f: "#5E3B27" };
const HAIR = { black: "#1E1A1D", dark: "#3B2A20", brown: "#6B4426", auburn: "#9A4A2A", blonde: "#D9A957", grey: "#B8B2AE", ginger: "#C0602F" };
const SHIRT = { plum: "#2A1B3D", teal: "#1F7A6B", mustard: "#E0A93B", navy: "#2E4A7D", rose: "#F2557A", cream: "#F3E3C9", green: "#3F8F5A", lilac: "#8C6BB8" };

const LOOKS: Record<string, Look> = {
  // German partners
  Sulafat: { skin: SKIN.a, hair: "long", hairColor: HAIR.brown, shirt: SHIRT.teal, earrings: true },
  Charon: { skin: SKIN.b, hair: "short", hairColor: HAIR.dark, shirt: SHIRT.mustard },
  Kore: { skin: SKIN.a, hair: "bob", hairColor: HAIR.black, shirt: SHIRT.plum, glasses: true },
  Puck: { skin: SKIN.c, hair: "quiff", hairColor: HAIR.auburn, shirt: SHIRT.rose },
  Vindemiatrix: { skin: SKIN.b, hair: "bun", hairColor: HAIR.blonde, shirt: SHIRT.lilac },
  Algieba: { skin: SKIN.d, hair: "short", hairColor: HAIR.black, shirt: SHIRT.green, beard: "full" },
  Aoede: { skin: SKIN.e, hair: "curly", hairColor: HAIR.black, shirt: SHIRT.mustard, earrings: true },
  Achird: { skin: SKIN.a, hair: "curlyShort", hairColor: HAIR.ginger, shirt: SHIRT.navy, beard: "stubble" },
  Leda: { skin: SKIN.b, hair: "ponytail", hairColor: HAIR.auburn, shirt: SHIRT.rose },
  Orus: { skin: SKIN.f, hair: "buzz", hairColor: HAIR.black, shirt: SHIRT.cream },
  Despina: { skin: SKIN.c, hair: "pixie", hairColor: HAIR.dark, shirt: SHIRT.teal, earrings: true },
  Schedar: { skin: SKIN.a, hair: "sidePart", hairColor: HAIR.grey, shirt: SHIRT.plum, glasses: true },
  // English partners
  Achernar: { skin: SKIN.e, hair: "bun", hairColor: HAIR.black, shirt: SHIRT.lilac, earrings: true },
  Iapetus: { skin: SKIN.a, hair: "sidePart", hairColor: HAIR.dark, shirt: SHIRT.navy },
  Zephyr: { skin: SKIN.a, hair: "long", hairColor: HAIR.blonde, shirt: SHIRT.rose },
  Fenrir: { skin: SKIN.c, hair: "quiff", hairColor: HAIR.black, shirt: SHIRT.mustard },
  Gacrux: { skin: SKIN.b, hair: "bob", hairColor: HAIR.grey, shirt: SHIRT.green, glasses: true },
  Sadaltager: { skin: SKIN.d, hair: "short", hairColor: HAIR.dark, shirt: SHIRT.lilac, glasses: true },
  Laomedeia: { skin: SKIN.b, hair: "curly", hairColor: HAIR.ginger, shirt: SHIRT.teal },
  Zubenelgenubi: { skin: SKIN.e, hair: "curlyShort", hairColor: HAIR.black, shirt: SHIRT.rose, beard: "stubble" },
  Autonoe: { skin: SKIN.a, hair: "ponytail", hairColor: HAIR.brown, shirt: SHIRT.mustard },
  Umbriel: { skin: SKIN.f, hair: "short", hairColor: HAIR.black, shirt: SHIRT.cream, beard: "full" },
  Callirrhoe: { skin: SKIN.c, hair: "long", hairColor: HAIR.black, shirt: SHIRT.plum, earrings: true },
  Alnilam: { skin: SKIN.b, hair: "bald", hairColor: HAIR.brown, shirt: SHIRT.navy, beard: "full" },
};

const FALLBACK: Look = { skin: SKIN.b, hair: "short", hairColor: HAIR.dark, shirt: SHIRT.teal };

function hairBack(l: Look): string {
  const c = l.hairColor;
  switch (l.hair) {
    case "long":
      return `<path d="M18 30C17.5 17 24 12 32 12s14.5 5 14 18l1 19c-5 3-25 3-30 0z" fill="${c}"/>`;
    case "bob":
      return `<path d="M18.5 30C18 17.5 24.5 12.5 32 12.5S46 17.5 45.5 30v10.5c-2.6 2.5-5.1 2.5-6.6.5V31H25v10c-1.5 2-4 2-6.6-.5z" fill="${c}"/>`;
    case "ponytail":
      return `<path d="M42 20c8 2 9.5 14 5.5 22-1-6-2.5-14-6-18z" fill="${c}"/>`;
    case "bun":
      return `<circle cx="32" cy="11.5" r="6" fill="${c}"/>`;
    case "curly":
      return [
        [20, 26, 6],
        [19, 34, 6],
        [21.5, 41.5, 5.5],
        [44, 26, 6],
        [45, 34, 6],
        [42.5, 41.5, 5.5],
        [24.5, 16.5, 6.2],
        [32, 13, 6.6],
        [39.5, 16.5, 6.2],
      ]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`)
        .join("");
    default:
      return "";
  }
}

function hairFront(l: Look): string {
  const c = l.hairColor;
  switch (l.hair) {
    case "short":
      return `<path d="M20.2 28c-.7-10 4.8-13.8 11.8-13.8 7.5 0 12.8 4.3 11.8 13.8-1.2-4.5-2.8-6.8-5.3-7.4-4.5 1.8-11 1.6-14.7.2-2 1.4-3 3.7-3.6 7.2z" fill="${c}"/>`;
    case "quiff":
      return `<path d="M20.2 27c-.4-10 4.8-14.5 10.8-14.8 5-.4 10 .4 12.6 5.3 1.4 3 .6 7 0 9.5-1.6-4.5-4.1-7-8.1-7.4-5-.2-10 .8-12.5 2.9-1.5 1.3-2.4 2.9-2.8 4.5z" fill="${c}"/>`;
    case "buzz":
      return `<path d="M20.6 26c0-7.8 5-10.6 11.4-10.6S43.4 18.2 43.4 26c-3.4-5-7.4-6.2-11.4-6.2s-8 1.2-11.4 6.2z" fill="${c}" opacity=".85"/>`;
    case "bald":
      return `<path d="M20.4 30.5c.2-3 1-5 2.2-6.4l.4 6zM43.6 30.5c-.2-3-1-5-2.2-6.4l-.4 6z" fill="${c}"/>`;
    case "curlyShort":
      return [
        [22, 22.5, 4],
        [25, 17.8, 4.2],
        [30, 15.2, 4.4],
        [35.5, 15.4, 4.4],
        [40, 18.2, 4.2],
        [42.6, 22.8, 3.8],
      ]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`)
        .join("");
    case "sidePart":
      return `<path d="M20.2 28c-.7-10.5 5.3-14.2 12.3-14 7 .2 12.1 4 11.3 14-.8-4-2.3-6.5-4.3-7.4-4.5-.4-9-1.6-12-3.8-1.5 2.8-4.5 5.8-7.3 11.2z" fill="${c}"/>`;
    case "long":
      return `<path d="M20.5 29c-.5-10 5-14.4 11.5-14.4S44 19 43.5 29c-2-6.5-6-9.2-10.9-9.4-3.1 2.6-7.6 5-12.1 9.4z" fill="${c}"/>`;
    case "bob":
      return `<path d="M20.6 27.5c-.2-9 4.9-12.7 11.4-12.7s11.6 3.7 11.4 12.7C40 24.2 36 23 32 23s-8 1.2-11.4 4.5z" fill="${c}"/>`;
    case "bun":
    case "ponytail":
      return `<path d="M20.4 28c-.4-9.6 5.2-13.4 11.6-13.4S44 18.4 43.6 28C41 22.8 37 20.5 32 20.5S23 22.8 20.4 28z" fill="${c}"/>`;
    case "curly":
      return [
        [23, 20.5, 4.2],
        [28, 17, 4.4],
        [33.5, 16.4, 4.4],
        [38.8, 18.6, 4.2],
        [42, 23, 3.6],
      ]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`)
        .join("");
    case "pixie":
      return `<path d="M20.4 27c-.6-9.4 5-13.4 12-13.2 6.6.2 12.2 4.2 11.2 12.7-1.6-4.5-4.1-6.7-7.2-7.1-2.9 2.4-8.4 3.4-11.9 2.2-1.9 1.2-3.3 3-4.1 5.4z" fill="${c}"/>`;
  }
}

/** SVG markup for a partner's avatar. Decorative: callers label it. */
export function avatarSvg(voiceId: string, palette: OrbColors): string {
  const l = LOOKS[voiceId] ?? FALLBACK;
  const id = `av-${voiceId}`;
  const ink = "#2A1B3D";
  const lip = l.beard === "full" ? "#F0C9C1" : "#8A3341";
  const beard =
    l.beard === "full"
      ? `<path d="M21.5 31.5c0 8.5 4 13.1 10.5 13.1s10.5-4.6 10.5-13.1c-1 4-3.3 5.9-6.5 6.1-1.4-1-6.6-1-8 0-3.2-.2-5.5-2.1-6.5-6.1z" fill="${l.hairColor}"/>`
      : l.beard === "stubble"
        ? `<path d="M21.5 31.5c0 8.5 4 13.1 10.5 13.1s10.5-4.6 10.5-13.1c-1 4-3.3 5.9-6.5 6.1-1.4-1-6.6-1-8 0-3.2-.2-5.5-2.1-6.5-6.1z" fill="${l.hairColor}" opacity=".3"/>`
        : "";
  const glasses = l.glasses
    ? `<g fill="rgba(255,255,255,.18)" stroke="${ink}" stroke-width="1.2"><circle cx="27.6" cy="30.6" r="3.7"/><circle cx="36.4" cy="30.6" r="3.7"/></g><path d="M31.3 30.4h1.4" stroke="${ink}" stroke-width="1.2"/>`
    : "";
  const earrings = l.earrings ? `<circle cx="20.8" cy="35.6" r="1.3" fill="#FFD27A"/><circle cx="43.2" cy="35.6" r="1.3" fill="#FFD27A"/>` : "";
  return `<svg class="avatar-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
<defs><linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient>
<clipPath id="${id}-c"><circle cx="32" cy="32" r="32"/></clipPath></defs>
<g clip-path="url(#${id}-c)">
<rect width="64" height="64" fill="url(#${id}-bg)"/>
${hairBack(l)}
<path d="M27 37h10v11H27z" fill="${l.skin}"/>
<path d="M27 41c3 2 7 2 10 0v-2H27z" fill="#000" opacity=".1"/>
<path d="M8 66c1-14 11-19.5 24-19.5S55 52 56 66z" fill="${l.shirt}"/>
<path d="M26.5 46.6Q32 53 37.5 46.6z" fill="${l.skin}"/>
<ellipse cx="20.6" cy="31" rx="2.2" ry="3.2" fill="${l.skin}"/><ellipse cx="43.4" cy="31" rx="2.2" ry="3.2" fill="${l.skin}"/>
<ellipse cx="32" cy="30" rx="11.5" ry="13.5" fill="${l.skin}"/>
${beard}
${hairFront(l)}
<path d="M25.4 26.6q2.2-1.2 4.4-.2M34.2 26.4q2.2-1 4.4.2" stroke="${l.hair === "bald" ? "#6B4426" : l.hairColor}" stroke-width="1.2" stroke-linecap="round" fill="none"/>
<ellipse cx="27.6" cy="30.6" rx="1.25" ry="1.55" fill="${ink}"/><ellipse cx="36.4" cy="30.6" rx="1.25" ry="1.55" fill="${ink}"/>
<circle cx="25.4" cy="34.4" r="1.9" fill="#F2557A" opacity=".2"/><circle cx="38.6" cy="34.4" r="1.9" fill="#F2557A" opacity=".2"/>
<path d="M32 31.6q-1 2.8.6 3" stroke="#000" stroke-opacity=".22" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="M28.8 37.2q3.2 2.8 6.4 0" stroke="${lip}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
${glasses}${earrings}
</g></svg>`;
}

/** A ready-to-insert avatar element. */
export function avatarEl(voiceId: string, palette: OrbColors, cls = "avatar"): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = cls;
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = avatarSvg(voiceId, palette);
  return span;
}
