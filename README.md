# Academical WhatsApp Agent

An AI assistant for your WhatsApp number (powered by Google Gemini) with a private dashboard.

- Answers student and aspirant questions in seconds, in a human WhatsApp style
- Detects buyers (e-pin, payment, price to buy) and sends them to your sales line, and notifies you there
- Dashboard: read all chats live, reply yourself, get AI-suggested replies you can copy, edit what the AI knows, see buyers
- Login with one email + password kept in Vercel environment variables

## Two ways to link WhatsApp
1. **Scan a QR code / enter a pairing code (no Meta verification needed).** Uses a small always-on helper in the
   `bridge` folder (see "QR linking" below). This is the easy route if Meta will not verify your business.
2. **Official Meta Cloud API.** Needs a verified Meta business. Paste the details on the Connect page instead.

## Step 1: Run it on your computer (optional look-around)
```
npm install
cp .env.example .env.local     # then fill the values; add DEMO_MODE=1 to see sample chats
npm run dev                    # open http://localhost:3000
```

## Step 2: Put it on Vercel
1. Create a GitHub repo and push this folder (or run `npx vercel` inside it).
2. On vercel.com: Add New, Project, import the repo, press Deploy.

## Step 3: Add the database (so chats and training are saved)
Vercel project, Storage (or Marketplace), add **Upstash Redis**, connect it to this project.
Vercel adds the connection variables for you. Then redeploy.

## Step 4: Environment variables (Vercel, Settings, Environment Variables)
| Name | What to put |
|---|---|
| ADMIN_EMAIL | the email you will log in with |
| ADMIN_PASSWORD | your password (long and strong) |
| SESSION_SECRET | any long random text |
| GEMINI_API_KEY | from https://aistudio.google.com/apikey |
| WEBHOOK_VERIFY_TOKEN | any word you invent, e.g. `academical-verify-123` |
| WHATSAPP_APP_SECRET | (recommended) App Secret from Meta, Settings, Basic |

Redeploy after adding them.

## Step 5: Link WhatsApp (Meta)
1. developers.facebook.com, Create App, type Business, add the **WhatsApp** product.
2. WhatsApp, API Setup: add and verify your business phone number.
   Copy the **Phone number ID**. Create a **permanent access token** (Business Settings, System Users, add asset, generate token with whatsapp_business_messaging + whatsapp_business_management).
3. Open your dashboard (`https://your-app.vercel.app`), sign in, go to **Connect WhatsApp**, paste Phone number ID and token, press **Save and link**.
4. In Meta, WhatsApp, Configuration, Webhook: paste the Callback URL and verify token shown on the Connect page, press Verify and save, then subscribe to **messages**.
5. Send a message to your number from another phone. It should appear in the inbox and be answered.

## Step 6: Set up buyers
Dashboard, Settings, enter your other WhatsApp line (country code, no plus, e.g. 2348012345678).
When someone wants to buy, the customer gets a tap-to-chat link to that line, a record appears in **Buyers**,
and you receive an alert on that line (WhatsApp only delivers that alert if that number messaged your business
number in the last 24h, otherwise just check the Buyers tab).

## Day to day
- **Training**: edit what the AI knows, add corrections, and test questions in "Try it".
- **Inbox**: switch AI off for one chat to take over; use suggested replies.
- Notes: voice notes and images get a polite "please type your question" reply.
- Costs: Gemini has a free tier; WhatsApp customer-initiated chats are free for service replies.

---

# QR linking (no Meta verification)

Vercel cannot keep a WhatsApp link open (it shuts programs down between requests), so the link lives in a tiny
helper called the **bridge** (`bridge` folder). It must run 24/7 on a normal host. Your Vercel dashboard stays exactly as it is
and shows the QR code.

```
Customer  <->  WhatsApp  <->  bridge (Railway/VPS)  <->  your Vercel app (AI + dashboard)
```

## A. Put the bridge online (Railway, about 10 minutes, roughly $5/month)
1. Push this project to GitHub (you already did).
2. railway.app, New Project, Deploy from GitHub repo, choose your repo.
3. Open the new service, Settings, set **Root Directory** to `bridge`.
4. Variables tab, add:
   - `BRIDGE_SECRET` = a long random text you invent (keep a copy)
   - `APP_URL` = your Vercel address, e.g. `https://academicallwhatsappagent.vercel.app` (no slash at the end)
   - `DATA_DIR` = `/data`
5. Add a **Volume** to the service and mount it at `/data`. (This keeps your WhatsApp login, so you do not have to scan again after every restart.)
6. Settings, Networking, **Generate Domain**. Copy that address.
7. Check it: opening the address in a browser should show `{"ok":true,...}`.

Any VPS works too: `cd bridge && docker build -t bridge . && docker run -d --restart always -p 3001:3001 -v bridge-data:/data -e DATA_DIR=/data -e BRIDGE_SECRET=... -e APP_URL=... bridge`

## B. Tell Vercel about it
Vercel, Settings, Environment Variables, add `BRIDGE_SECRET` with the **same** secret, then Redeploy.
(Optional: also add `BRIDGE_URL` with the bridge address. Otherwise you type it on the Connect page.)

## C. Link your number
1. Dashboard, **WhatsApp**, tab "Scan QR code or use a code".
2. Enter the bridge address and secret, press Save.
3. A QR code appears. On the phone: WhatsApp (or WhatsApp Business), Settings, **Linked devices**, **Link a device**, scan it.
   No camera access? Use "Prefer a code instead", type your number, and enter the 8-character code under
   Linked devices, Link a device, **Link with phone number instead**.
4. The page turns green and shows your number. Test by messaging it from another phone.

## Good to know (please read)
- This uses WhatsApp's linked-devices feature through an **unofficial** library. It is not an approved Meta product, so
  WhatsApp *can* restrict numbers that behave like spam. Use a number you can afford to risk, only reply to people who
  message you first (this agent does), never send bulk or promotional messages, and keep replies natural.
- Open WhatsApp on the phone at least every couple of weeks, or linked devices get logged out.
- If it is ever logged out, the dashboard shows a new QR code and you scan again.
- Your sales-line alert and tap-to-chat link work the same, and the 24-hour rule does not apply here.
- Voice notes and images still get a polite "please type your question" reply.
