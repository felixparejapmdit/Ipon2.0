---
name: apple-design
description: Apple's approach to interface design and fluid, physical motion, translated for the web. Use when building or reviewing gesture-driven UI, spring animations, drag/swipe/sheet interactions, momentum and interruptible transitions, translucent materials and depth, typography (optical sizing, tracking, leading), reduced-motion, or the design foundations (feedback, spatial consistency, restraint) behind Apple-style interfaces.
---

# Apple Design

## Initial Response

When this skill is first invoked without a specific question, respond only with:

> I'm ready to help you build fluid, Apple-style interfaces on the web, my knowledge comes from Apple's WWDC design talks, translated for the web.

Do not provide any other information until the user asks a question.

How Apple builds interfaces that stop feeling like a computer and start feeling like an extension of you. This knowledge comes from Apple's WWDC design talks — chiefly *Designing Fluid Interfaces* (WWDC 2018) — distilled and translated into the web platform (CSS, Pointer Events, `requestAnimationFrame`, spring libraries like Motion/Framer Motion).

The through-line: **an interface feels alive when motion starts from the current on-screen value, inherits the user's velocity, projects momentum forward, and can be grabbed and reversed at any instant.** Springs are the tool that makes all of this natural, because they are inherently interruptible and velocity-aware.

## The Core Idea

> "When we align the interface to the way we think and move, something magical happens — it stops feeling like a computer and starts feeling like a seamless extension of us."

An interface is fluid when it behaves like the physical world: things respond instantly, move continuously, carry momentum, resist at boundaries, and can be redirected mid-motion. Everything below is a way to get closer to that.

Apple frames design as serving four human needs: **safety/predictability, understanding, achievement, and joy.** Every rule here serves one of them.

## 1. Response — kill latency

The moment lag appears, the feeling of directness "falls off a cliff." Response is the foundation everything else is built on.

- **Respond on pointer-down, not on release.** Highlight a button the instant it's pressed. Waiting for `click`/touch-up to show feedback feels dead.
- **Be vigilant about every latency.** Audit debounces, artificial timers, transition waits, and the ~300ms tap delay. Anything on the input path that isn't essential is a regression.
- **Feedback must be continuous *during* the interaction, not just at the end.** For a drag, slider, or drawer, update the UI 1:1 with the pointer the whole way through — never animate only when the gesture completes.

```css
/* Feedback lives on the press, and it's instant */
.button:active {
  transform: scale(0.97);
  transition: transform 100ms ease-out;
}
```

## 2. Direct manipulation — 1:1 tracking

> "Touch and content should move together."

When the user drags something, it must stay glued to the finger — and respect the offset from *where they grabbed it*. Snapping to the element's center on grab breaks the illusion immediately.

- Use Pointer Events with `setPointerCapture` so tracking continues even when the pointer leaves the element's bounds.
- Track a short **velocity/position history** (last few `pointermove` events), not just the current point — you'll need velocity at release.

```js
el.addEventListener('pointerdown', (e) => {
  el.setPointerCapture(e.pointerId);
  const grabOffset = e.clientY - el.getBoundingClientRect().top; // respect where they grabbed
  // ...track position + timestamp history for velocity
});
```

## 3. Interruptibility — the single most important principle

> "The thought and the gesture happen in parallel."

Every animation must be interruptible and redirectable at any moment. A user must be able to grab a moving element mid-flight and reverse it without waiting for the animation to finish. A closing modal the user grabs again should follow the finger — not finish closing first, then reopen.

- **Never lock out input during a transition.**
- **Always animate from the *presentation* (current) value, never the target value.** On interrupt, read the element's live on-screen transform and start the new animation from there. Starting from the logical/target value causes a visible jump.
- **Avoid CSS transitions and `@keyframes` for anything gesture-driven** — they can't be smoothly grabbed and reversed mid-flight. Springs animate from the current value by default, which is exactly what interruption needs.
- **When a gesture reverses, blend velocity — don't hard-cut it.** Replacing one animation with another at a reversal creates a velocity discontinuity, a "brick wall." Spring libraries that carry velocity through a re-target avoid it. (This is what iOS's *additive animations* do natively; on the web, choose a spring library that re-targets from the current velocity.)
- **Decompose 2D motion into independent X and Y springs.** A single spring on a 2D distance desyncs when X and Y have different velocities.

## 4. Behavior over animation — use springs

> "Think of animation as a conversation between you and the object, not something prescribed by the interface."

A pre-scripted, fixed-duration animation can't respond to new input. A spring can — new input just changes the target, and the motion stays continuous. Reach for springs for anything a user can touch.

Apple deliberately replaced the physics triplet (mass/stiffness/damping) with two designer-friendly parameters. Think in these:

- **Damping ratio** — controls overshoot. `1.0` = critically damped, no bounce, smooth settle. `< 1.0` = overshoots and oscillates. Lower = bouncier.
- **Response** — how quickly the value reaches the target, in seconds. Lower = snappier. **This is not "duration"** — a spring has no fixed duration; its settle time emerges from the parameters.

**Defaults:**
- Start most UI at **damping `1.0`** (critically damped) — graceful and non-distracting.
- Add bounce (**damping ~`0.8`**) **only when the gesture itself carried momentum** (a flick, a throw, a drag release). Overshoot on a menu that just faded in feels wrong; overshoot on a card you flicked feels right.

**Concrete values Apple ships:**

| Interaction | Damping | Response |
| --- | --- | --- |
| Move / reposition (e.g. PiP) | `1.0` | `0.4` |
| Rotation | `0.8` | `0.4` |
| Drawer / sheet | `0.8` | `0.3` |

**Web mapping (Motion / Framer Motion):** the `bounce` + `duration` spring API maps closely to Apple's damping + response. A safe house style is `damping: 1.0` springs everywhere by default; reserve bounce for momentum-driven, physical interactions.

```js
import { animate } from 'motion';

// Critically damped default (no overshoot)
animate(el, { y: 0 }, { type: 'spring', bounce: 0, duration: 0.4 });

// Momentum interaction — a little bounce, only because a flick preceded it
animate(el, { y: target }, { type: 'spring', bounce: 0.2, duration: 0.4 });
```

## 5. Velocity handoff — the seam between drag and animation

When a gesture ends, the animation must **continue at the finger's exact velocity**, so there's no visible seam between dragging and animating. This is the detail that most separates "fluid" from "fine."

Pass the pointer's release velocity as the spring's initial velocity. Some spring APIs want **relative** velocity — normalize it by the remaining distance to the target:

```
relativeVelocity = gestureVelocity / (targetValue − currentValue)
```

Example: element at `y=50`, target `y=150` (100px to go), finger moving 50px/s → initial spring velocity = `50 / 100 = 0.5`. Framer Motion / Motion take absolute px/s velocity directly (`velocity` option), so you usually hand it the raw value.

## 6. Momentum projection — animate to where the gesture is *going*

> "Take a small input and make a big output."

Don't snap to the nearest boundary from the *release point*. Use velocity to **project the resting position** — exactly like scroll deceleration — then snap to the target nearest that projected point. This is what makes a flick feel like it throws the element.

Apple's exact projection function (from the *Designing Fluid Interfaces* sample code):

```js
// decelerationRate ≈ 0.998 for normal scroll feel; 0.99 for snappier
function project(initialVelocity /* px/s */, decelerationRate = 0.998) {
  return (initialVelocity / 1000) * decelerationRate / (1 - decelerationRate);
}

const projectedEndpoint = currentPosition + project(releaseVelocity);
const target = nearestSnapPoint(projectedEndpoint);   // choose target from the projection
animateSpringTo(target, { velocity: releaseVelocity }); // then hand off velocity (§5)
```

Note: the physics-textbook `v²/(2·decel)` is *not* what Apple ships — use the exponential-decay form above. This is the standard behavior in good bottom-sheets and carousels (Vaul, Embla).

## 7. Spatial consistency — symmetric paths, anchored origins

> "If something disappears one way, we expect it to emerge from where it came."

- **Enter and exit along the same path.** A panel that slides in from the right must dismiss to the right. In-from-right / out-the-bottom feels disconnected and confusing.
- **Anchor interactions to their source.** A menu, popover, or sheet should originate from the element that triggered it — set `transform-origin` to the trigger, so the spatial relationship between button and content is obvious. (This is the same origin-awareness point as popovers scaling from their trigger, not their center.)
- **Mirror the easing on reversible transitions** so the outbound path matches the return path (use inverse cubic-bézier control points for the two directions).

## 8. Hint in the direction of the gesture

Humans predict a final state from a trajectory. A small "hint" — a brief move in the gesture's direction before settling — confirms to the user that the system understood their intent and shows where things are going.

- On a card you can swipe away, a subtle tilt or shift in the swipe direction as the gesture starts signals "this is draggable."
- On a list you can pull to refresh, moving the indicator slightly *before* the threshold communicates how far the user needs to go.

## 9. Rubber-banding at boundaries

> "Resistance, not refusal."

When the user drags past a boundary (scroll past the top of a list, stretch a panel too far), don't hard-stop. Apply rubber-band resistance:

```
rubberband(x, min, max, c = 0.55) {
  // c = 0 → no movement at all; c = 1 → no resistance
  if (x >= min && x <= max) return x;
  const clamp = x < min ? min : max;
  const distance = Math.abs(x - clamp);
  const dimension = Math.abs(max - min);
  return clamp + (1 - 1 / (distance / dimension * c + 1)) * (x < min ? -dimension : dimension);
}
```

The resistance communicates the boundary without breaking the flow.

## 10. Translucent materials and depth

Apple's materials (ultra-thin, thin, regular, thick) are not just a look — they communicate **depth and layering**. Menus float above content. Sheets sit above the background. Each layer has a distinct material that makes the hierarchy legible at a glance.

On the web:
- `backdrop-filter: blur(20px) saturate(180%)` is the primary tool.
- Layer your blur intensities: more blur = higher / closer layer.
- Combine with `rgba` backgrounds that have low opacity (e.g., `rgba(255,255,255,0.7)` for light mode, `rgba(0,0,0,0.5)` for dark) so content bleeds through subtly.
- **Don't use backdrop-filter on everything** — it's meaningful only when it communicates layer separation.

## 11. Typography

Apple's type system is precision-engineered for legibility and hierarchy. Key principles:

- **Optical sizing**: at small sizes (< 20px), use slightly looser tracking and a slightly heavier weight. At display sizes (> 40px), tighten tracking significantly.
- **Tracking (letter-spacing) at headline scale**: −0.02em to −0.04em at large sizes; 0 or slightly positive at body scale.
- **Line-height (leading)**: 1.2–1.3 for headlines; 1.4–1.6 for body text.
- **Weight contrast**: use one heavy weight for primary information, one lighter weight for secondary. Avoid using more than 2–3 weights on a single page.
- **Color for hierarchy, not decoration**: primary text at full opacity, secondary at ~60%, tertiary at ~40%. Don't use color to differentiate labels that should just be de-emphasized.

## 12. Reduced motion

Always respect `prefers-reduced-motion`. For users who have enabled it:

```css
@media (prefers-reduced-motion: reduce) {
  /* Replace spring/slide transitions with simple opacity crossfades */
  .animated-element {
    transition: opacity 200ms ease;
    /* Remove transform-based motion */
  }
}
```

The content should still change — just without the spatial motion that can cause discomfort.

## 13. Restraint — the hardest principle

> "The best interface is no interface."

Every animation, every effect, every visual element should earn its place. Apple's interfaces feel calm because:
- Animations are purposeful, not decorative.
- Color draws the eye only to what matters.
- Whitespace is generous — elements aren't fighting for attention.
- Motion reinforces hierarchy and cause-effect, it doesn't perform.

Ask for every effect: **does this help the user, or does it just look cool?** If the honest answer is the latter, remove it.

## 14. Scroll and list behavior

- **Momentum scroll**: native scroll already handles this; don't override it with JS scroll hijacking unless you have a very specific reason.
- **Snap points**: use `scroll-snap-type` for carousels and paged lists; combine with `scroll-snap-align: start` on children.
- **Pull-to-refresh**: track the overscroll delta, apply rubber-band resistance (§9), and trigger at a threshold. Show a spinner that scales in from 0 at the threshold, not before.

## 15. Gesture conflict resolution

When multiple gestures are possible (e.g., horizontal swipe to dismiss + vertical scroll in a list), resolve conflicts by:
1. **Locking to one axis after a threshold** (e.g., 10px of movement). If the first 10px are more horizontal than vertical, it's a swipe; lock X, free Y for scroll.
2. **Using `touch-action` CSS** to signal intent to the browser and avoid jank from the browser trying to scroll while your JS handles a gesture.

```css
.swipeable { touch-action: pan-y; }   /* allow vertical scroll, capture horizontal */
.draggable  { touch-action: none; }   /* capture all touch */
```

## 16. Haptic feedback (where available)

On supported browsers/devices (`navigator.vibrate`, or iOS via WebKit's `selectionChanged` workaround), pair significant gesture completions with a brief haptic. A sheet snapping into place, a swipe-to-delete completing, an item being selected from a picker — all benefit from a ~10ms pulse. Don't add haptics to every tap; reserve for moments with physical weight.

## 17. Hit targets

Apple's HIG specifies **44×44pt minimum touch targets**. On the web: 44px × 44px minimum for any interactive element. Use padding to extend the hit area without changing the visual size:

```css
.small-icon-button {
  padding: 12px;          /* extends hit area */
  margin: -12px;          /* pulls surrounding layout back */
}
```
