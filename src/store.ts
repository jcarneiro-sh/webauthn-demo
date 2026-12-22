// Keeps users and passkeys in a JSON file, so they survive a restart.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { WebAuthnCredential } from "@simplewebauthn/server";

export type User = { id: string; username: string };
export type Passkey = { userId: string; credential: WebAuthnCredential }; // credential = ID + public key

const FOLDER = "data";
const FILE = `${FOLDER}/db.json`;

export const users: User[] = [];
export const passkeys: Passkey[] = [];

// Load the saved data when the server starts.
if (existsSync(FILE)) {
  const saved = JSON.parse(readFileSync(FILE, "utf8"));
  users.push(...saved.users);
  for (const { userId, credential } of saved.passkeys) {
    const publicKey = new Uint8Array(Buffer.from(credential.publicKey, "base64url")); // text → bytes
    passkeys.push({ userId, credential: { ...credential, publicKey } });
  }
}

/** Call this after every change to users or passkeys. */
export function save() {
  const passkeysAsText = passkeys.map(({ userId, credential }) => {
    const publicKey = Buffer.from(credential.publicKey).toString("base64url"); // bytes → text
    return { userId, credential: { ...credential, publicKey } };
  });

  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(FILE, JSON.stringify({ users, passkeys: passkeysAsText }, null, 2));
}
