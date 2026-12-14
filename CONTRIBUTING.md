# Contributing to Tiboverse

Thanks for contributing to **Tiboverse** (*"One Tibo. Infinite possibilities."*).

## The Golden Rule

Every Tibo variation must match the original framing (`public/tibos/prime.webp`):

1. **Same warm beige wall background**
2. **Same matte black T-shirt & shoulders**
3. **Same head tilt, camera angle & smile**
4. **Change only one specific variation**

## Recommended Way: Submit via the Web App

1. Open [tiboverse.vercel.app](https://tiboverse.vercel.app) and click **Add Tibo** (or any open silhouette slot).
2. Sign in with your GitHub account.
3. Upload a PNG, JPEG, or WebP image (automatically center-cropped to `640×640` WebP), enter a name (`2–28` chars) and short description (`4–80` chars), and slide to submit.
4. A Pull Request is opened automatically against `staging`. Once reviewed and merged, your Tibo goes live in the next batch release with your `@username` credit.

## Manual Pull Request Guidelines

If you open a PR manually, target the `staging` branch and include **only**:

1. `public/tibos/<slug>.webp` — static `640×640` WebP image (`< 500 KB`)
2. `src/data/submissions/<slug>.json`:
   ```json
   {
     "slug": "your-slug",
     "name": "Your Tibo Name",
     "description": "Short witty description.",
     "image": "/tibos/your-slug.webp",
     "contributor": "your-github-handle"
   }
   ```

Do **not** edit `src/data/tibos.json` manually—it is compiled automatically on merge by GitHub Actions so concurrent PRs never conflict.

Before pushing, verify locally:

```bash
node scripts/compile-tibos.mjs --validate-submissions
npx tsc --noEmit
npm run lint
npm run build
```
