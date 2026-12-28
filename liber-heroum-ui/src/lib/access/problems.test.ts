import { describe, expect, it } from 'vitest';
import { NETWORK_MESSAGE, NetworkError } from '#lib/api/client.js';
import { AccessError, describeProblem, NO_ANSWER, WRONG_CREDENTIALS } from './problems.js';

describe('describeProblem', () => {
	it.each([
		{
			cause: new AccessError('credentials'),
			expected: { field: 'identifier', message: WRONG_CREDENTIALS }
		},
		{
			cause: new NetworkError(new TypeError('Failed to fetch')),
			expected: { field: null, message: NETWORK_MESSAGE }
		},
		{ cause: new Error('internal detail'), expected: { field: null, message: NO_ANSWER } }
	])('describeProblem_$cause.name_returnsFieldAndMessage', ({ cause, expected }) => {
		expect(describeProblem(cause)).toEqual(expected);
	});
});
