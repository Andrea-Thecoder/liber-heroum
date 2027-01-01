import { beforeEach, describe, expect, it } from 'vitest';
import { DevicePlace } from './place.js';

const lyra = new DevicePlace(() => 'lyra');
const brann = new DevicePlace(() => 'brann');
const place = { chapter: 'first-steps', step: 'write' };

describe('DevicePlace', () => {
	beforeEach(() => {
		localStorage.removeItem('lh.tutorial');
	});

	it('finds the step again after the page is closed', () => {
		lyra.write(place);

		expect(new DevicePlace(() => 'lyra').read()).toEqual(place);
	});

	it('does not show the step of one account to another', () => {
		lyra.write(place);

		expect(brann.read()).toBeNull();
	});

	it('forgets the step', () => {
		lyra.write(place);

		lyra.write(null);

		expect(lyra.read()).toBeNull();
	});

	it.each([
		['a step that no longer exists', '{"user":"lyra","chapter":"first-steps","step":"removed"}'],
		['broken data', '{"user":']
	])('ignores %s', (_name, stored) => {
		localStorage.setItem('lh.tutorial', stored);

		expect(lyra.read()).toBeNull();
	});
});
