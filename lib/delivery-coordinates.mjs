export function deliveryCoordinates(latitude,longitude){
 if(latitude===null||longitude===null||latitude===undefined||longitude===undefined||String(latitude).trim()===''||String(longitude).trim()==='')return null;
 const lat=Number(latitude),lng=Number(longitude);
 return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&!(lat===0&&lng===0)?{lat,lng}:null;
}
