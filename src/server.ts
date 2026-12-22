import { randomUUID } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import session from "express-session";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { decodeClientDataJSON } from "@simplewebauthn/server/helpers";
import { log } from "./log.ts";
import { passkeys, save, users, type User } from "./store.ts";

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "localhost";

// The site the passkeys belong to. A passkey only works on this domain.
const RP_ID = "localhost";
const RP_NAME = "Passkey demo";
const ORIGIN = `http://localhost:${PORT}`;

// ---------- Session (in memory: a restart signs everyone out) ----------

declare module "express-session" {
  interface SessionData {
    challenge: string; // waiting for an answer from the device
    registeringUser: User; // saved only once the passkey is verified
    signedInUser: User;
  }
}

const app = express();
app.use(express.json());
app.use(express.static("web"));
app.use(session({
  secret: randomUUID(),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict" },
}));

function reject(res: Response, status: number, error: string) {
  log("✗ REJECTED", { reason: error });
  res.status(status).json({ error });
}

// ---------- Registration: create a passkey ----------

// Step 1: send the options, with a new challenge.
app.post("/register/options", async (req, res) => {
  const username = String(req.body.username ?? "").trim();
  if (!username) return reject(res, 400, "Enter a username");

  // Only the owner can add a passkey to an existing account.
  const existingUser = users.find((user) => user.username === username);
  if (existingUser && existingUser.id !== req.session.signedInUser?.id) {
    return reject(res, 409, "This username is taken. If it is yours, sign in first");
  }

  const user = existingUser ?? { id: randomUUID(), username };
  const userPasskeys = passkeys.filter((passkey) => passkey.userId === user.id);

  const options = await generateRegistrationOptions({
    rpID: RP_ID,
    rpName: RP_NAME,
    userID: new TextEncoder().encode(user.id),
    userName: user.username,
    excludeCredentials: userPasskeys.map((passkey) => ({ id: passkey.credential.id })), // no duplicates
    authenticatorSelection: {
      residentKey: "required", // sign in later without typing a username
      userVerification: "required", // always ask for Face ID, fingerprint or PIN
    },
  });

  req.session.challenge = options.challenge;
  req.session.registeringUser = user;
  log("REGISTRATION 1. Server sends the options", {
    username: user.username,
    "user ID": user.id,
    challenge: options.challenge,
    domain: RP_ID,
  });
  res.json(options);
});

// Step 3: check the device's answer and save the public key.
app.post("/register/verify", async (req, res) => {
  const { challenge, registeringUser: user } = req.session;
  delete req.session.challenge; // a challenge works only once
  delete req.session.registeringUser;
  if (!challenge || !user) return reject(res, 400, "No challenge waiting. Start again");

  const clientData = decodeClientDataJSON(req.body.response.clientDataJSON); // written by the browser
  log("REGISTRATION 2. Device answers with a new public key", {
    "passkey ID": req.body.id,
    type: clientData.type,
    challenge: clientData.challenge,
    origin: clientData.origin,
  });

  const { verified, registrationInfo } = await verifyRegistrationResponse({
    response: req.body,
    expectedChallenge: challenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
  });
  if (!verified) return reject(res, 400, "The passkey could not be verified");

  // Someone else may have taken the username since step 1.
  const owner = users.find((other) => other.username === user.username);
  if (owner && owner.id !== user.id) return reject(res, 409, "This username is taken");

  if (!owner) users.push(user);
  passkeys.push({ userId: user.id, credential: registrationInfo.credential });
  save();
  log("REGISTRATION 3. ✓ Answer is valid, public key saved", {
    username: user.username,
    "user verified": registrationInfo.userVerified,
    "synced passkey": registrationInfo.credentialBackedUp,
    "public key": Buffer.from(registrationInfo.credential.publicKey).toString("base64url").slice(0, 40) + "…",
  });

  req.session.signedInUser = user;
  res.json({ verified, username: user.username });
});

// ---------- Authentication: sign in with a passkey ----------

// Step 1: send a new challenge. No username needed: the device knows its passkeys.
app.post("/login/options", async (req, res) => {
  const options = await generateAuthenticationOptions({
    rpID: RP_ID,
    userVerification: "required",
  });

  req.session.challenge = options.challenge;
  log("SIGN-IN 1. Server sends a challenge", { challenge: options.challenge, domain: RP_ID });
  res.json(options);
});

// Step 3: check the signature with the saved public key and sign the user in.
app.post("/login/verify", async (req, res) => {
  const { challenge } = req.session;
  delete req.session.challenge; // a challenge works only once
  if (!challenge) return reject(res, 400, "No challenge waiting. Start again");

  const clientData = decodeClientDataJSON(req.body.response.clientDataJSON); // written by the browser
  log("SIGN-IN 2. Device answers with a signature", {
    "passkey ID": req.body.id,
    type: clientData.type,
    challenge: clientData.challenge,
    origin: clientData.origin,
  });

  const passkey = passkeys.find((passkey) => passkey.credential.id === req.body.id);
  const user = users.find((user) => user.id === passkey?.userId);
  if (!passkey || !user) return reject(res, 401, "The server doesn't know this passkey");

  const { verified, authenticationInfo } = await verifyAuthenticationResponse({
    response: req.body,
    expectedChallenge: challenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
    credential: passkey.credential,
  });
  if (!verified) return reject(res, 401, "The signature is not valid");

  passkey.credential.counter = authenticationInfo.newCounter; // helps to spot a cloned passkey
  save();
  log("SIGN-IN 3. ✓ Signature is valid, user signed in", {
    username: user.username,
    "user verified": authenticationInfo.userVerified,
    counter: authenticationInfo.newCounter,
  });

  req.session.signedInUser = user;
  res.json({ verified, username: user.username });
});

// The library throws when a check fails, for example a wrong origin or challenge.
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  reject(res, 400, error.message);
});

app.listen(PORT, HOST, () => console.log(`Open ${ORIGIN}`));
