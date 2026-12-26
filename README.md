# Signal Jump

A 3D runner through Bengaluru traffic. You jumped the red light at Silk Board, so now you have to outrun the cop to Indiranagar, on foot.

- 11 stops, from Silk Board to Indiranagar. Each stop has its own light: a clear morning, a cloudburst, sunset, night.
- Streets end in metro work, so you have to turn with the diversion.
- Dodge autos, buses, cars, water tankers and scooters on the wrong side. Jump potholes, dug-up roads, barricades and cows. Slide under hanging cables and girders.
- Trip once and the cop closes in. Trip again before you shake him off and you are caught.
- Filter coffee lets you run through anything for five seconds.

Stop names are real. The streets between them are invented, and distances are shortened.

**[Play it](https://signaljump.vercel.app/)**

![Signal Jump title screen](public/card.jpg)

## Controls

Arrow keys or WASD. Space, P or Esc pauses. M mutes. On a phone, swipe.

## The route

Silk Board, HSR Layout, 27th Main, Agara, Koramangala, Outer Ring Road, Marathahalli, Mahadevapura, Domlur, 100 Feet Road, Indiranagar. Each stop has its own local cafes, pubs, restaurants and offices, listed in `src/names.js`. A name appears once on the way out, never twice. The names are there because they are part of the city. They are in plain lettering, not logos, and none of these places is connected with the game.

## Leaderboard

After a run you can save your score under a name. The browser sends the course number and the key presses, not the score: the server plays the run again and works the score out itself. It also checks that enough time has passed for the run to be real. This stops made-up scores, but not a bot that really plays.

Each player keeps their best run. A random ID kept in the browser marks which row is yours. The database stores a hash of that ID, the name, the score and the furthest stop, plus short-lived run tickets and hashed-address counters that limit spam.

It needs a Redis database with `KV_REST_API_URL` and `KV_REST_API_TOKEN` set. Without one, the game runs with no leaderboard. `npm run dev` uses a pretend one in memory. If you change `src/run.js` or `src/course.js` in a way that changes how a run plays out, raise `RULES` in `src/run.js`.

## Run it

```
npm install
npm run dev     # http://localhost:5196
npm test
npm run build   # static site in dist/
```

Add `?demo` to watch it play itself, and `?seed=8` to get the same course every time.

## How it fits together

- `src/course.js` lays out streets and obstacles, and always leaves a way through.
- `src/run.js` is the game itself, with no graphics. The tests play 300 courses to Indiranagar and part of the way back.
- `src/world.js`, `src/models.js`, `src/textures.js` build the city. All of it is made in code.
- `server/` is the leaderboard. It becomes one Vercel function, `/api/scores`.
- `src/audio.js` makes every sound and the music.

Uses [three.js](https://threejs.org) (MIT) and [Baloo Tamma 2](https://fonts.google.com/specimen/Baloo+Tamma+2) (SIL Open Font License).

MIT licensed.
