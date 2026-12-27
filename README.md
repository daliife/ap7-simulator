# AP-7 Simulator

Three lanes. Two of them full of trucks.

A small browser game about driving on the AP-7: a convoy fills the right lane, and in the middle lane, trucks overtake it at a difference of a few kilometres per hour. Trucks respect the law and stay out of the left lane, where all the cars are trying to escape them. Drive as far as you can. Made for phones, and it works on desktop too. In Catalan, Spanish and English.

## Controls

| | Change lane | Pause |
| --- | --- | --- |
| Phone | Swipe, or tap the left or right half of the screen | Pause button |
| Keyboard | Arrow keys or A / D | Esc or P |

## Development

Requires Node 22.

```sh
npm install
npm run dev      # play locally
npm test         # rules, traffic fairness and texts
npm run build    # type check and build into dist/
```

To try it on a phone in the same Wi-Fi network, run `npm run dev -- --host` and open the network address it prints.

## How it works

- `src/game/` holds the rules, with no rendering code. All tuning values (speed, traffic density, warning times) are in `config.ts`.
- `src/render/` draws the scene with Three.js. All models are built in code.
- `src/ui/` and `src/i18n/` hold the HTML screens and the texts.

Traffic is random but never impossible. Before new trucks are added, `src/game/fairness.ts` looks ahead and rejects any combination that would leave a player without a way out. The tests confirm it with a bot that only sees what a player sees.

## Publishing

Every push to `main` tests, builds and publishes the game to GitHub Pages. This needs one setting, once: in the repository, set **Settings > Pages > Source** to **GitHub Actions**.

If you rename the repository, change `base` in `vite.config.ts` and the addresses in `index.html` to match.
