import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, VERSION } from './server.mjs';

test('says what runs, and where', () => {
	assert.deepEqual(answer({ DEMO_ENV: 'staging' }), {
		app: 'ci-demo',
		version: VERSION,
		environment: 'staging'
	});
});
