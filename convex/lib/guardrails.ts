// Pure checks shared by the AI assistant (and safe to unit test). No Convex imports.

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+?\d[\s().-]?){7,}\d/g;
const URL = /\b(?:https?:\/\/|www\.)\S+/gi;

/** Contact details have no place in a listing description. */
export function containsContactDetails(text: string) {
  return [EMAIL, PHONE, URL].some((re) => {
    re.lastIndex = 0;
    return re.test(text);
  });
}

export function redactContactDetails(text: string) {
  return text.replace(EMAIL, "[removed]").replace(URL, "[removed]").replace(PHONE, "[removed]");
}

/** Things a neighbourhood tool library shouldn't help list. Checked before any model call. */
const DISALLOWED = /\b(gun|rifle|pistol|ammo|ammunition|firearm|knife set|machete|taser|pepper spray|drugs?|weed|cannabis|vape|alcohol|fireworks?|explosive)\b/i;

export type InputCheck = { ok: true; name: string; notes: string } | { ok: false; reason: string };

export function checkInput(rawName: string, rawNotes: string): InputCheck {
  const name = rawName.replace(/\s+/g, " ").trim();
  const notes = rawNotes.replace(/\s+/g, " ").trim();
  if (name.length < 2) return { ok: false, reason: "Type the tool's name first." };
  if (name.length > 80) return { ok: false, reason: "Keep the name under 80 characters." };
  if (notes.length > 300) return { ok: false, reason: "Keep the notes under 300 characters." };
  if (containsContactDetails(name) || containsContactDetails(notes)) {
    return { ok: false, reason: "Leave out emails, phone numbers and links. Neighbours contact you through LendLoop." };
  }
  if (DISALLOWED.test(name) || DISALLOWED.test(notes)) {
    return { ok: false, reason: "LendLoop is for tools and household gear. That item can't be listed." };
  }
  return { ok: true, name, notes };
}
