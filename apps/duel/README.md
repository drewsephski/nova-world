# Nova 1.5 · Vaultbreak

A top-down duel for two laptops. This directory runs alongside the existing Next.js lab. Run all commands below from the Nova repository root with Bun installed. No dependency install, accounts, database, or API keys are required.

## Try it locally

```sh
bun apps/duel/host.ts
```

Open http://127.0.0.1:4317 and choose **Practice against a bot**. For a local two-player check, open a separate private window and join using the code. Stop the process with Ctrl+C before switching to shared mode.

## Play online from your Mac

1. The host installs the tunnel utility once with `brew install cloudflared`.
2. Start the game and a temporary public Cloudflare Quick Tunnel with `bun apps/duel/host.ts --share`.
3. Open the generated https://…trycloudflare.com URL on the host laptop. Use this public address when copying an invite. A 127.0.0.1 address points to the current laptop.
4. Enter a call sign and choose **Create room**. Use **Copy invite link** and send it privately to your friend. The link fills the room code. They enter their name and click **Join**. They can also open the same public address and enter the six-character code manually.
5. Keep the lid open, terminal running, and Mac awake. Ctrl+C shuts down the game and tunnel. Rooms live in memory and disappear on restart.

Anyone with the public address can open the lobby and create a match. Anyone with the invite can take the second seat until it is filled. This is for casual play. Share only with friends. The server serves the game assets and WebSocket endpoint, with no file browser or access to the Next.js development server.

If the tunnel fails, the game stays local. See [Quick Tunnel troubleshooting](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). For a port conflict, prefix the launch command with `NOVA_PORT=4318`. If either player disconnects, the room pauses for up to 45 seconds. Refresh in the same tab to recover the seat. **Leave** closes the room for both players.

## First match

Orange starts on the left and Blue on the right. Choose A, B or C, then lock in. The two other vaults are decoys. Only you know your choice until the round ends. Try guarding a decoy to lure your opponent into a bad shot.

- Move with WASD or arrow keys. Aim with the mouse or trackpad. Hold left click or F to fire.
- Press Space while moving to dash. Use R to reload early. The six-shot magazine reloads automatically when empty.
- Five hits disable a rover. You can also cross midfield and land three shots on the enemy core. Only shots fired from their half can damage vaults. Breaking a decoy costs you 30 HP.
- After 75 seconds, higher HP wins. Ties award no point. First to three rounds wins. Both players confirm the next round or rematch.

## Code map

- `arena.ts` defines the shared geometry and types.
- `engine.ts` owns movement, collisions, hidden cores, scoring and the practice opponent.
- `host.ts` serves the assets, owns the rooms and sends each player a separate view of the match.
- `client.ts` sends controls and manages the lobby, HUD and reconnection.
- `graphics.ts`, `index.html` and `ui.css` draw the arena and interface.

Run `bun test ./apps/duel/engine.test.ts` to check the rules. Restart the server and reload the page after editing files. The browser bundle is built in memory on startup.
