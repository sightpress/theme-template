# Translations

The theme's templates use SightPress's own texts through `t()`, which SightPress translates into every language it
offers. Prefer them: a theme with no texts of its own needs no translations.

SightPress doesn't read a theme's own translations yet. When it does, they will use the same layout as SightPress's
and its modules': XLIFF 2 files named after the theme's own text domain, one **language file** with every text
(`<domain>.en.xlf` in English, the source; `<domain>.fr.xlf` in French, as France writes it) and one **region file**
per region with only the texts that differ there, which may be empty (`<domain>.en-GB.xlf`, `<domain>.fr-CA.xlf`).
`vendor/bin/sightpress-translations translations:check` checks such a folder. See the
[translations reference](https://docs.sightpress.org/latest/reference/translations/).

Every language you add is reviewed by a fluent speaker before release.
