# 015 — State-transition choreography

Audit of every state swap in the desk flow, applying two rules: one entrance per
container, and exits leave layout immediately so the next state does not queue
behind them. Purpose named per swap (animate gate): all are
_jarring-change prevention_ / _spatial consistency_, none are decoration.

## Timeline

| Element                                                 | Role                   | Before                                                                             | After                                                                            | Relationship                               |
| ------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------ |
| Turn status label (`AssistantReply`)                    | Support                | `mode="wait"`: exit finishes, then enter                                           | `popLayout` crossfade on `spring.snappy`                                         | Together — same slot, same moment          |
| Audit ledger ↔ collapsed pill (`UnderwritingAuditFeed`) | Lead (streaming state) | `mode="wait"`: tall section exits, then pill appears in the gap                    | `popLayout`: pill takes the slot at once, section fades over it                  | Together                                   |
| Audit rows                                              | Support                | Entrance delayed by position (`idx × 40ms`) even though calls arrive seconds apart | No positional delay; each row animates when its call lands                       | Cause → effect, already sequential in time |
| Skeleton → deck (`AssistantReply`)                      | Lead                   | Skeleton at article end fades while cards enter elsewhere                          | Skeleton sits in the deck slot, `popLayout` fade (120ms) over the entering cards | Together, same place                       |
| Intake step swap (`IntakeCard`)                         | Lead                   | `mode="wait"`: 120ms dead exit before the next step starts                         | `popLayout` crossfade, direction via `custom`                                    | Together (same container)                  |
| Intake review rows                                      | Support                | Per-row stagger inside a sliding step (two entrances)                              | Static rows; the step container carries the entrance                             | Container carries                          |
| Composer collapse (`IntentBar`)                         | Support                | `mode="wait"` on a scroll-driven toggle (frequent tier)                            | `popLayout`, 160ms ease-out tween                                                | Together; frequent ⇒ near-imperceptible    |
| Assistant turn wrapper (`page.tsx`)                     | Static                 | Fade + rise around cards that also rise                                            | Opacity only; cards carry all movement                                           | Cards are the lead                         |
| Empty-state headline                                    | Lead                   | Container stagger rise + word-by-word rise (nested)                                | Fade only; `WordReveal` carries the rise                                         | Words are the lead                         |
| Saved-quote removal (`CompareSavedSheet`)               | Support                | Exiting row held layout space through its exit; siblings moved after               | `popLayout`: row leaves layout at once, siblings glide while it fades            | Together                                   |
| Press / toggle / segmented (`spring.snappy`)            | Feedback               | Settles ~250ms                                                                     | 700/40 spring, settles ~180ms                                                    | Read on contact, not watched               |
| Toggle thumb                                            | Feedback               | CSS `transition-[transform]` trailing Motion's per-frame transform                 | Motion owns `transform`; CSS transitions only `scale` + colour                   | One driver per property                    |
| Figure digit roll                                       | State indication       | 80ms × N stagger, 650ms window: readout lags a scrubbing slider                    | 35ms × N (cap 140ms), ~260ms window                                              | Frequent ⇒ readout stays current           |
| Option-row check                                        | Feedback               | `spring.bouncy` (reserved for stamp/seal by token rule)                            | `spring.snappy`                                                                  | One spring per job                         |

## Deliberately not moved

- **Lock sheet save → receipt swap** (`LockQuoteSheet`): stays `mode="wait"`.
  The receipt is the _effect_ of saving; showing both rich states at once
  would overlap the button being replaced. Sequence carries meaning here.
  Its checkmark stagger (90ms) is the same cause→effect beat, seen once per save.
- **Sheets** (`Sheet`): entrance and drag physics already hand velocity
  between gesture and spring; scrim tween at 200ms under a ~350ms spring is
  the intended settle order.
- **Desk header buttons** appearing mid-flow: the menu button shifts when
  New/Compare appear. A `layout` glide was considered and rejected — the
  shift happens once per comparison, and a layout spring on chrome that
  also press-scales is more risk than the one-time 70px slide is worth.
- **Card entrances during streaming**: each card rising as its result lands
  is cause→effect in real time; no added stagger on top of stream timing.

## Feel checks (cannot be judged from code)

- Audit ledger → pill at stream end: scrub a recording at the moment the
  last call flips to done; the pill should feel like the ledger folding,
  not two panels trading places.
- Intake step crossfade at the ages step (tallest height delta): old step
  must not visibly float over the new one's inputs.
- Skeleton → deck: the 120ms fade over entering cards should read as one
  surface settling, not a double exposure. Check on a throttled CPU.
- Digit roll while scrubbing a What-if slider on a real phone: readout
  tracks the thumb with no trailing smear.
