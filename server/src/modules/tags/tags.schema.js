import { z } from 'zod';
import { name } from '../shared.js';
export const body = z.object({ name });
