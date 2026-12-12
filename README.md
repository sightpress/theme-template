# SightPress theme template

A starting point for your own SightPress theme. SightPress is a powerful CMS for everyone, designed with blind and
low-vision creators and audiences in mind, built on modern, object-oriented PHP.

The template already passes every check SightPress runs on a theme. It starts as a copy of the default theme's
required templates and stylesheet, with colours that have enough contrast in light and dark mode, with "more contrast"
and in forced colours. You change it from there.

The step-by-step tutorial is in the SightPress documentation: **Create a theme**
(<https://docs.sightpress.org/latest/tutorials/create-a-theme/>).

## Start

Either use this repository as a template on GitHub (**Use this template**), or:

```sh
composer create-project sightpress/theme-template my-theme
cd my-theme
composer check
```

If you used **Use this template**, run `mv tools/theme.gitattributes .gitattributes` and delete
`release-please-config.json`, `.release-please-manifest.json`, `.github/workflows/release-please.yml` and
`.github/rulesets/`, unless you want them. `composer create-project` does this for you.

`composer check` runs the code style, static analysis, the tests (with a 100% coverage gate) and `theme:validate`, the
checks SightPress runs before it applies a theme.

## Make it yours

1. **Package name:** in `composer.json`, set `name` (for example `acme/theme-harbour`), `description`, `homepage` and
   `support`.
2. **Namespace and class:** rename `src/MyTheme.php` and its namespace (`Acme\MyTheme`), and update `autoload`,
   `autoload-dev` and `extra.sightpress.theme` in `composer.json`, and the namespace in `tests/`. Then run
   `composer dump-autoload`.
3. **Id, name and description:** in the class, set `ID` (lower-case words joined by `-`, starting with your vendor
   name, for example `acme-harbour`), the name and description shown in the theme picker, the author, and
   `previewDescription`. That last one describes what the top of your preview page looks like, for people who can't
   see its screenshot. In `theme.json`, set `name` to the same id and `label` to the same name.
4. **Colours and type:** change the tokens in `theme.json`. `composer check` refuses colours without enough contrast and
   names the pair and the ratio.
5. **Templates and styles:** change `templates/` and `assets/`. A template you leave out comes from the default
   theme. A template you add can override one of SightPress's own.
6. Run `composer check` again.

## See it

```sh
composer preview
```

This writes `build/theme-preview/<id>/`. Open `index.html` in any browser; it works offline. It is the same page for
every theme: a top bar, a band with your theme's name and a Download button, one block of every kind, and the footer.
`composer preview -- --screenshot` also takes the screenshots, if Node.js and Playwright's Chromium are installed
(`npx playwright install chromium`). Never commit them: `build/` is ignored, and a theme that ships a screenshot is
refused.

Every pull request gets the same preview as a download, and a comment with the accessibility result. The two
`theme-preview` workflows in `.github/workflows/` do it.

## Install it in a project

In a SightPress project, add your theme as a Composer path repository while you work on it:

```sh
composer config repositories.my-theme '{"type": "path", "url": "../my-theme", "options": {"symlink": true}}'
composer require acme/theme-harbour:@dev
bin/sightpress cache:clear
bin/sightpress theme:validate acme-harbour
bin/sightpress site:theme:apply <site> acme-harbour
```

## Notes for theme authors

- A theme is presentation only: tokens, templates, assets and translations. It can't add routes, services or
  commands; anything with behaviour belongs in a module.
- Keep every page usable by keyboard, with a visible focus, the skip link and the landmarks of the shell, and test at
  320 pixels and 400% zoom. Never show something by colour alone.
- The shell must include `{% include '@seo/head.html.twig' %}` in `<head>`, and the `search-form` partial must stay a
  `<search>` landmark.
- Bundle your fonts and icons. A theme loads nothing from other sites.
- Write every picture with core's `image_attributes()` Twig function, for example
  `<img {{ image_attributes(branding_logo, {loading: 'eager'}) }}>`. It gives the picture its width and height, so
  nothing moves while it loads, its smaller copies with `srcset` and `sizes` when it has them, and says when it loads:
  `lazy` (the default) for pictures further down, `eager` for a logo or another picture near the top, `priority` only
  for the page's main picture. Content blocks already do this for their own pictures. It needs SightPress core 0.7 or
  later.

## Fast pages without a build step

A theme is plain CSS, JavaScript and Twig: what is in `assets/` is what visitors get, and nothing needs to be built
when a theme is installed. SightPress does the rest:

- Link every file with `asset()`, for example `{{ asset('css/site.css') }}`. The address gets a version (`?v=…`)
  that changes with every update of SightPress, your theme or the site's colours, so browsers keep the file for a year
  and still get a new one at once after an update. Never write a fixed `/assets/…` address, and don't put hashes in
  file names.
- Every `<script src>` needs `defer` or `type="module"`, so it never holds up the first paint. `theme:validate`
  refuses a template with a script that would (from SightPress 0.7).
- Fonts: bundle `woff2` files in `assets/fonts/`, use `font-display: swap`, and preload only the one or two files the
  first screen uses, in the shell's `head` block:

  ```twig
  {% block head %}<link rel="preload" href="{{ asset('fonts/body.woff2') }}" as="font" type="font/woff2" crossorigin>{% endblock %}
  ```

  Preload nothing else: getting the page's main picture early is SightPress's job.
- Compression (gzip or Brotli) is the web server's job; the skeleton's nginx does it.

### Check it with Lighthouse

Every pull request runs Lighthouse on the preview page (`.github/workflows/lighthouse.yml`): three times on a phone
and three on a desktop setting, and the middle run must score at least 95 for performance, 100 for accessibility and
SEO and 95 for best practices, show the main content within 2.5 s, move the layout less than 0.1 and block the page
for under 200 ms. To run it yourself, with Node.js installed:

```sh
vendor/bin/sightpress-theme theme:preview . --out=build/theme-preview
npm install --no-save playwright@1 lighthouse@13 && npx playwright install chromium
node tools/lighthouse.mjs build/theme-preview
```

The reports are in `build/lighthouse/` (open the `.html` ones in a browser).

### Optional: Vite

If you want a build step for yourself (to bundle several scripts, or minify), Vite works, and stays a tool of yours:
commit what it builds into `assets/`, so people who install your theme never run it, and SightPress never needs
Node.js. Keep the sources in a folder of their own, for example `assets-src/`:

```sh
npm install --save-dev vite
```

`vite.config.js`:

```js
import { defineConfig } from 'vite';

// Builds assets-src/ into assets/, with the same file names: SightPress adds the version to every address (?v=),
// so no hashes in names and no manifest.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'assets',
    emptyOutDir: false,
    assetsDir: '',
    rollupOptions: {
      input: {
        site: 'assets-src/js/site.js',
        styles: 'assets-src/css/site.css',
      },
      output: {
        entryFileNames: 'js/[name].js',
        chunkFileNames: 'js/[name].js',
        assetFileNames: (asset) => (asset.names?.[0]?.endsWith('.css') ? 'css/site.css' : '[ext]/[name][extname]'),
      },
    },
  },
});
```

Run `npx vite build` (or `npx vite build --watch` while you work) and commit `assets/`. If your scripts import each
other, Vite splits them into modules: load the entry with `type="module"` instead of `defer`. Add
`/assets-src export-ignore`, `/package.json export-ignore`, `/package-lock.json export-ignore` and
`/vite.config.js export-ignore` to `.gitattributes`, so your theme's package ships only the built files. Vite's own
dev server isn't needed: preview with `composer preview`, or in a SightPress project.

## Licence

GNU General Public License v3.0 or later. See [LICENSE](LICENSE). You may license your own theme as you wish if it
contains no code from this template; most of it does, so GPL-3.0-or-later is the simplest choice.
