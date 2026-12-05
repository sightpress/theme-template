<?php

declare(strict_types=1);

namespace Acme\MyTheme\Tests\Integration;

use Acme\MyTheme\MyTheme;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\TestCase;
use SightPress\Core\Cli\ThemePreview\PreviewSite;
use SightPress\Core\Theme\Preview\PreviewFolder;
use SightPress\Core\Theme\Preview\PreviewTheme;
use SightPress\Core\Theme\ThemeChecker;

/**
 * SightPress itself, booted with the theme applied: the theme passes every check core runs before it applies a theme,
 * and core renders the preview page with it (a site on SQLite, the sample page with one block of each kind).
 */
#[CoversNothing]
final class PreviewTest extends TestCase
{
    public function testCoreAcceptsTheThemeAndRendersItsPreviewPage(): void
    {
        $check = new ThemeChecker()->check(new MyTheme());
        self::assertSame([], $check->problems);

        $workspace = sys_get_temp_dir() . '/my-theme-test-' . bin2hex(random_bytes(4));
        mkdir($workspace);
        try {
            $files = new PreviewSite($workspace)->render(PreviewTheme::fromDirectory(new MyTheme()->paths()->root), 'en-GB');
        } finally {
            PreviewFolder::remove($workspace);
        }

        $name = htmlspecialchars(new MyTheme()->manifest()->name, ENT_QUOTES | ENT_HTML5);
        self::assertMatchesRegularExpression('#<h1( class="block-hero__heading")?>' . preg_quote($name, '#') . '</h1>#', $files['/'], 'the title, in a hero block from core 0.6 on');
        self::assertMatchesRegularExpression('#aria-label="Download ' . preg_quote($name, '#') . '"|>Download ' . preg_quote($name, '#') . '</a>#', $files['/'], 'the download link, a hero button from core 0.6 on');
        self::assertArrayHasKey('/assets/css/site.css', $files);
    }
}
