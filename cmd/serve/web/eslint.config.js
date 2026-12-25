import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// DESIGN.md section 2: 6px corners only, and no gradients, shadows or blur.
const FORBIDDEN_CLASSES =
	'/(^|[\\s:])(rounded(?!-md(\\s|$))|shadow|drop-shadow|bg-(linear|radial|conic|gradient)|blur|backdrop-blur)(-|\\s|$)/';
const message = 'DESIGN.md allows only rounded-md, and no gradients, shadows or blur.';

export default defineConfig([
	...nextVitals,
	...nextTs,
	{
		files: ['src/**/*.{ts,tsx}'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{ selector: `Literal[value=${FORBIDDEN_CLASSES}]`, message },
				{ selector: `TemplateElement[value.raw=${FORBIDDEN_CLASSES}]`, message }
			]
		}
	},
	globalIgnores(['.next/**', 'out/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**'])
]);
