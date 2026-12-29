# ULTRON AI setup on iPhone

1. In the Gemini site aistudio.google.com, create an API key. Keep it private.
2. In Safari, sign in to github.com and create a new repository (private is fine).
3. Add file > Upload files: add index.html and netlify.toml. Commit.
4. Add file > Create new file. Name it exactly: netlify/functions/gemini.mjs
   Paste the contents of gemini.mjs and commit.
5. At app.netlify.com: add a new project > import from GitHub > pick the repository > deploy.
6. In the Netlify project's environment variables add:
   - GEMINI_API_KEY = your key
   - APP_ACCESS_CODE = a long password you invent
   - GEMINI_MODEL (optional, default gemini-flash-latest)
7. Redeploy (Deploys > Trigger deploy).
8. Open your site, go to Settings, enter the access code, then Core > Test AI backend.
9. Optional: Safari Share > Add to Home Screen. If voice input fails there, use Safari.

Never put the API key in index.html or in GitHub.
"Configured" means the variables exist; send a chat message to confirm the key works.
