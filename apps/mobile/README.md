# Hybreed mobile: lightweight local workflow

This PC has ~10 GB of RAM. Work on one layer at a time; do not run the web
storefront, dashboards, API, and mobile app together.

## UI mode (default, no database or API)

From `apps/mobile`:

```sh
bunx expo start --lan
```

Install Expo Go on your iPhone and open the QR code while both devices use the
same Wi-Fi. The UI uses four clearly labelled sample listings with no images
and a temporary, in-memory sample cart. Checkout and payments are disabled.
Sample cart contents disappear on reload. This mode uses **no API calls**.

Keep the dev server running during a working session; hot reload is cheaper
than restarting. Do not routinely use `--clear` or reinstall packages.
Stop it with Ctrl+C when done.

## Live integration (only when needed)

1. Start only the local PostgreSQL cluster on port 5434, per root `AGENTS.md`.
2. In another terminal, run `bun run dev` from `packages/api`. Wait for the
   health endpoint at `http://localhost:9000/health` to respond.
3. Copy `.env.example` to `.env` in `apps/mobile` and set
   `EXPO_PUBLIC_DATA_MODE=live`. Set `EXPO_PUBLIC_MEDUSA_BACKEND_URL` to
   `http://<your-PC-Wi-Fi-IPv4>:9000` (get the address with `ipconfig`).
   `localhost` on the iPhone points to the phone, not this computer. Set the
   public storefront publishable key from the storefront env. Restart Expo
   after editing the env file. Product image URLs must also be reachable from
   the phone; localhost or an old LAN IP in product records will not work.
4. Run `bunx expo start --lan` from `apps/mobile`. Do not start Next.js or
   the dashboards. If the phone cannot open `/health` using the same LAN IP,
   check Wi-Fi isolation and Windows firewall before debugging the app.
5. Stop Expo and the API with Ctrl+C and stop *only* the development
   PostgreSQL cluster using the root `AGENTS.md` path when finished.

Integration currently covers catalog browsing and an offer-based cart; the
mobile checkout, wallet, authentication, and push workflows are not yet
implemented. Never test real payments in this app.

If this machine still runs out of memory with Expo alone, stop it and use a
cloud workspace rather than running a full stack locally.
