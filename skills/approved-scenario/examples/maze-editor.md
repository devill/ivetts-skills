# Maze editor — showing beats explaining

- **Trigger:** 3D geometry bugs took paragraphs of coordinates to explain; every fix broke another spot.
- **Act:** `recordTraceForMaze(maze) → build trace` (pure function).
- **Arrange:** an editor page. Click a cell, set inside/outside, ramp, direction, height; the 3D preview updates instantly. A key in the game sends the buggy area to the editor.
- **Assert:** the same page renders the trace in 3D. The user edits the result to what it should be and saves.
- **Format:** setup JSON + approved text trace, one pair per scenario:

```
test-fixtures/approval/SubwayEntranceBug.json    # the cells
__snapshots__/SubwayEntranceBug.txt              # approved trace
  addWall coord=1,1,0 dir=N kind=plain base=0 mat=barrier
  addGround coord=1,1,1 world=(2.000,4.000,2.000) mat=ground
```

The trace diffs as text in CI; the editor is where a human checks it.

## The editor's shape

![Maze editor: 3D render on the left; cell inspector and geometry log on the right](maze-editor.jpg)

- **Big render** of the result, which you can orbit and zoom. Click any element to select it.
- **Inspector:** the selected element's *input* (position, inside/outside, ramp, walkable). Edit it → the render updates.
- **Keyboard shortcuts** for every frequent edit: `e` raise, `r` ramp (hold + arrow = axis), `w` inside, `q` walkable, `+`/`-` elevation. A case takes seconds to set up.
- **Result log:** the selected element's *output* lines. Edit them to what they should be → Preview.
- **Save as…** writes the input and the corrected output as a new scenario.
- **Load…** opens any saved scenario, including one sent over from a bug in the game.

Domain-free: *select an element in the rendered result → see and edit its input and its output side by side → preview → save as a scenario.* It works for anything with a spatial or visual result: circuit boards, floor plans, charts, layouts.
