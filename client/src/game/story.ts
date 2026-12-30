export type Speaker = "Mr LongCoat" | "Maren" | "Ebb Demon";
export type SceneId = "intro" | "boss";

export interface Line {
  speaker: Speaker;
  text: string;
}

export const DIALOGUES: Record<SceneId, readonly Line[]> = {
  intro: [
    { speaker: "Maren", text: "Mr LongCoat! The sea has stopped. The tide went out last night and it hasn't turned back." },
    { speaker: "Mr LongCoat", text: "I saw it go. The harbor is bare, and things are crawling out of the mud: slimes, wreckers, drowned crews." },
    { speaker: "Maren", text: "The Ebb Demon pulled the tide out of the bay and locked it in the Ember Spire. Whatever the tide leaves behind, it wakes." },
    { speaker: "Maren", text: "Your father wove that coat from the first tide-thread. It remembers every wave, and it can call the sea home." },
    { speaker: "Mr LongCoat", text: "Then I'll walk the dry seabed to the spire and bring the tide home in my father's coat." },
  ],
  boss: [
    { speaker: "Ebb Demon", text: "A coat. Walking up my stairs. I know that weave; the last wearer begged me for mercy." },
    { speaker: "Mr LongCoat", text: "My father wove it to bring the tide home. You took the sea. Give it back." },
    { speaker: "Ebb Demon", text: "I took only what the sea owed me. Every wave that broke on my coast, I will keep." },
    { speaker: "Mr LongCoat", text: "The tide isn't owed. It comes and it goes, and it always returns." },
    { speaker: "Ebb Demon", text: "Then let us see whether the coat still remembers how to turn it." },
  ],
};

/** Each scene plays once per app session, so restarting a level does not repeat it. */
export const seenScenes = new Set<SceneId>();
