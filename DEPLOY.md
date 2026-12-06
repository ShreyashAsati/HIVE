# Deploying MindVault for free

You need free accounts on GitHub and Vercel. Your Supabase project from local development is reused.

## 0. Check the build locally first
Vercel runs a strict type check. Find problems on your machine:
```
npm run build
```
If it ends with errors, fix them before deploying (or send them to me). A successful build prints a route table.

## 1. Put the code on GitHub
1. Create a new empty repository on github.com (private is fine). Do not add a README.
2. In the `mindvault` folder:
```
git init
git add .
git status
```
Check that `.env.local` is NOT in the list. It is already in `.gitignore`, so it should not be.
```
git commit -m "MindVault"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

## 2. Import to Vercel
1. On vercel.com choose Add New > Project and import the repository. Framework is detected as Next.js.
2. Before clicking Deploy, open Environment Variables and add:

| Name | Value |
|---|---|
| SUPABASE_URL | same as .env.local |
| SUPABASE_SERVICE_ROLE_KEY | same as .env.local |
| GEMINI_API_KEY | same as .env.local |
| LLM_PROVIDER | gemini |
| APP_PASSWORD | a password you will share with reviewers |
| AUTH_SECRET | any long random string (in a terminal: `openssl rand -hex 32`) |

3. Click Deploy. In about a minute you get a public link.

## 3. After deploying
- Open the link. You should see the password screen, then your vault with all your notes (it uses the same Supabase database).
- Test: save a note, ask a question, open Graph and Brief.
- If something fails, Vercel's project page has a Logs tab that shows the server errors.

## Before a competition demo
- Open the app a few minutes early. Free Supabase projects pause after about a week without use and take a minute to wake.
- Keep the Gemini free-tier limits in mind: do not run the seed script right before presenting.
- To demo on Claude, add credit on an Anthropic account, set LLM_PROVIDER=claude and ANTHROPIC_API_KEY in Vercel, and redeploy. Test every question you plan to ask first.
