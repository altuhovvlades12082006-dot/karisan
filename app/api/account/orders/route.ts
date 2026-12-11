import {env} from 'cloudflare:workers';
import {json} from '../../../../lib/store';
import {customerIdentity,customerOrders} from '../../../../lib/customer-account.mjs';
import {CommerceError} from '../../../../lib/supabase-catalog.mjs';
export async function GET(r:Request){try{return json(await customerOrders(env,await customerIdentity(env,r)));}catch(e){return json({error:e instanceof CommerceError?e.message:'Не вдалося завантажити замовлення'},e instanceof CommerceError?e.status:503);}}
