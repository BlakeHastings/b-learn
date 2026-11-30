import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";

mount(App, { target: document.getElementById("app-root")! });

// Agentation: a visual annotation toolbar whose notes reach a coding agent through the agentation-mcp server.
// Off unless the URL has ?agentation=1 (default endpoint) or ?agentation=<endpoint URL>. Loaded from a CDN only when
// asked for, so it adds nothing to the bundle.
function agentationEndpoint(): string | null {
  const v = new URLSearchParams(location.search).get("agentation")?.trim();
  if (!v || ["0", "false", "off"].includes(v.toLowerCase())) return null;
  return ["1", "true", "on"].includes(v.toLowerCase()) ? "http://localhost:4747" : v;
}

async function loadAgentation() {
  const endpoint = agentationEndpoint();
  if (!endpoint) return;
  const react = "19.3.1", deps = `?deps=react@${react},react-dom@${react}`;
  try {
    const [{ createElement }, { createRoot }, { Agentation }] = await Promise.all([
      import(/* @vite-ignore */ `https://esm.sh/react@${react}`),
      import(/* @vite-ignore */ `https://esm.sh/react-dom@${react}/client${deps}`),
      import(/* @vite-ignore */ `https://esm.sh/agentation@3.1.2${deps}`),
    ]);
    const host = document.createElement("div");
    host.id = "agentation";
    document.body.appendChild(host);
    createRoot(host).render(createElement(Agentation, { endpoint, appName: "b-learn" }));
  } catch (e) {
    console.warn("Agentation failed to load", e);
  }
}
loadAgentation();
