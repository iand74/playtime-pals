# Playtime Pals

Childhood playground games for phones and computers. Play with AI friends or up to 8 people online.

**Games:** Hide and seek, Tag, Stuck in the mud, Red light green light, Capture the flag, The floor is lava.

**Play:** https://iand74.github.io/playtime-pals/ (once GitHub Pages is on: Settings > Pages > Deploy from a branch > `main`, `/ (root)`)

**Controls:** drag anywhere to move, hold Sprint, and tap the action button (Lunge, Dodge, Shove, Search or Throw, depending on the game). On a keyboard, use the arrow keys or WASD, Shift to sprint and Space for the action.

**Put it on your phone:** open the link, then Share > Add to Home Screen (iPhone) or menu > Install app (Android).

Every round is played on a newly generated map, shared with everyone in the room.

## How it works

Plain HTML, CSS and JavaScript with no build step.

- `js/sim.js` holds the rules, `js/ai.js` the AI friends, `js/maps.js` the map generator, `js/draw.js` the drawing, `js/net.js` online rooms and `js/main.js` the screens.
- Online rooms connect players directly to the host's device (WebRTC, using [PeerJS](https://peerjs.com) and its free public server for introductions). There are no accounts or stored data. Players can send set emojis but cannot type messages.
- `npm test` plays AI-only rounds of every game to check they finish properly.

PeerJS (MIT) and the Archivo font (OFL) are bundled in `vendor/`, with their licences.
