import { requireSession } from '#lib/auth/guard.js';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => requireSession(url);
