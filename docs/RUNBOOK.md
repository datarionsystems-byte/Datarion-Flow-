# Datarion Flow runbook (phone friendly)

How we build, deploy and test from a phone terminal (Termux, Codespaces or Cloud Shell). No secrets are stored in this file.

## 1. Log in to Forge (no browser, no code)
Do this again in every new terminal session, it is forgotten when the session closes.

```
export FORGE_EMAIL=your-atlassian-email
read -p "Token: " FORGE_API_TOKEN && export FORGE_API_TOKEN
forge whoami
```
Get the API token at id.atlassian.com/manage-profile/security/api-tokens. Do not use `forge login` on a phone: it opens a browser and the code expires when the browser reloads.

## 2. Get the latest code
```
cd ~/Datarion-Flow- && git checkout phase1 && git pull
```

## 3. Deploy
```
forge deploy -e development
```
Run `forge install --upgrade` only when the manifest scopes or egress changed.

## 4. Secrets (set once, they stay in Forge)
```
forge variables set --encrypt GEMINI_API_KEY
forge variables set --encrypt INTAKE_TOKEN
forge variables set --encrypt GROQ_API_KEY
forge variables set --encrypt OPENROUTER_API_KEY
```
The app tries Gemini, then Groq, then OpenRouter (5 s each, 16 s total), then the rules fallback. Set at least one key. Free keys: console.groq.com/keys and openrouter.ai/keys. When a new provider address is added to `manifest.yml`, run `forge install --upgrade` after deploying.
INTAKE_TOKEN is a password you invent. After changing a variable, run `forge deploy` again.

## 5. Test the intake
```
forge webtrigger list -e development
export U="webtrigger-url"
read -p "Intake token: " T && export T
node scripts/send.js gmail Investor "Can we get Q4 metrics before Friday?"
```
Results:
- `200` and `"action":"created"`: works. Send it again, the second answer should be `"commented"`.
- `401`: wrong intake token (T does not match INTAKE_TOKEN).
- `424`: the function crashed or timed out. Run `forge logs -e development` and read the newest lines.
- Look at `triage_source` and `triage_errors` in the answer: `rules` means Gemini failed, and the errors say why.

## 6. Known phone problems
- `ERR_INVALID_URL` means U is empty. Set it again.
- A pasted value can be the wrong clipboard text. Type the intake token by hand.
- Switching apps can kill the Chrome page. This is why browser login fails.
