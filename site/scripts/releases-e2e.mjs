// Headless check of the Releases page (milestone 33, D-078), against the built site in
// dist/: the versions from CHANGELOG.md, the list to jump to, folded long lists, the
// header link, both themes, and no horizontal scroll at phone width; and the Download
// buttons (milestone 51) against a stand-in for GitHub's latest-release API, per system.
//
//   npm run build && npm run test:releases
//
// Chromium as in demo-e2e.mjs (scripts/chromium.mjs). Screenshots go to $RELEASES_SHOTS
// when it is set.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { findChromium } from './chromium.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const changelog = readFileSync(fileURLToPath(new URL('../../CHANGELOG.md', import.meta.url)), 'utf8');
const versions = [...changelog.matchAll(/^## (\d+\.\d+\.\d+\S*) — /gm)].map((m) => m[1]);
const shots = process.env.RELEASES_SHOTS;
let failures = 0;
let checks = 0;

function check(ok, what) {
	checks++;
	if (!ok) failures++;
	console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webp': 'image/webp' };
const server = createServer((req, res) => {
	const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
	let file = join(dist, path);
	if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
	if (!existsSync(file)) {
		res.writeHead(404).end('not found');
		return;
	}
	res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
	res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: findChromium() });

const API = 'https://api.github.com/repos/samaniegoluis/flint/releases/latest';
const LIST = 'https://api.github.com/repos/samaniegoluis/flint/releases?per_page=100';
const UA = {
	macos: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
	windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
	linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
};
const DL = 'https://github.com/samaniegoluis/flint/releases/download/v0.16.0/';
const latest = (names) => ({
	tag_name: 'v0.16.0',
	html_url: 'https://github.com/samaniegoluis/flint/releases/tag/v0.16.0',
	draft: false,
	prerelease: false,
	assets: names.map((name) => ({ name, browser_download_url: DL + name })),
});

// Every page gets the stand-in, never the real API: 404 (nothing published) unless a
// release is given; the list of releases is `list`, or the release alone.
async function open(viewport, theme, { release = null, ua, list = null } = {}) {
	const ctx = await browser.newContext({ viewport, colorScheme: theme, ...(ua ? { userAgent: ua } : {}) });
	await ctx.route(API, (route) =>
		release
			? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(release) })
			: route.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"Not Found"}' }),
	);
	await ctx.route(LIST, (route) =>
		route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list ?? (release ? [release] : [])) }),
	);
	const page = await ctx.newPage();
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	return { ctx, page, errors };
}

try {
	check(versions.length > 0, `CHANGELOG.md has versions (${versions.join(', ')})`);

	for (const theme of ['dark', 'light']) {
		// ---- desktop ----
		const { ctx, page, errors } = await open({ width: 1280, height: 900 }, theme);
		await page.goto(base);
		const link = page.locator('header a.flint-header-link');
		check(await link.isVisible(), `${theme} desktop: the header shows "Releases" on the landing`);
		await link.click();
		await page.waitForURL(/\/releases\/$/);
		check(true, `${theme} desktop: the header link opens /releases/`);
		check((await link.getAttribute('aria-current')) === 'page', `${theme} desktop: the link is current on the page`);
		check((await page.locator('html').getAttribute('data-theme')) === theme, `${theme} desktop: the page follows the system theme`);

		const titles = await page.locator('.flint-release h2').allInnerTexts();
		check(JSON.stringify(titles) === JSON.stringify(versions), `${theme} desktop: every version, newest first, in CHANGELOG.md's order`);
		const navItems = await page.locator('.flint-releases__nav .v').allInnerTexts();
		check(JSON.stringify(navItems) === JSON.stringify(versions), `${theme} desktop: the list to jump to names every version`);
		check((await page.locator('.flint-release').first().locator('.flint-releases__latest').count()) === 1, `${theme} desktop: the newest is marked Latest`);
		check(await page.locator('.flint-releases__get a[href="/start/build-from-source/"]').isVisible(), `${theme} desktop: Build from source is offered`);
		await page.waitForLoadState('networkidle');
		check(!(await page.locator('.flint-releases__get-download').isVisible()), `${theme} desktop: with nothing published, no Download button`);
		const summary = await page.locator('.flint-release__summary').first().innerText();
		check(summary.length > 40, `${theme} desktop: the newest release shows its summary`);
		// Added comes before Fixed in every version that has both (a fixes-only release,
		// as 0.33.1, has no Added at all).
		const order = await page.locator('.flint-release').evaluateAll((els) =>
			els.map((el) => [...el.querySelectorAll('.flint-release__group')].map((g) => g.dataset.group)));
		check(order.every((g) => !g.includes('added') || !g.includes('fixed') || g.indexOf('added') < g.indexOf('fixed')), `${theme} desktop: Added comes before Fixed in every version`);
		check(!/\*\*|`/.test(await page.locator('.flint-releases__list').innerText()), `${theme} desktop: no raw Markdown on the page`);
		const navPos = await page.locator('.flint-releases__nav').evaluate((n) => getComputedStyle(n).position);
		check((await page.locator('.pagination-links a').count()) === 0, `${theme} desktop: no previous/next page links under the releases`);
		check(navPos === 'sticky', `${theme} desktop: the list to jump to stays beside the releases`);

		// Long lists fold; "Show N more" opens them.
		const details = page.locator('.flint-release details').first();
		if ((await details.count()) > 0) {
			const hidden = await details.locator('li').first().isVisible();
			check(!hidden, `${theme} desktop: a long list is folded after its first items`);
			await details.locator('summary').click();
			check(await details.locator('li').first().isVisible(), `${theme} desktop: "Show more" unfolds it`);
			check((await details.locator('summary').innerText()).includes('Show fewer'), `${theme} desktop: and offers "Show fewer"`);
		} else {
			check(true, `${theme} desktop: no list long enough to fold`);
		}

		// Jumping to the oldest version.
		const last = versions[versions.length - 1];
		await page.locator(`.flint-releases__nav a`).last().click();
		await page.waitForFunction((id) => location.hash === `#${id}`, `v${last.replace(/[^0-9A-Za-z]+/g, '-')}`);
		const top = await page.locator('.flint-release').last().evaluate((el) => el.getBoundingClientRect().top);
		check(top >= 0 && top < 300, `${theme} desktop: jumping to ${last} brings it to the top (top=${Math.round(top)})`);
		if (shots) {
			await page.goto(base + 'releases/');
			await page.screenshot({ path: join(shots, `releases-desktop-${theme}.png`) });
			await page.screenshot({ path: join(shots, `releases-desktop-${theme}-full.png`), fullPage: true });
		}
		check(errors.length === 0, `${theme} desktop: no script errors${errors.length ? ': ' + errors.join('; ') : ''}`);
		await ctx.close();

		// ---- phone ----
		{
			const { ctx, page, errors } = await open({ width: 375, height: 812 }, theme);
			await page.goto(base);
			check(await page.locator('header a.flint-header-link').isVisible(), `${theme} phone: the header shows "Releases"`);
			await page.goto(base + 'releases/');
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			check(overflow <= 0, `${theme} phone: no horizontal scroll (overflow ${overflow}px)`);
			const navPos = await page.locator('.flint-releases__nav').evaluate((n) => getComputedStyle(n).position);
			check(navPos === 'static', `${theme} phone: the versions become a row above the list`);
			await page.locator('.flint-release details summary').first().click().catch(() => {});
			const overflowOpen = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			check(overflowOpen <= 0, `${theme} phone: no horizontal scroll with a list unfolded`);
			if (shots) {
				await page.goto(base + 'releases/');
				await page.screenshot({ path: join(shots, `releases-phone-${theme}.png`) });
			}
			check(errors.length === 0, `${theme} phone: no script errors${errors.length ? ': ' + errors.join('; ') : ''}`);
			await ctx.close();
		}
	}

	// Download buttons per system, from the latest published release.
	const ALL = ['Flint-0.16.0-macos-arm64.zip', 'flint_0.16.0_amd64.deb', 'flint-0.16.0.x86_64.rpm', 'SHA256SUMS'];
	// Milestone 82: a release with the disk image offers it first, the zip beside it.
	{
		const { ctx, page } = await open({ width: 1280, height: 900 }, 'dark', { release: latest(['Flint-0.16.0-macos-arm64.dmg', ...ALL]), ua: UA.macos });
		await page.goto(base + 'releases/');
		const btn = page.locator('.flint-releases__get-buttons a');
		await btn.first().waitFor({ timeout: 5000 });
		check((await btn.count()) === 2 && (await btn.first().getAttribute('href')) === DL + 'Flint-0.16.0-macos-arm64.dmg' && /Download for macOS/.test(await btn.first().innerText()), 'macOS with a disk image: Download for macOS is the .dmg');
		check((await btn.nth(1).getAttribute('href')) === DL + 'Flint-0.16.0-macos-arm64.zip' && /Download \.zip/.test(await btn.nth(1).innerText()), 'macOS with a disk image: the zip beside it');
		await ctx.close();
	}
	for (const theme of ['dark', 'light']) {
		const { ctx, page, errors } = await open({ width: 1280, height: 900 }, theme, { release: latest(ALL), ua: UA.macos });
		await page.goto(base + 'releases/');
		const btn = page.locator('.flint-releases__get-buttons a');
		await btn.first().waitFor({ timeout: 5000 });
		check((await btn.count()) === 1, `${theme} macOS: one Download button`);
		check((await btn.first().getAttribute('href')) === DL + 'Flint-0.16.0-macos-arm64.zip', `${theme} macOS: it downloads the macOS zip`);
		check(/Download for macOS/.test(await btn.first().innerText()), `${theme} macOS: labelled for macOS`);
		const box = await page.locator('.flint-releases__get').innerText();
		check(/Flint 0\.16\.0/i.test(box) && /Apple silicon/.test(box) && /notarized/i.test(box) && !/not code-signed/i.test(box), `${theme} macOS: the version, what it needs, and that it is notarized`);
		check((await page.locator('[data-download-signing-link]').getAttribute('href')) === '/start/install/#macos', `${theme} macOS: the extra step links Install for macOS`);
		check(!(await page.locator('.flint-releases__get-source').isVisible()), `${theme} macOS: Build from source gives way`);
		check((await page.locator('[data-download-release]').getAttribute('href')).endsWith('/releases/tag/v0.16.0'), `${theme} macOS: other systems and SHA256SUMS link to the release`);
		const others = page.locator('[data-download-others]');
		check(await others.isVisible(), `${theme} macOS: the other systems' packages are named`);
		check(/Also for Linux \(\.deb, \.rpm\)/.test(await others.innerText()), `${theme} macOS: Linux, its .deb and .rpm (${await others.innerText()})`);
		const otherHrefs = await others.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
		check(JSON.stringify(otherHrefs) === JSON.stringify([DL + 'flint_0.16.0_amd64.deb', DL + 'flint-0.16.0.x86_64.rpm']), `${theme} macOS: each one a direct download`);
		const bg = await btn.first().evaluate((a) => getComputedStyle(a).backgroundColor);
		check(bg !== 'rgba(0, 0, 0, 0)', `${theme} macOS: the button has Starlight's style (${bg})`);
		if (shots) await page.locator('.flint-releases__get').screenshot({ path: join(shots, `releases-download-${theme}.png`) });
		check(errors.length === 0, `${theme} macOS: no script errors${errors.length ? ': ' + errors.join('; ') : ''}`);
		await ctx.close();
	}
	{
		const { ctx, page, errors } = await open({ width: 1280, height: 900 }, 'dark', { release: latest(ALL), ua: UA.linux });
		await page.goto(base + 'releases/');
		const btn = page.locator('.flint-releases__get-buttons a');
		await btn.first().waitFor({ timeout: 5000 });
		const hrefs = await btn.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
		check(JSON.stringify(hrefs) === JSON.stringify([DL + 'flint_0.16.0_amd64.deb', DL + 'flint-0.16.0.x86_64.rpm']), 'Linux: .deb and .rpm');
		const lbox = await page.locator('.flint-releases__get-download').innerText();
		check(/apt or dnf/.test(lbox) && !/extra step|code-signed/i.test(lbox), `Linux: the note is apt/dnf and SHA256SUMS, no extra step (${lbox.replace(/\s+/g, ' ').slice(0, 160)})`);
		check((await page.locator('[data-download-signing-link]').getAttribute('href')) === '/start/install/#linux', 'Linux: it links Install for Linux');
		check(errors.length === 0, 'Linux: no script errors');
		await ctx.close();
	}
	{
		const { ctx, page, errors } = await open({ width: 1280, height: 900 }, 'dark', { release: latest(ALL), ua: UA.windows });
		await page.goto(base + 'releases/');
		await page.waitForFunction(() => document.querySelector('.flint-releases__get')?.dataset.downloadState === 'none');
		check(await page.locator('.flint-releases__get-source a[href="/start/build-from-source/"]').isVisible(), 'Windows with no package: Build from source stays');
		check(/no package for Windows yet/.test(await page.locator('.flint-releases__get').innerText()), 'Windows with no package: says so');
		check(/Flint 0\.16\.0 is for macOS \(zip\) · Linux \(\.deb, \.rpm\)/.test(await page.locator('[data-download-others]').innerText()), 'Windows with no package: names the systems that have one');
		check(errors.length === 0, 'Windows: no script errors');
		await ctx.close();
	}
	{
		const WIN = [...ALL, 'Flint-0.16.0-windows-x86_64.zip'];
		const { ctx, page, errors } = await open({ width: 1280, height: 900 }, 'dark', { release: latest(WIN), ua: UA.windows });
		await page.goto(base + 'releases/');
		const btn = page.locator('.flint-releases__get-buttons a');
		await btn.first().waitFor({ timeout: 5000 });
		check((await btn.first().getAttribute('href')) === DL + 'Flint-0.16.0-windows-x86_64.zip' && /Download for Windows/.test(await btn.first().innerText()), 'Windows: Download for Windows, the zip');
		check(/Also for macOS \(zip\) · Linux \(\.deb, \.rpm\)/.test(await page.locator('[data-download-others]').innerText()), 'Windows: and the other systems');
		check(/SmartScreen asks once, choose Run anyway/.test(await page.locator('.flint-releases__get-download').innerText()), 'Windows: the note is SmartScreen\'s Run anyway');
		check((await page.locator('[data-download-signing-link]').getAttribute('href')) === '/start/install/#windows', 'Windows: it links Install for Windows');
		check(errors.length === 0, 'Windows with a package: no script errors');
		await ctx.close();
	}
	{
		const { ctx, page } = await open({ width: 375, height: 812 }, 'dark', { release: latest(ALL), ua: UA.macos });
		await page.goto(base + 'releases/');
		await page.locator('.flint-releases__get-buttons a').first().waitFor({ timeout: 5000 });
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		check(overflow <= 0, `phone: no horizontal scroll with the Download button (overflow ${overflow}px)`);
		if (shots) await page.screenshot({ path: join(shots, 'releases-download-phone.png') });
		await ctx.close();
	}

	// The list's marks follow what is published (D-147): the newest in the changelog not
	// yet published reads Publishing…, the published latest reads Latest, an older one
	// never published reads No packages.
	if (versions.length >= 4) {
		const rel = (v) => ({ ...latest(ALL), tag_name: `v${v}`, html_url: `https://github.com/samaniegoluis/flint/releases/tag/v${v}` });
		const { ctx, page, errors } = await open({ width: 1280, height: 900 }, 'dark', {
			release: rel(versions[1]), ua: UA.macos, list: [rel(versions[1]), rel(versions[3])],
		});
		await page.goto(base + 'releases/');
		await page.locator('[data-release-mark][data-mark="soon"]').first().waitFor({ timeout: 5000 });
		const markOf = async (v) => {
			const b = page.locator(`article[data-release-version="${v}"] [data-release-mark]`);
			return (await b.isVisible()) ? await b.innerText() : '';
		};
		const got = [await markOf(versions[0]), await markOf(versions[1]), await markOf(versions[2]), await markOf(versions[3])];
		check(JSON.stringify(got.map((x) => x.toLowerCase())) === JSON.stringify(['publishing…', 'latest', 'no packages', '']),
			`the marks follow what is published: ${JSON.stringify(got)}`);
		const nav = await page.locator(`.flint-releases__nav [data-release-version="${versions[1]}"] [data-release-mark]`).innerText();
		check(nav.toLowerCase() === 'latest', 'the list to jump to marks the published latest too');
		check(errors.length === 0, 'no page errors with the marks');
		await ctx.close();
	}

	// The sidebar's Reference → Releases entry leads to the page.
	{
		const { ctx, page } = await open({ width: 1280, height: 900 }, 'dark');
		await page.goto(base + 'reference/cli/');
		const entry = page.locator('.sidebar-content a[href="/releases/"]');
		check((await entry.count()) === 1, 'the docs sidebar links Releases');
		const old = await page.goto(base + 'reference/changelog/');
		check(old.status() === 404, 'the copied Changelog page is gone');
		await ctx.close();
	}
} finally {
	await browser.close();
	server.close();
}

console.log(`releases-e2e: ${checks - failures}/${checks}`);
process.exit(failures === 0 ? 0 : 1);
