---
name: camera
description: Takes a photo with the Mac's camera (macOS only; needs ffmpeg and Node 22.18+). Use during a board game, a meeting or live notes, when you need to see the table, the board or the whiteboard.
---

# Camera

The `camera` script sits next to this SKILL.md.

1. Run `<this-skill-dir>/camera list` to see the cameras. It needs no permission.
2. Run `<this-skill-dir>/camera photo [--camera NAME]` with a Bash timeout of at least 3 minutes.
   The dialog waits up to 2 minutes for the user.
   - Without `--camera` it uses `$AGENT_CAMERA`, or else the first camera.
   - The user approves the camera for one hour in a macOS dialog.
   - The output has a `Token: … Pass --token …` line, also when the photo failed after the user allowed it.
     Pass `--token <token>` on the next photos to skip the dialog until it expires.
   - A Continuity Camera "Desk View" camera gives a top-down view of the table.
3. Read the printed JPEG path to see the photo.
4. Show the user the photos that are useful to them.

A refusal or an error exits with code 1 and says why. Do not retry a refusal on your own.
If it says "the camera did not answer…", ask the user to allow camera access for Agent Camera in the macOS prompt, then try once more.
Exit code 2 means a usage error.
