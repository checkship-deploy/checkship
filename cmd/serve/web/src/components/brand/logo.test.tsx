import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Logo } from './logo';

const shapes = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);

test('the logo in the app is the one in assets/brand', () => {
	const source = readFileSync('../../../assets/brand/logo-mark.svg', 'utf8');
	expect(shapes(renderToStaticMarkup(<Logo size={24} />))).toEqual(shapes(source));
});
