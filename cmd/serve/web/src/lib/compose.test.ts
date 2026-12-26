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

const inBraces = [
	{ compose: 'services: { web: { image: "nginx:alpine", ports: ["80:80"] } }', names: ['web'] },
	{
		compose: `services: {
  web: { image: nginx, command: "echo }, not: { a service" }, # one, two: three
  'db': { image: postgres }
}
volumes: { data: {} }
`,
		names: ['web', 'db']
	},
	{ compose: 'services:\n  { api: { build: . } }\n', names: ['api'] },
	{ compose: '{\n  "services": { "web": { "image": "nginx" }, "db": {} }\n}', names: ['web', 'db'] }
];

describe('composeProblem', () => {
	test('accepts a compose file with services', () => {
		expect(composeProblem(file)).toBeUndefined();
		for (const template of templates) expect(composeProblem(template.compose)).toBeUndefined();
	});

	test('accepts services on one line, or in braces', () => {
		for (const { compose } of inBraces) expect(composeProblem(compose)).toBeUndefined();
		expect(composeProblem('services: &all # shared\n  api:\n    image: x\n')).toBeUndefined();
	});

	test('says what stops a file first', () => {
		expect(composeProblem('  \n')).toBe('empty');
		expect(composeProblem('services:\n\tapi:\n\t\timage: x\n')).toBe('tabs');
		expect(composeProblem('version: "3"\nvolumes:\n  data:\n')).toBe('noServices');
		expect(composeProblem('  services:\n    api:\n')).toBe('noServices');
		for (const nothing of ['{}', '{ }', 'null', '[]', 'web'])
			expect(composeProblem(`services: ${nothing}\n`)).toBe('noServices');
		expect(composeProblem('{ volumes: { data: {} } }')).toBe('noServices');
	});
});

describe('composeServices', () => {
	test('lists the top services only', () => {
		expect(composeServices(file)).toEqual(['api', 'db']);
	});

	test('lists the ones on one line, or in braces', () => {
		for (const { compose, names } of inBraces) expect(composeServices(compose)).toEqual(names);
	});

	test('is empty without services', () => {
		expect(composeServices('volumes:\n  data:\n')).toEqual([]);
	});
});
