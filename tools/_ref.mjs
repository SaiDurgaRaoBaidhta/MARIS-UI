// The reference UI the screens are captured from and compared against. MARIS_REF overrides it.
import { pathToFileURL } from 'url';
export const REF_PATH = process.env.MARIS_REF || new URL('../../../MARIS-UPDATED_WEB (4).html', import.meta.url).pathname.replace(/%20/g, ' ');
export const REF = pathToFileURL(REF_PATH).href;
