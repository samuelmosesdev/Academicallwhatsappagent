# Academical WhatsApp Agent

An AI assistant for your WhatsApp number (powered by Google Gemini) with a private dashboard.

- Answers student and aspirant questions in seconds, in a human WhatsApp style
- Detects buyers (e-pin, payment, price to buy) and sends them to your sales line, and notifies you there
- Dashboard: read all chats live, reply yourself, get AI-suggested replies you can copy, edit what the AI knows, see buyers
- Login with one email + password kept in Vercel environment variables

## Important: how WhatsApp is linked

Vercel cannot hold a "scan QR code" WhatsApp Web session open. The reliable, official way is the
**WhatsApp Cloud API from Meta** (free to set up). You link your number once in Meta, paste two values
into the dashboard (Connect WhatsApp page), and you are done.
Rule of WhatsApp: you can only send free-text replies within 24 hours of the customer's last message.
That fits this use perfectly (customers write first).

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
