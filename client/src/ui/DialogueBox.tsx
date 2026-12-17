import { useEffect, useState } from "react";
import { DIALOGUES, type SceneId } from "../game/story";

export const DialogueBox = ({ scene, onDone }: { scene: SceneId; onDone: () => void }) => {
  const [index, setIndex] = useState(0);
  const lines = DIALOGUES[scene];
  const { speaker, text } = lines[index]!;
  const isLast = index === lines.length - 1;
  const advance = () => (isLast ? onDone() : setIndex(index + 1));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || !["Enter", "Space"].includes(event.code)) return;
      event.preventDefault();
      advance();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className="dialogue" role="dialog" aria-label="Story" onClick={advance}>
      <div className={`portrait portrait-${speaker.replace(" ", "-").toLowerCase()}`} aria-hidden="true">
        {speaker === "Mr LongCoat" ? "" : speaker === "Maren" ? "M" : "◉◉"}
      </div>
      <div className="speech" aria-live="polite">
        <strong>{speaker}</strong>
        <p>{text}</p>
      </div>
      <div className="dialogue-actions">
        <button type="button" onClick={(event) => { event.stopPropagation(); onDone(); }}>Skip</button>
        <button type="button">{isLast ? "Start" : "Next"}</button>
      </div>
    </section>
  );
};
