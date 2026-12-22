// The animated scene: a device, a server, and a packet that travels between them.

type State = "idle" | "asking" | "checking" | "success" | "error"; // style.css draws each one

const TRAVEL_TIME = 900; // milliseconds

const scene = document.querySelector<HTMLElement>("#scene")!;
const packet = document.querySelector<HTMLElement>("#packet")!;
const caption = document.querySelector<HTMLElement>("#caption")!;

export function show(state: State, text: string) {
  scene.dataset.state = state;
  caption.textContent = text;
}

export function showKey(place: "device" | "server") {
  document.querySelector(`#${place} .key`)!.classList.add("visible");
}

export function hideKeys() {
  document.querySelectorAll(".key").forEach((key) => key.classList.remove("visible"));
}

/** Moves a packet to the device or the server, and waits until it arrives. */
export async function send(content: "challenge" | "public key" | "signature", to: "device" | "server") {
  packet.textContent = content;
  packet.className = content.replace(" ", "-"); // the class sets the color

  const deviceSide = { left: "0%", transform: "translate(0, -50%)" };
  const serverSide = { left: "100%", transform: "translate(-100%, -50%)" };
  const [start, end] = to === "server" ? [deviceSide, serverSide] : [serverSide, deviceSide];

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  await packet.animate(
    [
      { ...start, opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { opacity: 1, offset: 0.8 },
      { ...end, opacity: 0 },
    ],
    { duration: reducedMotion ? 0 : TRAVEL_TIME, easing: "ease-in-out" },
  ).finished;
}
