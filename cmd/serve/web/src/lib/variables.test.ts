import { describe, expect, test } from 'vitest';
import {
	checkBlocks,
	fromBlocks,
	parseVariables,
	serviceOfFile,
	strayLine,
	toBlocks
} from './variables';

describe('variables', () => {
	test('are read one a line, without comments', () => {
		expect(parseVariables('# A=1\n A = b=c \r\n\nEMPTY=\nnot one')).toEqual({
			A: 'b=c',
			EMPTY: ''
		});
	});

	test('a line that is no variable is pointed at', () => {
		expect(strayLine('# note\nA=1\n\nSEND NOW')).toBe(4);
		expect(strayLine('A=1\nB = 2')).toBeUndefined();
	});

	test('go to a text and back', () => {
		const variables = { web: { A: '1', B: 'x=y' }, api: { C: '' } };
		expect(fromBlocks(toBlocks(variables))).toEqual(variables);
		expect(toBlocks(undefined)).toEqual([]);
		// What the server sends when there are none.
		expect(toBlocks(null)).toEqual([]);
	});

	test('need a service, only once', () => {
		const block = (service: string) => ({ service, text: '' });
		expect(checkBlocks([block('web'), block(' '), block('web ')])).toEqual({
			1: 'unnamed',
			2: 'repeated'
		});
	});

	test('the name of a file can say the service', () => {
		expect(serviceOfFile('api.env')).toBe('api');
		expect(serviceOfFile('.env.worker')).toBe('worker');
		expect(serviceOfFile('.env.production')).toBe('');
		expect(serviceOfFile('.env')).toBe('');
	});
});
