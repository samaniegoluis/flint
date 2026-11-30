// The Releases page's Download buttons (milestone 51): which system the visitor is on, and
// which files of the latest published release are for it. The page asks GitHub for the
// latest release from the visitor's browser (a draft or a pre-release is never "latest"),
// so a release published after the site was built is offered at once. With no release,
// no package for the system or no script, the page keeps offering Build from source.

export type System = 'macos' | 'windows' | 'linux';

export interface Asset {
	name: string;
	browser_download_url: string;
	size?: number;
}

export interface Release {
	tag_name: string;
	html_url: string;
	draft?: boolean;
	prerelease?: boolean;
	assets: Asset[];
}

export interface Download {
	label: string;
	short: string;
	url: string;
	name: string;
}

/** Each system's packages, named as scripts/package.sh names them (D-111). */
/** `short` names it in the line of the other systems' packages. */
/** `first`: its label when it is the first button, as a zip is in a release with no disk image. */
const PACKAGES: Record<System, { test: RegExp; label: string; short: string; first?: string }[]> = {
	// Milestone 82: the disk image first; a release before it has only the zip.
	macos: [
		{ test: /^Flint-.+-macos-arm64\.dmg$/, label: 'Download for macOS', short: '.dmg' },
		{ test: /^Flint-.+-macos-arm64\.zip$/, label: 'Download .zip', short: 'zip', first: 'Download for macOS' },
	],
	windows: [{ test: /^Flint-.+-windows-x86_64\.zip$/, label: 'Download for Windows', short: 'zip' }],
	linux: [
		{ test: /^flint_.+_amd64\.deb$/, label: 'Download .deb', short: '.deb' },
		{ test: /^flint-.+\.x86_64\.rpm$/, label: 'Download .rpm', short: '.rpm' },
	],
};

const SYSTEMS: System[] = ['macos', 'windows', 'linux'];

export const SYSTEM_NAME: Record<System, string> = { macos: 'macOS', windows: 'Windows', linux: 'Linux' };

export const NEEDS: Record<System, string> = {
	macos: 'For Macs with Apple silicon and macOS 13.3 or later, the flint command inside.',
	windows: 'For 64-bit Windows 10 and 11, the flint command inside.',
	linux: 'For 64-bit Linux: Debian and Ubuntu (.deb), Fedora (.rpm).',
};

/** What each system's package asks at the first launch, and where Install says more. */
export const SIGNING: Record<System, { text: string; link: string; anchor: string }> = {
	macos: { text: 'Signed and notarized by Apple: open the disk image and drag Flint to Applications, as', link: 'Install shows', anchor: '#macos' },
	windows: { text: 'Not code-signed yet: SmartScreen asks once, choose', link: 'Run anyway', anchor: '#windows' },
	linux: { text: 'Installed with apt or dnf, a new version the same way (Flint tells you when one is out); not signed with a repository key, so', link: 'check it against SHA256SUMS', anchor: '#linux' },
};

/** The visitor's system from the browser, or null for one Flint has no package for (a phone). */
export function detectSystem(userAgent: string, platform = ''): System | null {
	const s = `${platform} ${userAgent}`;
	if (/iPhone|iPad|iPod|Android/i.test(s)) return null;
	if (/Mac/i.test(s)) return 'macos';
	if (/Win/i.test(s)) return 'windows';
	if (/Linux|X11|CrOS/i.test(s)) return /CrOS/i.test(s) ? null : 'linux';
	return null;
}

/** The release's downloads for one system, in the order of PACKAGES; empty when none. */
export function downloadsFor(release: Release, system: System): Download[] {
	if (release.draft || release.prerelease) return [];
	const out: Download[] = [];
	for (const p of PACKAGES[system]) {
		const a = release.assets.find((x) => p.test.test(x.name));
		// Only links into GitHub's own release downloads.
		if (a && a.browser_download_url.startsWith('https://github.com/')) {
			out.push({ label: out.length === 0 && p.first ? p.first : p.label, short: p.short, url: a.browser_download_url, name: a.name });
		}
	}
	return out;
}

/** The release's packages for every other system that has one, in a fixed order, so a
 * visitor on one system sees that Flint exists for the others too. */
export function othersFor(release: Release, system: System | null): { system: System; downloads: Download[] }[] {
	return SYSTEMS.filter((s) => s !== system)
		.map((s) => ({ system: s, downloads: downloadsFor(release, s) }))
		.filter((o) => o.downloads.length > 0);
}

/** "v0.16.0" → "0.16.0". */
export const versionOf = (tag: string) => tag.replace(/^v/, '');

/** -1, 0 or 1 for two X.Y.Z versions (anything after the patch is ignored). */
export function compareVersions(a: string, b: string): number {
	const pa = a.split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
	const pb = b.split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
	for (let i = 0; i < 3; i++) {
		if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
	}
	return 0;
}

/** What the list says beside a version (D-147): `latest` for the one GitHub offers,
 * `soon` for a newer one whose packages are not published yet (the Release workflow is
 * still running), `none` for an older one that was never published, '' otherwise.
 * `published` lists the versions with a published release, when known. */
export type Mark = 'latest' | 'soon' | 'none' | '';
export function markFor(version: string, latest: string, published: string[] | null): Mark {
	const c = compareVersions(version, latest);
	if (c === 0) return 'latest';
	if (c > 0) return 'soon';
	if (published && !published.includes(version)) return 'none';
	return '';
}
