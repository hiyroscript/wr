# World Racers

A kart racer for the browser. Race three CPUs, or two to four players in an online room.

Classic Race needs nothing but the files: open `index.html`. Online Play needs the server in
`server/`, which runs on Cloudflare's free plan and hands out the page as well.

## Put it online

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up). It does not ask for a card.
Then pick one of these two ways.

### A. From GitHub, without installing anything

After this, every push to `main` goes online by itself.

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com/) and go to **Workers & Pages**.
2. Choose **Create application**, and then to import or connect a **Git repository**.
3. Sign in to GitHub, allow Cloudflare to see this repository only, and select it.
4. Use these settings:
   - Name: `world-racers` (the same as `name` in `wrangler.jsonc`)
   - Production branch: `main`
   - Build command: leave it empty
   - Deploy command: `npx wrangler deploy`
5. Choose **Deploy**. After a minute or two the page shows your address, which looks like
   `https://world-racers.YOUR-NAME.workers.dev`.

### B. From your own computer

Install the current [Node.js](https://nodejs.org/) (22.19 or newer), and then run this in the folder of the game:

```sh
npm install
npx wrangler login    # opens the browser, where you allow it
npx wrangler deploy   # prints your address
```

The first time, it asks you to choose a name for your `workers.dev` address. A new address can take a
minute to work.

### Check that it works

Open the address, choose **Online Play**, type in a name and create a room. Then open the same address in
another browser or on a phone and join with the code.

### Keep the old address too

GitHub Pages only hands out files, so Online Play stays locked there until it knows your server. To
unlock it, write your address into `index.html` and push:

```html
<meta name="game-server" content="https://world-racers.YOUR-NAME.workers.dev">
```

The server only answers pages that it knows. `ORIGINS` in `wrangler.jsonc` lists those besides its own,
and `https://hiyroscript.github.io` is in there already.

## Try it on your own computer

```sh
npm install
npm start
```

Open the address that it prints, usually `http://localhost:8787`, in two windows. This needs no account.

## What it costs

Nothing. The free plan has daily limits, and beyond them Online Play stops until midnight UTC. There is no
bill. The limit that comes first is the time that rooms are open: about 28 hours a day, added up over all rooms.
A room closes by itself when everybody has left or when nothing has happened in it for ten minutes.

## How it keeps cheaters out

- **The server drives all the cars.** A page only sends which buttons are down. It cannot send a
  position, a speed, an item or a lap time, so there is nothing to forge. The server runs the same rules
  (`js/race/race.js`) as the page.
- **A page only hears what it may show.** The items, the fuel and the charge of the others are not in what it
  gets, so a changed page cannot reveal them.
- **Cars, readiness and the start** are up to the server as well. Two players cannot have the same car.
- **What nobody can prevent** is a program that presses the buttons for somebody. The host can remove a player, and
  their address cannot get into that room again.

## How it stays private

- A private room is in no list. Its code is one of 887 million, drawn at random, and after twelve wrong
  guesses an address has to wait for ten minutes.
- There are no accounts, no cookies and no database. Names and rooms are only in memory and are gone when the room
  closes. The name also stays in the player's own browser.
- Players never see each other's addresses. The connection is encrypted.
- Names and titles are cleaned on the server and are only ever shown as text.
- Creating rooms, joining them and sending messages all have limits, and only known pages may connect.

## Where things are

| | |
|---|---|
| `js/race/race.js` | The rules, for the page and for the server |
| `js/net/wire.js` | What both sides say to each other during a race |
| `js/net/online.js` | The connection, and the copy of the race on the page that runs ahead of the server |
| `js/ui/rooms.js` | The screens for the name, the rooms and the cars |
| `server/room.mjs` | A room, from the first player to the results |
| `server/lobby.mjs` | The list of public rooms, and the limits for each address |
| `server/worker.mjs` | How all of this runs on Cloudflare |

After a change to a car, an item or `js/race/hitbox.js`, run `node server/measure.cjs`. After a change to
`js/net/wire.js`, raise its `version`.

## Tests

```sh
npm test                   # the rules, the rooms and the page
node tests/browser.cjs     # the page in a real browser, needs Playwright
node tests/online.cjs      # a room in real browsers, needs Playwright
```
