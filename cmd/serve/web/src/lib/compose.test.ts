import { describe, expect, test } from 'vitest';
import { composeProblem, composeServices } from './compose';
import { templates } from './templates/catalog';

const file = `services:
  # the API
  api:
    image: team/api:1
    ports:
      - "8080:8080"
  db:
    image: postgres:18.7-alpine

volumes:
  data:
`;

describe('composeProblem', () => {
	test('accepts a compose file with services', () => {
		expect(composeProblem(file)).toBeUndefined();
		for (const template of templates) expect(composeProblem(template.compose)).toBeUndefined();
	});

	test('says what stops a file first', () => {
		expect(composeProblem('  \n')).toBe('empty');
		expect(composeProblem('services:\n\tapi:\n\t\timage: x\n')).toBe('tabs');
		expect(composeProblem('version: "3"\nvolumes:\n  data:\n')).toBe('noServices');
		expect(composeProblem('  services:\n    api:\n')).toBe('noServices');
	});
});

describe('composeServices', () => {
	test('lists the top services only', () => {
		expect(composeServices(file)).toEqual(['api', 'db']);
	});

	test('is empty without services', () => {
		expect(composeServices('volumes:\n  data:\n')).toEqual([]);
	});
});
