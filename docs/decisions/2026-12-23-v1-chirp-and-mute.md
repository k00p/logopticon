# Decision: v1 chirp, Sound control, and reduced motion

Date: 23 Dec 2026 (America/Los_Angeles). Design decision.

## Problem

v1 asks for a short synthesized chirp when a query commits and when the shelves finish moving. Sound starts off. A Sound control in the panel turns it on or off, and this browser keeps the choice. Reduced motion already turns a layout change into one step. Sound and motion need one rule each, and they must not break each other.

## Decision

- **Default off.** A first visit has no saved choice, so sound is off. While it is off, a chirp request returns at once. The page does not create an AudioContext until the person turns sound on, or until a later visit already has sound saved on and the person makes a gesture.
- **Control.** The panel holds a Sound button beside Reduce motion. The label stays "Sound". `aria-pressed` and the gold fill are true when sound is on. The button is a native control, so keyboard, mouse and touch all work. On a coarse pointer it is at least 44 px. On a phone it stays in the wrapping control row with Motion, Tags, Edits and Info. The Info drawer still holds the readouts and hints. Sound does not hide inside that drawer, because a person must be able to turn sound on without opening Info.
- **Persistence.** The choice is `on` or `off` in `localStorage` under `logopticon.sound`. If storage throws, the choice still applies in memory for this visit.
- **Chirps.** The browser builds each chirp with Web Audio. There is no sound file. A commit chirp is a short rising triangle tone. A settle chirp is a short falling triangle tone. Both last about 90 ms and stay quiet.
- **When they play.** Enter in the query box plays the commit chirp, including an empty Enter that clears the filter. Any layout change that finishes, from a query, a lens, a tag, a layout switch, or the nearness slider, plays the settle chirp. A change that leaves the arrangement as it was does not play.
- **Unlock.** Browsers keep audio silent until a user gesture. Turning sound on is that gesture, so the control starts the audio context then. If a later visit already has sound on, the first pointer or key gesture starts the context, so a settle chirp 3 seconds later can still play. No gesture starts audio while sound is off.
- **Reduced motion.** Reduced motion changes how the shelves move. It does not mute sound, and sound does not restore motion. When reduced motion is on, a layout change finishes in one step, and the settle chirp still plays, because the shelves have finished. If a query commit and that one-step finish happen close together, the player remembers when the commit tone ends on the audio clock, in seconds, and starts the settle tone at the later of now and that end time. The wait is only the time the commit chirp has left, so the two tones do not stack. If the settle comes after the commit has ended, it starts at once.

## Reasons

- Sound off by default suits a phone used anywhere, which is the design review rule.
- Leaving AudioContext unstarted while sound is off keeps the v1 exit test true: with sound off nothing plays, and nothing even prepares to play.
- Matching the Motion control keeps one panel pattern: a fixed name, `aria-pressed`, and a gold pressed fill.
- The settle chirp is a finish signal, not a motion effect, so reduced motion still gets it.
- Two short tones in a row stay readable when the move itself takes no time.
