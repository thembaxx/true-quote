# QuoteDesk visual review

Chromium captured the running local web desk at `/app`. The tablet and phone use touch-enabled browser viewports. These images show the web implementation. The SwiftUI screens still need a separate review in Xcode on iOS and iPadOS.

| Viewport | Original desk | First revision | Final desk | Menu | Live comparison |
| --- | --- | --- | --- | --- | --- |
| Desktop 1440 × 900 | [Before](desktop-before.png) | [Review](desktop-review.png) | [After](desktop-final.png) | [Before](desktop-menu.png) · [After](desktop-menu-final.png) | [Before](desktop-quote.png) · [After](desktop-quote-final.png) |
| Tablet 834 × 1112 | [Before](tablet-before.png) | [Review](tablet-review.png) | [After](tablet-final.png) | [Before](tablet-menu.png) · [After](tablet-menu-final.png) | [Before](tablet-quote.png) · [After](tablet-quote-final.png) |
| Phone 390 × 844 | [Before](phone-before.png) | [Review](phone-review.png) | [After](phone-final.png) | [Before](phone-menu.png) · [After](phone-menu-final.png) | [Before](phone-quote.png) · [After](phone-quote-final.png) |

The browser opened and dismissed the desk menu, selected **Car cover**, verified the editable draft and submitted a car-cover comparison to the local backend. No proposal was requested. The initial phone result shows the terms and price. The [scrolled phone view](phone-actions.png) shows the full offer action above the composer.

## Findings against the 25 rules

| Rules | Review and changes |
| --- | --- |
| 1–4 · Shape | Replaced the pill around multi-line terms with 12px corners. Category actions, the main offer action and the menu footer also use 12px corners. Kept the composer larger and removed the inner icon boxes. |
| 5–8 · Spacing | Reduced the tall category tiles to 48px controls. Used 8px between controls and 16px above the group. The catch has space around every line. The empty area on a tall tablet keeps the question and composer together. |
| 9–12 · Alignment | Aligned the outer category buttons with the composer after inspecting the first revision. The four controls share one row on desktop and tablet and two rows on the phone. Consistent 20px line icons leave room for “Personal loan” on one line. Menu text follows a shared icon column. |
| 13–16 · Hierarchy | Removed the repetitive introductory label. The title leads, the second line is quieter and the composer follows. In the answer, the excess precedes the price. The monthly amount and annual context remain distinct. |
| 17–21 · Decoration and states | Removed decorative rings, the tilted gradient frame, colored icon backgrounds and tile shadows. The composer retains soft depth. Verification and warnings both pair a symbol with text. |
| 22–25 · Identity | Retained the QuoteDesk mark, editable comparison shortcuts, seasonal renewal link, provider disclosure and actual engine output. The tablet and desktop use a side drawer. The compact menu opens from below. |

The page width matched the viewport in every final capture. The offer action measured 48px high and Close measured 44px. Physical-device behavior, Apple system fonts, native speech permissions and SwiftUI sheet presentation are outside this browser review.
