export type Speaker = "Mr LongCoat" | "Maren" | "Ink Warden";
export type SceneId = "intro" | "boss";

export interface Line {
  speaker: Speaker;
  text: string;
}

export const DIALOGUES: Record<SceneId, readonly Line[]> = {
  intro: [
    { speaker: "Maren", text: "Mr LongCoat! The Tide Lantern is gone. Without it, the sea won't turn." },
    { speaker: "Mr LongCoat", text: "I saw the ink crawl up the lighthouse. It took the light in pieces." },
    { speaker: "Maren", text: "The Ink Warden. It's nesting in the old Clocktower." },
    { speaker: "Maren", text: "Your father's coat still remembers the tide. Wear it well." },
    { speaker: "Mr LongCoat", text: "Then I'll gather every lantern coin on the way. Keep a window lit for me." },
  ],
  boss: [
    { speaker: "Ink Warden", text: "So the little coat climbs all this way." },
    { speaker: "Mr LongCoat", text: "You took the harbor's light. Give it back." },
    { speaker: "Ink Warden", text: "Light leaves. Tides leave. That coat's last owner left too." },
    { speaker: "Mr LongCoat", text: "He left me the coat. I'm not leaving without the lantern." },
    { speaker: "Ink Warden", text: "Then drown with it!" },
  ],
};

/** Each scene plays once per app session, so restarting a level does not repeat it. */
export const seenScenes = new Set<SceneId>();
