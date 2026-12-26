# Signal Jump

A 3D runner through Bengaluru traffic. You jumped the red light at Silk Board, so now you have to outrun the cop to Majestic, on foot.

- 10 stops, from Silk Board to Majestic. Each stop has its own light: a clear morning, a cloudburst, sunset, night.
- Streets end in metro work, so you have to turn with the diversion.
- Dodge autos, buses, cars, water tankers and scooters on the wrong side. Jump potholes, dug-up roads, barricades and cows. Slide under hanging cables and girders.
- Trip once and the cop closes in. Trip again before you shake him off and you are caught.
- Filter coffee lets you run through anything for five seconds.

Stop names are real. The streets between them are invented, and distances are shortened.

**[Play it](https://signaljump.vercel.app/)**

![Signal Jump title screen](public/card.jpg)

## Controls

Arrow keys or WASD. Space, P or Esc pauses. M mutes. On a phone, swipe.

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
- `src/run.js` is the game itself, with no graphics. The tests play 300 courses to Majestic and part of the way back.
- `src/world.js`, `src/models.js`, `src/textures.js` build the city. All of it is made in code.
- `src/audio.js` makes every sound and the music.

Uses [three.js](https://threejs.org) (MIT) and [Baloo Tamma 2](https://fonts.google.com/specimen/Baloo+Tamma+2) (SIL Open Font License).

MIT licensed.
