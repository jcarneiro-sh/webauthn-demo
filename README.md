# Passkey demo

Create a passkey and sign in with it, to see each step of the flow.

With Docker:

```bash
make up     # then open http://localhost:3000 (Ctrl+C stops it)
make down   # remove the container, keep the data
make reset  # remove the container and delete the data
```

Without Docker:

```bash
npm install
npm start
```

| Step | Registration (create a passkey) | Authentication (sign in) |
|---|---|---|
| 1. Server | `POST /register/options`: sends a challenge and the user | `POST /login/options`: sends a challenge |
| 2. Device | `startRegistration`: creates the key pair | `startAuthentication`: signs the challenge |
| 3. Server | `POST /register/verify`: checks the answer, saves the public key | `POST /login/verify`: checks the signature, signs the user in |

- `src/server.ts`: steps 1 and 3
- `src/store.ts`: saves users and public keys
- `src/log.ts`: prints each step in the terminal
- `web/client.ts`: step 2 and the calls to the server
- `web/scene.ts`: moves the animation

Libraries: [SimpleWebAuthn](https://simplewebauthn.dev) and Express.

Users and public keys are saved in `data/db.json` (with Docker, inside the `data` volume). A restart keeps them but signs you out. After `make reset`, also delete the old passkeys from your password manager.
