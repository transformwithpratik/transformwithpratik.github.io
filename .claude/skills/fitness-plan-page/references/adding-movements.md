# Adding an animated movement

All movements live in `EX` in `assets/rig.js`; each needs a camera in `CAM`. For one client only, put them in a separate file and build with `--moves extra.js`:

```js
Object.assign(EX,{
 goblet:{hot:['quad','glute'],track:j=>j.hip,cap:['Drive up','Stand tall','Sit down'],A:{...},B:{...},bg(j){kit.shadow(178,46)},fg(j){}}
});
Object.assign(CAM,{goblet:[184,136,1.2]});
```
(In an `--moves` file, start each movement on its own line with one space of indent, as above. The builder finds names that way.)

Copy the closest existing movement and change it. That is faster and safer than starting blank.

## Space
Canvas 360 × 250, y grows downwards, floor at y=232. Side view faces right. Standing: ankle [180,226], hip [178,137], shoulder about y=83, head about y=60. Segment lengths: thigh 46, shin 44, torso 54, upper arm 31, forearm 29.

## Side view (default)
`A` is the start of the lift, `B` is the top of the effort (muscles fully lit). The rep eases A to B in 1 s, holds, returns in 1.9 s.

| Key | Meaning |
|---|---|
| `hip` | hip position |
| `t` | torso lean in degrees: 0 upright, 90 face down, -90 lying on the back |
| `n`, `c` | head tilt, spine curl |
| `hN` or `uN`+`fN` | near hand target (joints solved), or upper arm + forearm angles |
| `aN` or `thN`+`sN` | near ankle target, or thigh + shin angles |
| `hF`, `uF`, `aF`, `thF`... | far limbs, only when they differ |
| `es`, `ks` | which way the elbow (default 1, backwards) and knee (default -1, forwards) bend |
| `ft`, `toe` | foot angle, or a pinned toe position |

Limb angles: 0 points down, 90 forwards, 180 up, negative backwards. Use angles for curls, extensions and raises so the hand draws an arc. Use targets for presses, squats and rows.

## Front or back view
`view:'front'` or `'back'`, with `sy` shoulder height, `hy` hip height, `h:[x,y]` hand, `e:[x,y]` elbow (x measured from the centre line and mirrored), `k` knee, `a` ankle. Add `L` to a key for a different left side. Without `e`, use `es:1` when hands are above the shoulders so elbows point down and out.

## Other parts
- `hot`: muscles, main one first. Side: chest lats back lowback abs glute quad ham calf delt rear bi tri fore. Front: chest lats traps abs obl delt deltR tri bi.
- `track`: the point whose path is drawn as the white dotted line.
- `cap`: three short cues (lift, hold, return), or one line for holds and cardio.
- `hold:1` for stretches and planks. `cyc` + `fn(t)` for walking, cycling and alternating moves.
- `bg` draws equipment behind the athlete, `fg` in front. `kit` has floor, shadow, bench, stack, cable, pulley, plate, barEnd, dbEnd, db.
- `CAM`: `[centreX, centreY, zoom]`. Fill the frame; lying moves take about 1.5.

## Check it
Run `scripts/check.py` and read `poses.png`. **Look at the mid pose as closely as the ends.** Joint direction has been wrong before (pull-up, pulldown and push-up elbows) while the start and end looked fine. Ask of each pose: do elbows and knees bend the way they do in the gym, are feet and hands on something solid, is the right muscle red? Wrong elbows: flip `es`. Wrong knees: flip `ks`.
