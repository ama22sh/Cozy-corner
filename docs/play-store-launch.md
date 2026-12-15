# Cozy Corner — Play Console launch sheet

Everything to paste into the Play Console for the **closed test**. Support
email (also in `site/cozy-corner/privacy.html`): amazana023@gmail.com

## 1. Create app

| Field | Value |
|---|---|
| App name | Cozy Corner: Books & Puzzles |
| Default language | English (United States) – en-US |
| App or game | Game |
| Free or paid | Free |

## 2. Store listing (Grow → Store presence → Main store listing)

**App name** (max 30): `Cozy Corner: Books & Puzzles`

**Short description** (max 80):

> Sort books onto cozy shelves, read classic stories and decorate your nook.

**Full description:**

> Settle into Cozy Corner, a calm puzzle game about putting a little library back in order.
>
> 📚 SORT THE SHELVES
> Fit every book into the bookcase, so no space is left empty. Tall, short, wide and thin books all need their place. Easy to learn, with 80 levels that grow trickier as you go.
>
> 🕯️ A ROOM OF YOUR OWN
> Decorate your reading room and arrange it your way. New bookcase styles, decorations and the Ocean Blue and Forest Green themes unlock as you finish levels.
>
> 📖 READ THE CLASSICS
> Curl up with ten gentle classics, free inside the game: Anne of Green Gables, Little Women, A Little Princess, The Secret Garden, Pride and Prejudice, Alice in Wonderland and more.
>
> ✨ HELPFUL POWER-UPS
> Stuck? Use a Hint, Move a book or Remove a block. Using one costs a star, so a perfect score still means something.
>
> 🎁 DAILY REWARDS
> Come back each day for coins and gifts, with big chests on days 10 and 20 and a special gift on day 30.
>
> ☁️ YOUR PROGRESS IS SAFE
> Play as a guest, or sign in with Google or email to back up your progress and continue on a new phone.
>
> 🎵 RELAXING MUSIC
> Soft music and gentle sounds, and no time limits: take as long as you like (quicker solves earn more stars).
>
> Cozy Corner is free to play and contains ads.

**App category:** Game → Puzzle
**Tags:** Block puzzle, Casual, Logic puzzle, Puzzle
**Contact email:** amazana023@gmail.com
**Privacy policy:** the public URL of `site/cozy-corner/privacy.html`

**Graphics** (in `docs/store/`):

- App icon: `app-icon-512.png`
- Feature graphic: `feature-graphic-1024x500.png`
- Phone screenshots, in this order: `screenshot-1-room.png` … `screenshot-7-shop.png`

## 3. App content (Policy → App content)

### Privacy policy
The public URL of `site/cozy-corner/privacy.html`.

### Ads
**Yes, my app contains ads.**

### App access
**All functionality in my app is available without any access restrictions.**
(Players can play as a guest. Accounts are optional.)

### Content rating (IARC questionnaire)
- Category: **Game** (puzzle)
- Violence, fear, sexuality, language, drugs, gambling: **No** to all
- Users can interact or exchange content with other users: **No** (no chat)
- Shares the user's current location: **No**
- Allows users to buy digital goods: **No** for now (real purchases aren't in the
  game yet; change this to Yes in the update that adds them)
- Contains ads: **Yes**

Expected result: Everyone / PEGI 3.

### Target audience and content
- Target ages: **13–15, 16–17, 18 and over**. Do **not** select any age under 13:
  that puts the game under the Families policy, which limits ads and needs
  more review.
- "Could your store listing unintentionally appeal to children?": answer honestly.
  The listing has no cartoon characters aimed at kids, so **No**.

### Data safety
Answer **Yes**, the app collects user data, and **Yes**, all data is encrypted in transit (HTTPS).
Users can **request data deletion**: Yes. They can do it in the app, or by email. For the
**delete account URL**, use the privacy page link with `#delete` at the end.

| Data type | Collected | Shared | Optional? | Purposes |
|---|---|---|---|---|
| Personal info → **Name** | Yes | No | Optional (accounts only) | App functionality, Account management |
| Personal info → **Email address** | Yes | No | Optional (accounts only) | App functionality, Account management |
| Personal info → **User IDs** (player ID, Google account ID) | Yes | No | Required | App functionality, Account management |
| App activity → **Other actions** (game progress) | Yes | No | Required | App functionality |
| Device or other IDs (**advertising ID**, via AdMob) | Yes | Yes | Required | Advertising or marketing, Analytics, Fraud prevention |
| Location → **Approximate location** (via AdMob, from IP) | Yes | Yes | Required | Advertising or marketing, Analytics, Fraud prevention |
| App activity → **App interactions** (via AdMob) | Yes | Yes | Required | Advertising or marketing, Analytics |
| App info and performance → **Diagnostics** (via AdMob) | Yes | Yes | Required | Analytics, Fraud prevention |

The AdMob rows follow Google's own guidance. Check it before submitting, in case it changed:
<https://developers.google.com/admob/android/privacy/play-data-disclosure>

### Other declarations
- Government app, financial features, health, news: **No**
- Advertising ID: **Yes**, used for advertising and analytics (AdMob)

## 4. Closed testing (Test and release → Testing → Closed testing)

1. Create a track (the default "Closed testing – Alpha" is fine).
2. Testers: create an email list with at least **12 testers' Gmail addresses**.
3. Upload the release bundle (`.aab`) from EAS. Release name: `1.0.0 (1)`.
   Release notes: "First test version. Thanks for helping! Please report anything odd."
4. Countries: pick the countries your testers are in (or all).
5. **Send for review.** After approval, share the **opt-in link** with testers.
   The 14 days start once 12 testers have opted in.

## 5. Right after the first upload

- **Google sign-in for testers:** Play Console → Test and release → Setup →
  **App integrity** → App signing key certificate → copy the **SHA-1**. In Google
  Cloud → Google Auth Platform → Clients → **Create client** → Android, package
  `com.cozycorner.bookstacker`, that SHA-1.
- **Your own phone and real ads:** this build shows **real ads**. Never tap
  your own ads. In AdMob → Settings → **Test devices**, add your phone so it
  only gets test ads.
- **In-app products: later.** Real purchases aren't connected yet (the Shop
  says they're coming). When they are, create the products under Monetize →
  Products → In-app products with the IDs in
  `artifacts/book-stacker/src/lib/billing.ts`, and add **Financial info →
  Purchase history** to Data safety.

## 6. Every later upload

Raise `expo.android.versionCode` in `mobile/app.json` by 1 (and `version` when
it's a visible update). Play rejects a bundle whose version code was already
uploaded.
