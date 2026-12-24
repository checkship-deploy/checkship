import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import { deployCommand } from './curl';

/** What a shell gives curl, one argument a line. */
const seen = (command: string) =>
	execFileSync('sh', ['-c', command.replace(/^curl/, `printf '%s\\n'`)], {
		env: { ...process.env, CHECKSHIP_KEY: 'key' },
		encoding: 'utf8'
	})
		.trimEnd()
		.split('\n');

describe('deployCommand', () => {
	test('sends a branch, with or without a commit', () => {
		const sent = seen(
			deployCommand('https://ship.example.com', 'a1', 'staging', { kind: 'git', branch: 'main' })
		);
		expect(sent).toContain('https://ship.example.com/api/v1/apps/a1/deployments');
		expect(sent).toContain('Authorization: Bearer key');
		expect(JSON.parse(sent.at(-1)!)).toEqual({ environment: 'staging', git: { branch: 'main' } });
		expect(
			deployCommand('', 'a1', 'staging', { kind: 'git', branch: 'main', commit: '4f2c1ab' })
		).toContain('"hash":"4f2c1ab"');
	});

	test('keeps every character of a compose file', () => {
		const compose = `services:\n  web:\n    command: echo "it's $HOME" \\\n`;
		const sent = seen(deployCommand('', 'a1', 'production', { kind: 'compose', compose }));
		expect(JSON.parse(sent.at(-1)!).raw).toBe(compose);
	});

	test('sends an archive as a file', () => {
		const sent = seen(deployCommand('', 'a1', 'production', { kind: 'archive' }));
		expect(sent.slice(-3)).toEqual(['environment=production', '-F', 'archive=@project.tar.gz']);
	});
});
