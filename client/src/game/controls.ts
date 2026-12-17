export type Control = "left" | "right" | "jump";

export const controls: Record<Control, boolean> = { left: false, right: false, jump: false };

const KEY_MAP: Record<string, Control> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  Space: "jump",
};

export const releaseAll = (): void => {
  controls.left = controls.right = controls.jump = false;
};

export const bindKeyboard = (): (() => void) => {
  const setKey = (pressed: boolean) => (event: KeyboardEvent) => {
    const control = KEY_MAP[event.code];
    if (!control) return;
    event.preventDefault();
    controls[control] = pressed;
  };
  const down = setKey(true);
  const up = setKey(false);
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", releaseAll);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", releaseAll);
    releaseAll();
  };
};
