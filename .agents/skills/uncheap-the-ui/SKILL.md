---
name: "uncheap-the-ui"
description: "Use when designing, building, or reviewing app UI (iOS/SwiftUI, React Native, web) to catch the details that make an app feel cheap and fix them so it feels premium."
---

# Uncheap the UI

The idea behind every rule: **cheap apps leave the user doubting. Premium apps clear up every doubt and guide the user from start to finish.** These details are small and easy to build, but users notice when they're missing, even if they can't say what's wrong.

Apply these rules when you write new screens and when you review existing ones. Each rule has a **Cheap** example and a **Premium** example that show what it looks like on screen. Build the Premium version.

## The 12 rules

### 1. Always show legal copy near commitment buttons
- **Cheap:** an email field and a Continue button with nothing under them.
- **Premium:** "Enter your email to get started", email field, full-width Continue button, then directly under it in small gray text: *"By continuing, you agree to our **User Agreement** and acknowledge that you understand the **Privacy Policy**."* Both document names are underlined links.
- Put this line on sign-up, sign-in, paywall, and purchase screens, and anywhere the user enters an email, phone number, or payment details. Use small secondary text that is still readable.
- Why: it tells the user a real business is behind the app, which builds trust at the moment they share personal data.

### 2. No dead-end empty states
- **Cheap:** an illustration, "Get your first order", one line of explanation, then a large empty bordered box with no button, so the user is stuck.
- **Premium:** the same illustration and copy, plus a primary CTA such as "Create Quick Sale" and an optional secondary link such as "Learn how it works".
- An empty state has three parts: what this space is for, why it's empty, and what to do now. Never leave an empty container on screen without an action in it.
- Why: users need to feel in control. A dead end makes the app feel unfinished.

### 3. Add helper text wherever the outcome is unclear
- **Cheap:** "What's your annual income (before tax)?" with a bare "$" field. Why do they need this, and who sees it? Another example: an "Add a note / For your order" sheet with a Send button, where it's unclear whether the courier, the restaurant, or support reads it.
- **Premium:** one line under the field, such as *"Used only to calculate your plan. Never shared."* or *"Your driver will see this note at drop-off."*
- Add it to form fields, sensitive questions, toggles, destructive or public actions, and anything shared with other people.
- Why: uncertainty makes users hesitate, and that feels cheap. One line is the difference between feeling guided and feeling lost.

### 4. Always confirm success
- **Cheap:** on an "Edit profile" card with Name, Email, and a black "Save changes" button, the user taps Save and nothing visibly changes.
- **Premium:** the button shows a loading state, then a checkmark appears with "Changes saved" (toast or inline), with a light haptic. For bigger actions, show a success screen with what happens next and where to find the result.
- It doesn't need to be much. It just needs to confirm the action.
- Why: without confirmation, users wonder whether it worked, what comes next, and where to check.

### 5. Write specific, actionable error messages
- **Cheap:** a system-style dialog that says "An error occurred." with OK and Cancel buttons.
- **Premium:** "Create a password" field with a red border and an inline red message under it: ⓘ *"Use at least 8 characters."*
- Show the error inline next to the field that caused it, say what failed and how to fix it, and keep what the user typed. For network or server errors, explain plainly and offer Retry. Avoid modal alerts for validation errors.
- Why: vague errors suggest nobody put time into the app.

### 6. Replace basic spinners with informative loading
- **Cheap:** an "Add Card" form dimmed by an overlay with one generic spinner in the middle and no explanation.
- **Premium:** a skeleton loader that mirrors the final layout (gray blocks for images, bars for text lines inside the real nav and header), or progress text that changes as work happens ("Verifying card…" → "Securing payment…"), or a meaningful animation.
- Rule of thumb: find a way to tell the user what's going on. Use skeletons for content and status text for processes longer than about 1 second.
- Why: waits feel longer when users don't know what they're waiting for.

### 7. Never ask for information the app already knows
- **Cheap:** screens in a row asking "What's your address?", "What's your email?", and "What's your phone number?" when the user has already entered them, and asking again after every login.
- **Premium:** fields prefilled from the account or from earlier steps, with an "Edit" option, and the data persisted across sessions.
- Pull from the account, the device (Sign in with Apple, autofill, contacts with permission), or earlier steps. Never ask for the same field twice in one flow.
- Why: it's like someone asking your name twice in a two-minute conversation. It feels like they weren't listening.

### 8. Keep icons consistent
- **Cheap:** a settings list (Home, Search, Notifications, Favorites, Privacy, Account) where the icons have **mixed stroke weights**, **filled icons next to outlined ones**, and **random colors** (a blue search icon, a pink heart, a black bell). Also cheap: tinted, semi-transparent blobs of different colors behind each icon (the "AI slop" look).
- **Premium:** one icon family (for example SF Symbols only), with the same stroke weight, the same style (all outline, with filled reserved for selected states), the same size, and one neutral color, using the accent color only for meaning.
- Why: our brains spot inconsistent patterns right away, and the app looks thrown together.

### 9. Write clear, literal button and label copy
- **Cheap:** a button that says "Let's go" for a purchase, or "Add" on a product.
- **Premium:** "Confirm purchase" and "Add to cart". Use verb plus object so the label says exactly what will happen.
- Don't be cute on action labels. Keep the personality for headlines and empty states.
- Why: premium apps are clear and concise about what each action does.

### 10. Ask for permissions in context, after showing value
- **Cheap:** on first launch, before showing any value, the app asks for location, notifications, and tracking back to back.
- **Premium:** ask for location only when the user opens the map, notifications after they create something worth a reminder, and the camera when they tap Scan. Before the system prompt, show a short pre-permission screen that explains the benefit.
- Only request permissions the feature actually uses.
- Why: users don't hand over access to an app they don't trust yet.

### 11. Make filters easy to reset
- **Cheap:** a filter list with eight options checked (Under $50, Free shipping, In stock, 4 stars & up, …) and no way to clear them except unchecking each one.
- **Premium:** a filter sheet with a primary "Apply" button and a secondary outlined **"Clear all filters"** button directly below it. Show the active-filter count on the filter entry point ("Filters · 3") and let users remove a single filter by tapping its chip.
- Why: unchecking everything by hand feels careless, and users want to feel in control.

### 12. Never truncate information needed for decisions
- **Cheap:** "Refund policy: Refunds go back to your original payment method within 5–7 business d…" cut off above a "Buy now · $129" button, which hides the critical part.
- **Premium:** the full text is visible, with the deal-breaker emphasized: *"Refunds go back to your original payment method within 5–7 business days. **Final sale items can't be returned or exchanged.**"*
- Never truncate prices, plan details, renewal terms, dates, or restrictions. Wrap the text or resize the layout. Only truncate secondary content, and always offer a clear way to expand it.
- Why: hiding important information makes the app more annoying than helpful, and on purchase screens it erodes trust.

## Review checklist

For each screen or flow, check:
- [ ] Legal copy with linked Terms and Privacy on sign-up, login, paywall, and purchase screens
- [ ] Every empty state has a CTA, and there are no empty boxes
- [ ] Unclear or sensitive inputs have one-line helper text
- [ ] Every action shows success feedback
- [ ] Errors are specific, inline, and red with a fix, not "An error occurred"
- [ ] Loading uses skeletons or progress text, not a bare spinner on a dim overlay
- [ ] No re-asking for known data, and data is prefilled and persisted
- [ ] One icon family, consistent weight, fill, and color, with no random tinted blobs
- [ ] Button labels are verb plus object and literal
- [ ] Permissions requested in context, with a pre-prompt
- [ ] Filters have "Clear all filters" and an active count
- [ ] No truncated decision-critical text near a buy or confirm button

## Output format when reviewing

Group findings by screen. For each finding, give the rule number and name, what's wrong (describe the Cheap pattern you see), and the concrete Premium fix, with code when the stack is known (SwiftUI by default for iOS). Finish with the 3 highest-impact fixes to do first. Paywall, onboarding, and checkout come first because they affect revenue most.