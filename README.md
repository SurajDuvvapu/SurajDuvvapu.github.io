# Engineering Portfolio, Suraj Duvvapu

A static, no-build-step portfolio site (plain HTML/CSS/JS). Pages are warm
paper with graphite stages wherever a 3D model runs. The
homepage leads with professional experience (Tesla, Collins Aerospace), then
Formula SAE, research, projects grouped by discipline, and About. Figure
graphics are built from each project's real results; assets/cutouts holds the
background-free renders.

There is no resume on the site yet. To add one, save it as `assets/resume.pdf`
and link it from the hero actions, the nav and the footer contact list.

## Structure

```
index.html                 Home page: hero, experience timeline and showcase on one 3D stage, then work, research, projects, about
styles.css                 Shared design system (colors, type, layout, spec blocks, stories)
script.js                  Nav, mobile menu, and in-view triggers for the figures
experience/*.html          Tesla, Collins, Formula SAE, Baur, Midwest NICE (hand-edited)
projects/*.html            Six course and independent projects (hand-edited)
assets/js/                 3D scenes (Three.js), scroll stories and the homepage showcase
archive/generate.py        Obsolete page generator, kept for history; do not run it
stamp.py                   Puts one ?v= version on every CSS/JS reference; run after edits
```

## Editing content

Every page is plain HTML: edit the files in `experience/` and `projects/`
directly. Keep the existing structure (`<h2>` sections inside
`<article class="prose">`, figures as `<figure class="report-figure">`) so
the styles still apply. After changing CSS or JS, run `python stamp.py` so
browsers load the new files.

Figures go next to the text they illustrate:

```html
<figure class="report-figure">
  <div class="figure-media"><div><img src="../assets/your-image.png" alt="Description" loading="lazy" /></div></div>
  <figcaption>What the figure shows.</figcaption>
</figure>
```

Each part, project and research record starts with a spec block, a small
drawing-style title block. Values are data and are set in mono:

```html
<dl class="spec" style="--cols:3">
  <div><dt>Season</dt><dd>2025&ndash;26</dd></div>
  <div class="w2"><dt>Mounting</dt><dd>Aluminum brackets and steel cables</dd></div>
</dl>
```

(use `assets/...` with no `../` on `index.html` itself, since it's one level up from `experience/`/`projects/`).

The contact links (email, LinkedIn, GitHub) are repeated in the footer of
every page; change them in each file.

## Previewing locally

Double-click `preview.bat` (Windows). It starts a small local server and opens
the site in Chrome. Close its window to stop.

Do not open `index.html` directly: browsers block JavaScript modules on
`file://` pages, so the animations stay as still images. On other systems run
`python3 -m http.server 8000` in this folder and visit `http://localhost:8000`.

## Deploying to GitHub Pages

1. Create a new GitHub repository (e.g. `portfolio` or `<yourusername>.github.io`
   for a root-domain site).
2. From this folder:
   ```
   git init
   git add .
   git commit -m "Initial portfolio site"
   git branch -M main
   git remote add origin https://github.com/<yourusername>/<repo-name>.git
   git push -u origin main
   ```
3. On GitHub: repo **Settings → Pages → Build and deployment → Source:
   Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
4. Your site goes live at `https://<yourusername>.github.io/<repo-name>/`
   (or `https://<yourusername>.github.io/` if you named the repo
   `<yourusername>.github.io`).
5. **Custom domain (optional):** buy a domain, add a `CNAME` file to this
   folder containing just the domain name, and point your domain's DNS at
   GitHub Pages per GitHub's custom-domain docs, then set it in the same
   Pages settings page.

## Notes

- Colours and type are CSS variables at the top of `styles.css`: paper
  `#F2F0E9`, graphite `#20252A`, Illini orange `#E84A27` (with `--accent-ink`
  `#B8361A` for small orange text), steel `#879198`, deep green `#34443E` for
  the footer. Barlow Condensed for headings and figures, Source Sans 3 for text,
  IBM Plex Mono for labels. The graphite scope (`.story, .deck.show,
  .card-media.render`) redefines the same variables for the 3D stages.
- 3D materials and the scene accent live in `COLORS` in
  `assets/js/scenes/common.js`. The scene accent is a deeper orange, because
  tone mapping lightens it to roughly the page's orange.
- Motion respects `prefers-reduced-motion`; reveal animations are disabled
  for visitors who've asked for that.
- The page accent is `--accent` in `styles.css`; the 3D accent is
  `COLORS.accent` in `common.js`. Change both together.
