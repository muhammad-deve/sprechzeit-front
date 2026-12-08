import "./styles.css";
import { App } from "./app";

// Marks Tab navigation, so the orb shows its focus ring only then.
const page = document.documentElement;
addEventListener("keydown", (e) => {
  if (e.key === "Tab") page.dataset.tabbing = "";
}, true);
addEventListener("pointerdown", () => delete page.dataset.tabbing, true);

const root = document.getElementById("app");
if (root) void new App(root).boot();
