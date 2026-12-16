# In-app purchases (Google Play Billing)

The game sells coin packs, note packs and Remove ads through Google Play.
Code: `mobile/billing.ts` (talks to Google Play) and
`artifacts/book-stacker/src/lib/billing.ts` (what each product gives).

## 1. Set up payments in Play Console (once)

1. **Monetize with Play → Payments profile**: create a payments (merchant)
   profile. Without it you can't create paid products.
2. Upload a build that includes billing (any testing track). Play only lets
   you create products after it has seen a build with the billing library.

## 2. Create the products

**Monetize with Play → Products → In-app products → Create product.**
The **Product ID must match exactly** (it can't be changed later):

| Product ID   | Name (shown in Play's sheet) | Price (USD) | Gives          |
|--------------|------------------------------|-------------|----------------|
| `coins_400`  | 400 Coins                    | 0.99        | 400 coins      |
| `coins_900`  | 900 Coins                    | 1.99        | 900 coins      |
| `coins_2500` | 2,500 Coins                  | 4.99        | 2,500 coins    |
| `coins_5500` | 5,500 Coins                  | 9.99        | 5,500 coins    |
| `notes_1`    | 1 Note                       | 0.99        | 1 note         |
| `notes_2`    | 2 Notes                      | 1.99        | 2 notes        |
| `notes_6`    | 6 Notes                      | 4.99        | 6 notes        |
| `notes_13`   | 13 Notes                     | 9.99        | 13 notes       |
| `remove_ads` | Remove ads                   | 4.99        | Remove ads, kept forever |

For each one: set the price (Play converts it to every country), then
**Activate** it. The game shows Play's local price (e.g. ₹89.00) on its
buttons automatically.

## 3. Test without paying

**Settings (Play Console home) → License testing**: add the Gmail accounts
that should test purchases (yours, your brother's). Those accounts get a
"Test card, always approves" option in Play's sheet. No real money is taken.
Install from your testing track (not a sideloaded APK) to test.

Things to try:
- Buy a coin pack → coins added, "Thank you!" message.
- Buy the same pack again → works (packs can be bought again and again).
- Buy Remove ads → ads stop. Uninstall, reinstall, sign in → still removed.
- "Test card, always declines" → "didn't go through", nothing added.
- "Slow test card" → "still being processed"; coins arrive a few minutes
  later (also if the game was closed in between).

## How it works

- Play reports a purchase → the game gives the reward **once per purchase
  token** (tokens it already gave are remembered and backed up with the
  account) → only then is the purchase finished with Play (packs are
  consumed so they can be bought again; Remove ads is acknowledged).
- If the app closes before that, Play lists the purchase again at the next
  start and the game gives it then. A purchase never finished is refunded by
  Google after 3 days, so nobody pays for nothing.
- Remove ads is checked with Play at every start, so it comes back on a new
  phone or after reinstalling.

## Not done yet: server check

Purchases are verified by Google Play on the phone only. A determined cheater
with a modified app could fake purchases. For a small game this is common
and acceptable at launch; later, the API server can verify each purchase
token with the Google Play Developer API (needs a Google Cloud service
account linked to Play Console) before the reward is given.
