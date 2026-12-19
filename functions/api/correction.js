import { protectedPost } from '../../server/turnstile.mjs';
import submit from '../../server/correction.mjs';
export const onRequestPost = protectedPost('correction', submit);
