import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

// ---------- Registration: create a passkey ----------

async function register() {
  const log = newLog("register-log");
  const username = document.querySelector<HTMLInputElement>("#username")!.value;

  const options = await post("/register/options", { username });
  log("1. Server sends the options", options);

  const answer = await startRegistration({ optionsJSON: options });
  log("2. Device creates the key pair and returns the public key", answer);

  const result = await post("/register/verify", answer);
  log("3. Server checks the answer and saves the public key", result);
}

// ---------- Authentication: sign in with a passkey ----------

async function login() {
  const log = newLog("login-log");

  const options = await post("/login/options");
  log("1. Server sends a challenge", options);

  const answer = await startAuthentication({ optionsJSON: options });
  log("2. Device signs the challenge with the private key", answer);

  const result = await post("/login/verify", answer);
  log("3. Server checks the signature and signs you in", result);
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

/** Clears a log on the page and returns a function that adds a step to it. */
function newLog(id: string) {
  const container = document.getElementById(id)!;
  container.replaceChildren();

  return (title: string, data: unknown) => {
    const heading = document.createElement("h3");
    heading.textContent = title;
    const content = document.createElement("pre");
    content.textContent = JSON.stringify(data, null, 2);
    container.append(heading, content);
  };
}

/** Runs a ceremony when the button is clicked and shows the error if it fails. */
function onClick(buttonId: string, errorId: string, ceremony: () => Promise<void>) {
  const errorText = document.getElementById(errorId)!;

  document.getElementById(buttonId)!.addEventListener("click", async () => {
    errorText.textContent = "";
    try {
      await ceremony();
    } catch (error) {
      errorText.textContent = (error as Error).message;
    }
  });
}

onClick("register", "register-error", register);
onClick("login", "login-error", login);
