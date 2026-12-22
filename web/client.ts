import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { hideKeys, send, show, showKey } from "./scene.ts";

// ---------- Registration: create a passkey ----------

async function register() {
  const username = document.querySelector<HTMLInputElement>("#username")!.value;

  show("idle", "The server sends a challenge: a random value, used only once.");
  const options = await post("/register/options", { username });
  await send("challenge", "device");
  addStep("1. Server sends the options", options);

  show("asking", "Your device asks for Face ID, fingerprint or PIN, then creates the two keys.");
  const answer = await startRegistration({ optionsJSON: options });
  showKey("device");
  addStep("2. Device creates the keys", answer);

  show("checking", "Only the public key goes to the server, which checks the answer.");
  await send("public key", "server");
  const result = await post("/register/verify", answer);
  showKey("server");
  addStep("3. Server checks the answer and saves the public key", result, [
    "The challenge is the one it just sent, so an old answer can't be reused",
    "The origin and domain are this site, so a fake site can't be used",
    "You were verified by Face ID, fingerprint or PIN",
  ]);

  show("success", `Passkey created. You are signed in as ${result.username}.`);
}

// ---------- Authentication: sign in with a passkey ----------

async function login() {
  show("idle", "The server sends a new challenge. It doesn't know who you are yet.");
  const options = await post("/login/options");
  await send("challenge", "device");
  addStep("1. Server sends a challenge", options);

  show("asking", "Your device asks for Face ID, fingerprint or PIN, then signs the challenge with the private key.");
  const answer = await startAuthentication({ optionsJSON: options });
  showKey("device");
  addStep("2. Device signs the challenge", answer);

  show("checking", "Only the signature goes to the server, which checks it with the public key.");
  await send("signature", "server");
  const result = await post("/login/verify", answer);
  showKey("server");
  addStep("3. Server checks the signature and signs you in", result, [
    "The challenge, origin, domain and user verification, as in registration",
    "The passkey is one it saved before",
    "The signature matches the saved public key",
    "The counter went up, if the device uses one. If not, the passkey may be a copy",
  ]);

  show("success", `Signature is valid. You are signed in as ${result.username}.`);
}

// ---------- Helpers ----------

async function post(url: string, body: object = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

const steps = document.querySelector("#steps")!;

/** Adds a step below the scene, with its real data and the checks the server made. */
function addStep(title: string, data: unknown, checks: string[] = []) {
  const step = document.createElement("li");
  step.innerHTML = `<h2></h2><ul></ul><details><summary>See the data</summary><pre></pre></details>`;
  step.querySelector("h2")!.textContent = title;
  step.querySelector("pre")!.textContent = JSON.stringify(data, null, 2);

  for (const check of checks) {
    const item = document.createElement("li");
    item.textContent = check;
    step.querySelector("ul")!.append(item);
  }
  steps.append(step);
}

/** Runs a ceremony when its form is submitted, and shows the error if it fails. */
function onSubmit(formId: string, ceremony: () => Promise<void>) {
  document.getElementById(formId)!.addEventListener("submit", async (event) => {
    event.preventDefault();
    const buttons = document.querySelectorAll<HTMLButtonElement>("form button");

    buttons.forEach((button) => (button.disabled = true));
    steps.replaceChildren();
    hideKeys();
    try {
      await ceremony();
    } catch (error) {
      show("error", (error as Error).message);
    }
    buttons.forEach((button) => (button.disabled = false));
  });
}

/** Lets you turn dark mode off, and remembers the choice. */
function setUpThemeButton() {
  const page = document.documentElement;
  const button = document.querySelector("#theme")!;

  const apply = (light: boolean) => {
    page.classList.toggle("light", light);
    button.textContent = `Dark mode: ${light ? "off" : "auto"}`;
    localStorage.setItem("light", String(light));
  };
  apply(localStorage.getItem("light") === "true");
  button.addEventListener("click", () => apply(!page.classList.contains("light")));
}

onSubmit("register", register);
onSubmit("login", login);
setUpThemeButton();
