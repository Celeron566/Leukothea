/* eslint-disable camelcase */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import type { Plugin } from 'vite';
import svgr from 'vite-plugin-svgr';
import { defineConfig } from 'wxt';

const require = createRequire(import.meta.url);
const rootDir = import.meta.dirname;

const pkg = JSON.parse(readFileSync(path.resolve(rootDir, 'package.json'), 'utf8')) as {
	version: string;
};

const target = process.env.EXT_TARGET === 'chrome' ? 'chrome' : 'chromium';
const isDevCommand =
	process.env.NODE_ENV === 'development' ||
	(!process.argv.includes('build') &&
		!process.argv.includes('zip') &&
		!process.argv.includes('prepare'));

const txtRawPlugin = (): Plugin => ({
	name: 'vite-plugin-txt-raw',
	enforce: 'pre',
	load(id) {
		if (id.endsWith('.txt')) {
			const content = readFileSync(path.resolve(id), 'utf8');
			return `export default ${JSON.stringify(content)};`;
		}
		return undefined;
	},
});

export default defineConfig({
	srcDir: 'src',
	entrypointsDir: 'entrypoints',
	manifestVersion: 3,
	browser: 'chrome',
	modules: ['@wxt-dev/module-react'],
	imports: false,
	outDir: 'build',
	outDirTemplate: isDevCommand ? `dev/${target}` : target,
	manifest: {
		default_locale: 'en',
		name: '__MSG_ext_name__',
		description: '__MSG_ext_description__',
		version: pkg.version,
		icons: {
			16: 'static/logo-16.png',
			32: 'static/logo-32.png',
			48: 'static/logo-48.png',
			128: 'static/logo-128.png',
			512: 'static/logo.png',
		},
		permissions: ['storage', 'tabs', 'contextMenus', 'scripting', 'alarms'],
		host_permissions: ['<all_urls>'],
		content_security_policy: {
			extension_pages:
				"default-src 'self'; connect-src *; style-src 'self' 'unsafe-inline' *",
		},
		web_accessible_resources: [
			{
				resources: ['content-scripts/content.css'],
				matches: ['*://*/*'],
			},
		],
		action: {
			default_title: '__MSG_ext_name__',
			default_icon: {
				16: 'static/logo-16.png',
				32: 'static/logo-32.png',
				48: 'static/logo-48.png',
				128: 'static/logo-128.png',
			},
		},
	},
	hooks: {
		'entrypoints:found': (_wxt, infos) => {
			// Keep history.html as an unlisted extension page (do not override chrome://history)
			for (const info of infos) {
				if (info.name === 'history' && info.type === 'history') {
					info.type = 'unlisted-page';
				}
			}
		},
		'build:publicAssets': (_wxt, files) => {
			// Copy src/_locales/** -> _locales/** (keep src/_locales in place for packages/locales)
			const localesDir = path.resolve(rootDir, 'src/_locales');
			for (const locale of readdirSync(localesDir, { withFileTypes: true })) {
				if (!locale.isDirectory()) continue;
				const messagesPath = path.join(localesDir, locale.name, 'messages.json');
				files.push({
					absoluteSrc: messagesPath,
					relativeDest: `_locales/${locale.name}/messages.json`,
				});
			}

			// Copy static logo assets -> static/*
			const logoFiles = [
				'logo.svg',
				'logo.png',
				'logo-16.png',
				'logo-32.png',
				'logo-48.png',
				'logo-128.png',
			];
			for (const filename of logoFiles) {
				files.push({
					absoluteSrc: path.resolve(rootDir, 'src/res', filename),
					relativeDest: `static/${filename}`,
				});
			}
		},
	},
	vite: () => ({
		plugins: [
			txtRawPlugin(),
			svgr({
				include: '**/*.svg',
				exclude: '**/*.svg?raw',
				svgrOptions: {
					svgoConfig: {
						plugins: [
							{
								name: 'preset-default',
								params: {
									overrides: {
										removeViewBox: false,
									},
								},
							},
						],
					},
				},
			}),
		],
		css: {
			postcss: {
				plugins: [
					// Temporary during Phase 1-3 for legacy BEM/theme token rem CSS; removed in Phase 4.
					require('postcss-rem-to-pixel')({
						rootValue: 16,
						unitPrecision: 5,
						propList: ['*'],
						selectorBlackList: [],
						replace: true,
						mediaQuery: false,
						minUnitValue: 0,
					}),
				],
			},
		},
	}),
});
