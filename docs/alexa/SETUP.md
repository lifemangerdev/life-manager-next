# Connecting Alexa to Life Manager

Once set up you can say things like:

- "Alexa, ask Life Manager **how much I spent on food this week**"
- "Alexa, ask Life Manager **what's on my todo today**"
- "Alexa, ask Life Manager to **add a task to call the plumber tomorrow**" → Alexa reads it back → "yes" saves it, "no" doesn't
- "Alexa, ask Life Manager to **mark buy milk as done**"
- "Alexa, open Life Manager" and then ask several things in a row

Alexa never reads out passwords, card numbers or ID numbers, and can't add or change those.

This is a **private skill**: it lives in your own Amazon developer account and works only on Echo devices signed in to that same Amazon account. It doesn't need to be published.

---

## 1. Add three settings in Vercel

Vercel → the **life-manager-next** project → **Settings → Environment Variables**. Add these for **Production**:

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Claude API key, from console.anthropic.com → API Keys. Ask Claude in the app needs it too. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase dashboard → your project → **Project Settings → API → `service_role`** key. It lets the Alexa endpoint read and write your data without you being signed in, so keep it only here. |
| `ALEXA_SKILL_ID` | Add this after step 2: the skill's ID, `amzn1.ask.skill.…`. Then only your skill is answered. |

Optional: `ALEXA_MODEL`. By default Alexa uses Claude Opus 5.5 at low effort. If its answers often say "That took too long", set this to `claude-haiku-5-5`, which is faster.

Then redeploy: **Deployments → … on the latest → Redeploy**.

## 2. Create the skill

1. Go to **developer.amazon.com/alexa/console/ask** and sign in with the **same Amazon account as your Echo**.
2. **Create Skill**:
   - **Name:** Life Manager
   - **Primary locale:** English (IN), or the one your Echo uses
   - **Type of experience:** Other → **Custom** model
   - **Hosting:** **Provision your own**
   - **Template:** Start from scratch
3. In the skill: **Build → Interaction Model → JSON Editor**. Replace everything with the contents of [`interaction-model.json`](./interaction-model.json), then **Save** and **Build skill**.
4. **Build → Endpoint**:
   - **Service endpoint type:** HTTPS
   - **Default Region:** `https://life-manager-next.vercel.app/api/alexa`
   - **SSL certificate:** *My development endpoint is a sub-domain of a domain that has a wildcard certificate from a certificate authority*
   - **Save**
5. Copy the **Skill ID** shown at the top of the Endpoint page into Vercel as `ALEXA_SKILL_ID` (step 1), and redeploy.
6. **Test** tab → set **Skill testing is enabled in** to **Development**.

## 3. Link your Echo

1. Say: **"Alexa, open Life Manager."**
2. Alexa reads out a **6-digit code**.
3. In Life Manager: **Settings → All → 🗣️ Alexa**, type the code and press **Link**.
4. Say "Alexa, open Life Manager" again. It should now greet you and answer from your data.

To stop an Echo using your data, press **Unlink** in the same place.

---

### If something goes wrong

- **Alexa says "Life Manager isn't set up for Alexa yet"**: `SUPABASE_SERVICE_ROLE_KEY` is missing, or Vercel wasn't redeployed after adding it.
- **"needs its Claude API key"**: add `ANTHROPIC_API_KEY` and redeploy.
- **"That took too long"**: Alexa allows about 8 seconds per answer. Ask about something smaller, or set `ALEXA_MODEL=claude-haiku-5-5`.
- **"There was a problem with the requested skill's response"**: open the skill's **Test** tab and try the same words. The **Device Log** shows the request and the reply.

Each question costs a little Claude usage on your Anthropic account. Simple questions are a fraction of a rupee.
