# Nova 1.7 · Vaultbreak

A multiplayer tank duel for two laptops. This directory runs alongside the existing Next.js lab. Run all commands below from the Nova repository root with Bun installed. Only the host needs Bun. Run the install step once after upgrading.

## Try it locally

```sh
bun install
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

Orange starts on the left and Blue on the right. Choose A, B or C for your core. The two other vaults are decoys. Only you know your choice until the round ends. Try guarding a decoy to lure your opponent into a bad shot.

Click a numbered pad or press 1–6 to set one hidden mine. The gold circle shows its trigger area. The first enemy crossing it loses 35 HP, even during a dash. A mine is revealed when triggered or at the end of the round.

Use the arrow keys and Enter to choose an action from the main menu. You can paste an invite link directly into the room code box. The settings button adjusts mouse sensitivity and toggles the minimap. Settings are local to this browser. Online games continue while menus are open.

## Switch views

First person is the initial combat view for new players. Use the header buttons or press **V** during combat. Each player can choose independently. Planning always uses the overhead map. The browser saves your camera preference. WebGL 2 is needed for first person. If unavailable, the overhead game remains playable.

- **Overhead** uses WASD or arrow keys to move on the map and aims at the cursor.
- **First person** uses W/S for forward and reverse, A/D for strafing. Click the arena once to capture the mouse. Turn horizontally to aim and press Esc to release. Left/right arrows also turn. The turret stays level because shots travel along the arena floor. The inset map shows the same information as overhead mode.
- Hold left click or F to fire. On a trackpad, try turning with the arrows and firing with F.
- Press Space while moving to dash. Use R to reload early. The six-shot magazine reloads automatically when empty. The reticle briefly turns orange on a tank hit or valid vault hit.
- Five hits disable a rover. You can also cross midfield and land three shots on the enemy core. Only shots fired from their half can damage vaults. Breaking a decoy costs you 30 HP.
- After 75 seconds, higher HP wins. Ties award no point. First to three rounds wins. Both players confirm the next round or rematch.

## Code map

- `arena.ts` defines the shared geometry and types.
- `engine.ts` owns movement, collisions, hidden cores, scoring and the practice opponent.
- `host.ts` serves the assets, owns the rooms and sends each player a separate view of the match.
- `client.ts` sends controls and manages the lobby, HUD and reconnection.
- `cockpit.ts` builds the Three.js arena, tanks and cannon from shared server coordinates.
- `graphics.ts`, `index.html` and `ui.css` draw the arena and interface.

Run `bun test ./apps/duel/engine.test.ts` to check the rules. Restart the server and reload the page after editing files. The browser bundle is built in memory on startup.

The menu uses original hangar artwork and locally bundled Anton. See `assets/Anton-OFL.txt` for font licensing.
