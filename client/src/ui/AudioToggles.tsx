import { useState } from "react";
import { getAudioSettings, toggleChannel, type Channel } from "../game/audio";

const LABELS: Record<Channel, string> = { music: "Music", sfx: "Sound" };

export const AudioToggles = () => {
  const [settings, setSettings] = useState(getAudioSettings);
  return (
    <div className="audio-toggles">
      {(Object.keys(LABELS) as Channel[]).map((channel) => (
        <button
          key={channel}
          type="button"
          aria-pressed={settings[channel]}
          onClick={(event) => {
            // Keeps Space (jump) from re-triggering the focused button.
            event.currentTarget.blur();
            setSettings(toggleChannel(channel));
          }}
        >
          {LABELS[channel]} {settings[channel] ? "on" : "off"}
        </button>
      ))}
    </div>
  );
};
