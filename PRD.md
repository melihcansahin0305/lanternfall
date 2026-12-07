# Lanternfall: a real roguelite run that fits in a coffee break

> **Release:** first release · **Kind:** browser game · **Owner:** melihcansahin0305

## Problem

People with a few spare minutes want to play something that feels like a real game, but most games they enjoy need 30 minutes or more before anything happens, so they never start them on a short break. The short-session options they do have, mostly mobile games, feel like slot machines. Today they fill the gap by scrolling, or they don't play at all.

## Evidence

- The owner's own habit: they skip starting games they like on short breaks because those games need 30+ minutes to get anywhere.
- Assumption: three friends of the owner share this pattern. Validate by asking each, before the playtest week, how often they start a game on a break of under 10 minutes.
- Assumption: a run of 3 to 8 minutes is short enough to start on a break and long enough to feel like progress. Validate with the median run length in the bet's window.

## Why build it, and why now

It opens in a browser tab with nothing to install, a run is over in minutes, and the light that is both your health and your clock makes every second tense, so a short session still feels like a real game rather than a timer on a slot machine. Death is one keypress from the next run, so the cost of "one more" is near zero. Now, because the owner wants to learn game development, and wants to find out whether a software factory can build something that is actually fun, not only a CRUD app.

## Users and the job

- **Primary user:** the owner and friends like them, on a laptop with a keyboard, with a 5 to 15 minute break.
- **Job:** When I have a few minutes free, I want to play something tense that starts instantly, so I can feel I played a real game and still get back on time.
- **Not for:** players who want long sessions, story, or online competition; phone or touch-only players.

## The bet

- **Hypothesis:** If we ship Lanternfall's first release, the owner and three friends will start another run within 60 seconds of dying in most runs, because a short, tense run with an instant restart pulls you into "one more".
- **Signal:** the share of finished runs (runs that ended in death) followed by a new run from the same player within 60 seconds, and the median length of finished runs.
- **Command:** `bun run stats` prints exactly four lines:
  ```
  runs: <all runs started>
  finished_runs: <runs that ended in death>
  restart_within_60s: <n>/<finished_runs> (<percent>%)
  median_run_seconds: <whole seconds, 0 when there are none>
  ```
  On an empty database it prints the same four lines with zeros (`restart_within_60s: 0/0 (0%)`). Phase 1 builds this command.
- **Threshold:** `restart_within_60s` is at least 50%, and `median_run_seconds` is between 60 and 900, over at least 30 finished runs.
- **Window:** the 7 days of playtesting by the owner and three friends, starting the day the last phase merges.
- **Wrong if:** fewer than half of finished runs are followed by a restart within 60 seconds (most runs end with closing the tab), or the median run is under 60 seconds (too hard) or over 900 seconds (too slow).

## Outcome

- Opening the page starts a run, with no menu to click through.
- The player descends floor after floor of generated mine rooms, managing a shrinking light, collecting oil and avoiding enemies that move only in the dark.
- Death shows what happened and how deep they got, and one key starts the next run.
- Every run is recorded, and the owner can read the bet's numbers with one command.

## Invariants

- A run starts within 2 seconds of opening the page, with no click.
- Everything is playable with the keyboard alone.
- The game runs at 60 frames per second on a normal laptop.
- The game never waits on recording: if saving a run fails, play continues and the failure is logged.
- No account, no sign-in, no purchases, no ads. Run records stay on the machine that serves the game.

## Acceptance

- [ ] Opening the page starts a run within 2 seconds, with no click, and the whole game is playable with arrow keys or WASD plus R.
- [ ] With no oil collected, the light runs out between 60 and 90 seconds into a floor; each oil pickup visibly grows the light.
- [ ] Every floor is a generated layout of several connected rooms, and the exit is always reachable from the start.
- [ ] Enemies never move while inside the light, and move toward the player while outside it; a hit visibly shrinks the light.
- [ ] The death screen shows depth reached, run time and cause of death (darkness or an enemy), and R starts a new run within 1 second.
- [ ] The death screen lists the player's last 10 runs with depth, time and cause, and they survive a server restart.
- [ ] Pressing F shows a frame-rate readout, which stays at 58 or above on floor 5 in Chrome on a mid-range laptop.
- [ ] `bun run stats` prints the four lines from "The bet", and the numbers match a hand count over a test set of runs.

## Phases

The factory files one phase at a time. Each phase leaves the game playable.

### Phase 1: One lantern, one room

- **Proves:** the light-as-health-and-clock loop runs end to end, from opening the page to dying and restarting, and every run is recorded for the bet.
- **Outcome:** the player opens the page, moves through a simple single-room floor, watches the light shrink, picks up oil to grow it, reaches the exit to go one floor deeper, dies when the light runs out, and presses R to go again. The owner runs one command and sees the run numbers.
- **Acceptance:**
  - [ ] The game starts with one command; opening the page starts a run within 2 seconds with no click; arrow keys or WASD move the player; the light shrinks over time, oil grows it, and stepping onto the exit starts the next floor one level deeper.
  - [ ] When the light reaches zero, a death screen shows depth and run time, and pressing R starts a new run within 1 second.
  - [ ] Each run's start and end (depth, length, cause) is recorded and survives a server restart, and `bun run stats` prints the four lines from "The bet", with zeros on an empty database.
  - [ ] One command runs every test, and CI runs it on every pull request.
- **Before Phase 2 is filed:** Phase 1 is merged, and the owner plays three runs, sees each one counted by `bun run stats`, and confirms R restarts without touching the mouse.

### Phase 2: The mine

- **Proves:** generated floors make each descent feel different without ever trapping the player.
- **Outcome:** every floor is a generated layout of several connected rooms with walls, oil scattered through them, and an exit placed away from the start.
- **Acceptance:**
  - [ ] Each floor has at least 3 connected rooms, and walls block movement and light.
  - [ ] The exit is reachable from the start on every floor; a test checks this over 1,000 generated floors.
  - [ ] The same seed produces the same floor, and the seed of each run is recorded.
- **Before Phase 3 is filed:** Phase 2 is merged, and the owner descends five floors in one run and sees five different layouts.

### Phase 3: Things in the dark

- **Proves:** the light becomes a tactical choice, not only a timer.
- **Outcome:** enemies wait in the dark, creep toward the player only while outside the light, and a hit costs light. Death has a cause.
- **Acceptance:**
  - [ ] Enemies never move while inside the light, and move toward the player while outside it; a test covers both.
  - [ ] A hit visibly shrinks the light, and the death screen and the run record show the cause: darkness or an enemy.
  - [ ] Pressing F shows a frame-rate readout, which stays at 58 or above on floor 5 in Chrome on a mid-range laptop.
- **Before Phase 4 is filed:** Phase 3 is merged, and the owner dies once to darkness and once to an enemy, and both causes appear in the run record.

### Phase 4: Run history

- **Proves:** seeing your past runs pulls you into the next one.
- **Outcome:** the death screen lists the player's recent runs, so each death is a comparison with the last few.
- **Acceptance:**
  - [ ] The death screen lists the player's last 10 runs, newest first, with depth, time and cause, and marks the run that just ended.
  - [ ] The list survives a server restart, and the game still plays if the list fails to load (the screen says "history unavailable").
- **Before the playtest week starts:** Phase 4 is merged, and the owner plays five runs and sees all five in the list in the right order.

## Non-goals

- Accounts, sign-in, online leaderboards or multiplayer.
- Purchases or ads of any kind.
- Sound and music (a later release).
- Permanent unlocks or progression between runs (a later release).
- Mouse, touch or gamepad controls, and phone layouts.
- Public hosting; the owner serves the game for the playtest.

## Open questions

- [ ] Confirm: the threshold is at least 50% of finished runs restarted within 60 seconds, with a median run of 60 to 900 seconds, over at least 30 finished runs. The requirements gave the signals but no numbers; 50% is "most runs", 60 and 900 seconds come from your "wrong if".
- [ ] Confirm: the window is the 7 days starting the day Phase 4 merges.
- [ ] Confirm: Phase 1 cuts generated layouts and enemies; a floor is one open room with random oil and exit. Phases 2 to 4 add the mine, enemies and history.
- [ ] Confirm: a run ended by closing the tab counts in `runs` but not in `finished_runs`, so it does not move `restart_within_60s` either way. Settle by deciding whether tab-close mid-run should count as a death.
- [ ] Confirm: players are told apart by a random id kept in the browser, with no account; clearing browser storage makes a new player.
- [ ] Confirm: with no oil, the light lasts 60 to 90 seconds on a floor, to land runs in your 3 to 8 minute range. Tune after the first playtest.
- [ ] Confirm: controls are arrow keys or WASD to move, R to restart, F for the frame-rate readout.
- [ ] Confirm: no title screen; the page opens straight into a run, which is how the 2-second rule is met.
- [ ] Confirm: during the playtest you run the game on your machine and friends reach it over your local network or a tunnel you choose, so all runs land in one database. Settle by picking how friends connect before the playtest week.
- [ ] Confirm: "a normal laptop" means a mid-range laptop from the last five years running current Chrome.
