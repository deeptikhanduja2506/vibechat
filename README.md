# VibeChat

Simple chat app (VibeChat) from workspace.

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Start server:

```bash
node server.js
```

3. Open http://localhost:3000 (or the port in `server.js`).

## GitHub

To create a repository named `vibechat` under the GitHub account `deeptikhanduja2506` and push this project:

- Using GitHub CLI (`gh`) (recommended if installed):

```bash
gh repo create deeptikhanduja2506/vibechat --public --source=. --remote=origin --push
```

- Or create the repo on GitHub web (https://github.com/new) named `vibechat`, then run locally:

```bash
git remote add origin https://github.com/deeptikhanduja2506/vibechat.git
git branch -M main
git push -u origin main
```

If you prefer the repo to be private, add `--private` to the `gh repo create` command or choose Private on the GitHub web form.

## Notes

- Add secrets (e.g., DB credentials) to a `.env` file — it's already excluded in `.gitignore`.
- The `uploads/` directory is excluded from git by default.
