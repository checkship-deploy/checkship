// Writes every logo file from the brand mark, assets/brand/logo-mark.svg.
// Run with `npm run build:icons` from the repository root after changing it.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const ICON_SIZE = 512;
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

// The picture files can't follow the theme, so their greys are readable on white and on black.
const ICON_COLORS = {
	'bay-top': '#9a9a9a',
	'bay-left': '#7a7a7a',
	'bay-right': '#5a5a5a',
	'box-top': '#8ab6ff',
	'box-left': '#3b7df5',
	'box-right': '#1f56d8'
};

// "checkship" in Geist SemiBold at 18 units, tracking -0.02em, on its baseline.
const WORDMARK =
	'M5.44 0.22Q4 0.22 2.93 -0.4Q1.87 -1.03 1.29 -2.16Q0.7 -3.29 0.7 -4.81Q0.7 -6.32 1.29 -7.45Q1.87 -8.59 2.93 -9.21Q4 -9.83 5.44 -9.83Q7.27 -9.83 8.49 -8.87Q9.7 -7.92 9.92 -6.21L7.54 -6.08Q7.4 -7 6.83 -7.48Q6.26 -7.96 5.44 -7.96Q4.32 -7.96 3.71 -7.13Q3.1 -6.3 3.1 -4.81Q3.1 -3.31 3.71 -2.48Q4.32 -1.66 5.44 -1.66Q6.28 -1.66 6.85 -2.14Q7.42 -2.63 7.54 -3.65L9.92 -3.55Q9.72 -1.82 8.5 -0.8Q7.29 0.22 5.44 0.22ZM11.16 0L11.16 -12.78L13.46 -12.78L13.46 -8.33Q13.86 -9.09 14.58 -9.46Q15.3 -9.83 16.2 -9.83Q17.8 -9.83 18.63 -8.81Q19.46 -7.79 19.46 -6.17L19.46 0L17.15 0L17.15 -5.62Q17.15 -7.96 15.52 -7.96Q14.56 -7.96 14.01 -7.34Q13.46 -6.73 13.46 -5.56L13.46 0ZM25.54 0.22Q24.1 0.22 23.04 -0.4Q21.98 -1.03 21.4 -2.16Q20.83 -3.29 20.83 -4.81Q20.83 -6.32 21.4 -7.45Q21.98 -8.59 23.03 -9.21Q24.08 -9.83 25.49 -9.83Q26.86 -9.83 27.88 -9.22Q28.91 -8.6 29.48 -7.45Q30.04 -6.3 30.04 -4.68L30.04 -4.16L23.22 -4.16Q23.27 -2.9 23.9 -2.26Q24.53 -1.62 25.56 -1.62Q27.13 -1.62 27.56 -2.95L29.92 -2.81Q29.52 -1.4 28.36 -0.59Q27.2 0.22 25.54 0.22ZM23.22 -5.71L27.67 -5.71Q27.58 -6.88 26.99 -7.44Q26.41 -8.01 25.49 -8.01Q24.55 -8.01 23.96 -7.42Q23.36 -6.82 23.22 -5.71ZM35.66 0.22Q34.22 0.22 33.16 -0.4Q32.09 -1.03 31.51 -2.16Q30.92 -3.29 30.92 -4.81Q30.92 -6.32 31.51 -7.45Q32.09 -8.59 33.16 -9.21Q34.22 -9.83 35.66 -9.83Q37.49 -9.83 38.71 -8.87Q39.92 -7.92 40.14 -6.21L37.76 -6.08Q37.62 -7 37.05 -7.48Q36.49 -7.96 35.66 -7.96Q34.54 -7.96 33.93 -7.13Q33.32 -6.3 33.32 -4.81Q33.32 -3.31 33.93 -2.48Q34.54 -1.66 35.66 -1.66Q36.5 -1.66 37.07 -2.14Q37.64 -2.63 37.76 -3.65L40.14 -3.55Q39.94 -1.82 38.73 -0.8Q37.51 0.22 35.66 0.22ZM41.38 0L41.38 -12.78L43.69 -12.78L43.69 -5.27L47.63 -9.61L50.47 -9.61L46.71 -5.62L50.6 0L48.01 0L45.2 -4.25L43.69 -2.65L43.69 0ZM55.08 0.22Q52.88 0.22 51.8 -0.7Q50.72 -1.62 50.62 -3.02L52.97 -3.13Q53.1 -2.38 53.58 -1.96Q54.05 -1.55 55.1 -1.55Q55.91 -1.55 56.33 -1.81Q56.75 -2.07 56.75 -2.63Q56.75 -2.95 56.6 -3.17Q56.45 -3.38 56.01 -3.55Q55.57 -3.71 54.72 -3.87Q53.26 -4.12 52.43 -4.49Q51.61 -4.86 51.27 -5.42Q50.94 -5.98 50.94 -6.8Q50.94 -8.14 51.98 -8.98Q53.01 -9.83 55.01 -9.83Q56.39 -9.83 57.29 -9.39Q58.18 -8.95 58.64 -8.22Q59.09 -7.49 59.17 -6.59L56.83 -6.48Q56.79 -7.16 56.36 -7.61Q55.93 -8.06 54.97 -8.06Q54.16 -8.06 53.74 -7.74Q53.32 -7.42 53.32 -6.88Q53.32 -6.3 53.72 -6.02Q54.13 -5.74 55.21 -5.56Q56.68 -5.35 57.55 -4.97Q58.41 -4.59 58.78 -4.02Q59.15 -3.46 59.15 -2.66Q59.15 -1.28 58.04 -0.53Q56.93 0.22 55.08 0.22ZM60.59 0L60.59 -12.78L62.89 -12.78L62.89 -8.33Q63.29 -9.09 64.01 -9.46Q64.73 -9.83 65.63 -9.83Q67.23 -9.83 68.06 -8.81Q68.89 -7.79 68.89 -6.17L68.89 0L66.58 0L66.58 -5.62Q66.58 -7.96 64.94 -7.96Q63.99 -7.96 63.44 -7.34Q62.89 -6.73 62.89 -5.56L62.89 0ZM70.94 0L70.94 -9.61L73.24 -9.61L73.24 0ZM70.9 -10.89L70.9 -12.94L73.3 -12.94L73.3 -10.89ZM75.53 2.7L75.53 -9.61L77.74 -9.61L77.78 -8.17Q78.19 -8.98 78.95 -9.4Q79.7 -9.83 80.66 -9.83Q82.03 -9.83 82.94 -9.15Q83.84 -8.48 84.29 -7.33Q84.74 -6.19 84.74 -4.81Q84.74 -3.42 84.28 -2.29Q83.83 -1.15 82.92 -0.47Q82.01 0.22 80.64 0.22Q79.72 0.22 78.97 -0.19Q78.23 -0.59 77.83 -1.31L77.83 2.7ZM80.1 -1.66Q81.14 -1.66 81.75 -2.49Q82.35 -3.33 82.35 -4.81Q82.35 -6.28 81.75 -7.12Q81.14 -7.96 80.1 -7.96Q79.06 -7.96 78.44 -7.16Q77.83 -6.37 77.83 -4.81Q77.83 -3.24 78.44 -2.45Q79.04 -1.66 80.1 -1.66Z';
const WORDMARK_COLORS = { light: '#171717', dark: '#ededed' };

/** The colours of the classes in a piece of CSS. */
const colors = (css) =>
	Object.fromEntries([...css.matchAll(/\.([\w-]+) \{ fill: (#\w+); \}/g)].map((m) => [m[1], m[2]]));

const paint = (faces, palette) =>
	faces.replace(/class="([\w-]+)"/g, (_, name) => `fill="${palette[name]}"`);

/** The mark at 24 units, a gap of 0.4 times that, then the name. */
const lockup = (style, faces, wordmark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 117.3 24" width="117.3" height="24" role="img" aria-label="checkship">
${style}  <g transform="scale(0.43360)">
${faces}
  </g>
  <path ${wordmark} transform="translate(31.84 17.4)" d="${WORDMARK}" />
</svg>
`;

function render(svg, size) {
	return new Resvg(svg, {
		fitTo: { mode: 'width', value: size },
		background: 'rgba(0,0,0,0)'
	})
		.render()
		.asPng();
}

/** Builds an ICO container whose entries are PNG images (supported since Windows Vista). */
function ico(images) {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0); // reserved
	header.writeUInt16LE(1, 2); // type: icon
	header.writeUInt16LE(images.length, 4);

	const entries = [];
	let offset = 6 + images.length * 16;

	for (const { size, png } of images) {
		const entry = Buffer.alloc(16);
		entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 = 256)
		entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
		entry.writeUInt8(0, 2); // palette
		entry.writeUInt8(0, 3); // reserved
		entry.writeUInt16LE(1, 4); // colour planes
		entry.writeUInt16LE(32, 6); // bits per pixel
		entry.writeUInt32LE(png.length, 8);
		entry.writeUInt32LE(offset, 12);
		entries.push(entry);
		offset += png.length;
	}

	return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

const mark = await readFile(join(root, 'assets/brand/logo-mark.svg'), 'utf8');
const style = mark.match(/ *<style>[\s\S]*<\/style>\n/)[0];
const faces = mark.match(/<g>\n([\s\S]*)\n *<\/g>/)[1];
const [light, dark] = style.split('@media').map(colors);

const adaptiveStyle = style
	.replace('    @media', `    .name { fill: ${WORDMARK_COLORS.light}; }\n    @media`)
	.replace('    }\n  </style>', `      .name { fill: ${WORDMARK_COLORS.dark}; }\n    }\n  </style>`);
const icon = paint(mark.replace(style, ''), ICON_COLORS);

const files = {
	'assets/brand/logo.svg': lockup(adaptiveStyle, faces, 'class="name"'),
	'assets/brand/icon.png': render(icon, ICON_SIZE),
	'assets/brand/icon.ico': ico(ICO_SIZES.map((size) => ({ size, png: render(icon, size) }))),
	'docs/public/logo-light.svg': lockup('', paint(faces, light), `fill="${WORDMARK_COLORS.light}"`),
	'docs/public/logo-dark.svg': lockup('', paint(faces, dark), `fill="${WORDMARK_COLORS.dark}"`),
	'docs/public/favicon.svg': mark,
	'cmd/serve/front/static/favicon.svg': mark,
	'cmd/serve/web/src/app/icon.svg': mark
};

for (const [path, content] of Object.entries(files)) {
	await writeFile(join(root, path), content);
	console.log(path);
}
