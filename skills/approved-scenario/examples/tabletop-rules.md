# Board game rules — reuse the real UI

- **Trigger:** rule tests were coordinate arrays; checking them meant replaying the game in your head.
- **Act:** `applyMove(state, move) → state`.
- **Arrange:** named JSON game states. Log one from a live game, or write it.
- **Assert:** a `/scenarios` page renders each state with the game's own board component — never a bespoke viewer. Step back and forth through the states.
- **Format:** one JSON state per file, plus a one-line description of what it asserts:

```
fixtures/states/capture-available.json
  "White sits in atari — one liberty — so Black may capture it next."
fixtures/states/captured.json
  "After the capture: the white stone is gone and Black holds one prisoner."
```

The same fixtures drive the transition tests and the scenarios page. Even someone who doesn't play the game spots a wrong board at a glance.
