/** zod, set up for a site whose security policy forbids eval (zod would otherwise try it). */
// eslint-disable-next-line no-restricted-imports
import { z } from 'zod'

z.config({ jitless: true })

export { z }
