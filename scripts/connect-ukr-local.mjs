// Local setup only. Check the carrier before replacing any existing key.
import {readFileSync,lstatSync,writeFileSync,renameSync,utimesSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ukrCities,ukrCityBranches,verifyUkrSelection} from '../integrations/ukrposhta.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),file=root+'.dev.vars';
async function run(){
 if(!lstatSync(file).isFile()||spawnSync('git',['check-ignore','--quiet','.dev.vars'],{cwd:root}).status!==0)throw Error();
 const original=readFileSync(file,'utf8'),check=process.argv.includes('--check');
 let key=original.match(/^UKRPOSHTA_BEARER=(.*)$/m)?.[1]?.trim().replace(/^["']|["']$/g,'');
 if(!check){
  if(!process.stdin.isTTY)throw Error();
  console.log('Вставьте Bearer для адресного классификатора Укрпочты и нажмите Enter. Ввод скрыт.');
  const input=createInterface({input:process.stdin,output:new Writable({write(c,e,done){done();}}),terminal:true,historySize:0});
  try{key=(await input.question('')).trim().replace(/^Bearer\s+/i,'');}finally{input.close();}
 }
 if(!/^[a-zA-Z0-9._~+\/-]{12,4096}={0,2}$/.test(key||'')){console.error('Нужен Bearer Укрпочты. Настройки не изменены.');process.exitCode=1;return;}
 const env={UKRPOSHTA_BEARER:key};
 const {cities}=await ukrCities(env,'Хмельницький');
 const city=cities.find(c=>c.name==='Хмельницький');if(!city)throw Error();
 const points=await ukrCityBranches(env,{cityId:city.id,regionId:city.regionId,districtId:city.districtId});
 const point=points.find(p=>p.address&&p.coordinates)||points.find(p=>p.address);if(!point)throw Error();
 const verified=await verifyUkrSelection(env,{branchId:point.id,postcode:point.postcode});
 if(verified.city!==city.name||verified.cityRef&&verified.cityRef!==city.id)throw Error();
 console.log('Хмельницький. Отделений',points.length,'с координатами',points.filter(p=>p.coordinates).length,'Индекс и ID подтверждены.');
 if(check)return;
 const line='UKRPOSHTA_BEARER='+JSON.stringify(key);
 if(readFileSync(file,'utf8')!==original)throw Error();
 const tmp=file+'.ukr-'+crypto.randomUUID();
 writeFileSync(tmp,original.replace(/^UKRPOSHTA_BEARER=.*$/gm,'').trimEnd()+'\n'+line+'\n',{mode:0o600,flag:'wx'});
 renameSync(tmp,file);
 console.log('Ключ сохранён локально. Публикация и создание отправлений не выполнялись.');
 const now=new Date();utimesSync(root+'vite.config.ts',now,now);
}
run().catch(()=>{console.error('Проверка не завершена. Проверьте доступ к адресному классификатору и соединение.');process.exitCode=1;});
