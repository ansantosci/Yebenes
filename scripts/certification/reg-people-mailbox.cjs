'use strict';
/**
 * Read-only CI mailbox adapter. TEST/DEVELOP -> SendPit; DEMO -> Mailtrap.
 * This module does not send mail, delete messages, or provision Auth accounts.
 * Mailbox APIs return untrusted content: never print, archive or follow links
 * other than a pinned Supabase Auth verification endpoint.
 */
const assert = require('node:assert/strict');

const ROUTES = Object.freeze({
  DEVELOP: Object.freeze({provider:'sendpit', ref:'eenzhtnwnimpqurjpaok'}),
  TEST: Object.freeze({provider:'sendpit', ref:'eenzhtnwnimpqurjpaok'}),
  DEMO: Object.freeze({provider:'mailtrap', ref:'ypyzochuqtetddffohpv'}),
});
function targetRoute(raw) {
  const target = String(raw || '').trim().toUpperCase();
  if (!Object.hasOwn(ROUTES,target)) throw Error('REG_PEOPLE_MAIL_TARGET_DENIED');
  return {target,...ROUTES[target]};
}
function configFromEnv(env) {
  const route=targetRoute(env.REG_PEOPLE_MAIL_TARGET);
  if(env.REG_PEOPLE_MAIL_PROJECT_REF && env.REG_PEOPLE_MAIL_PROJECT_REF!==route.ref)
    throw Error('REG_PEOPLE_MAIL_PROJECT_REF_MISMATCH');
  if (route.provider==='sendpit') {
    assert.ok(/^mb_[A-Za-z0-9_-]+$/.test(env.SENDPIT_MAILBOX_USERNAME || ''),
      'REG_PEOPLE_SENDPIT_MAILBOX_USERNAME_REQUIRED');
    assert.ok((env.SENDPIT_MAILBOX_PASSWORD || '').length>=8,
      'REG_PEOPLE_SENDPIT_MAILBOX_PASSWORD_REQUIRED');
    return {...route, base:'https://sendpit.com/api/v1',
      headers:{Authorization:'Basic '+Buffer.from(env.SENDPIT_MAILBOX_USERNAME+':'+env.SENDPIT_MAILBOX_PASSWORD).toString('base64'),Accept:'application/json'}};
  }
  assert.match(String(env.MAILTRAP_SANDBOX_ACCOUNT_ID||''),/^\d+$/,
    'REG_PEOPLE_MAILTRAP_ACCOUNT_REQUIRED');
  assert.match(String(env.MAILTRAP_SANDBOX_INBOX_ID||''),/^\d+$/,
    'REG_PEOPLE_MAILTRAP_INBOX_REQUIRED');
  assert.ok((env.MAILTRAP_SANDBOX_API_TOKEN||'').length>12,
    'REG_PEOPLE_MAILTRAP_TOKEN_REQUIRED');
  return {...route,
    base:`https://mailtrap.io/api/accounts/${env.MAILTRAP_SANDBOX_ACCOUNT_ID}/inboxes/${env.MAILTRAP_SANDBOX_INBOX_ID}`,
    headers:{'Api-Token':env.MAILTRAP_SANDBOX_API_TOKEN,Accept:'application/json'}};
}
function safeError(status,provider) {
  if(provider==='sendpit' && status===403) return 'REG_PEOPLE_SENDPIT_API_PLAN_OR_PERMISSION_DENIED';
  if(status===401 || status===403) return 'REG_PEOPLE_MAILBOX_CREDENTIALS_DENIED';
  if(status===429) return 'REG_PEOPLE_MAILBOX_RATE_LIMITED';
  return 'REG_PEOPLE_MAILBOX_REQUEST_FAILED_'+String(status);
}
async function call(cfg,endpoint,{asText=false,fetchImpl=fetch}={}) {
  const url=cfg.base+endpoint;
  const dest=new URL(url);
  const allowed=cfg.provider==='sendpit' ? 'https://sendpit.com' : 'https://mailtrap.io';
  assert.equal(dest.origin,allowed,'REG_PEOPLE_MAILBOX_ORIGIN_DENIED');
  const res=await fetchImpl(url,{headers:cfg.headers,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!res.ok) throw Error(safeError(res.status,cfg.provider));
  if(asText) return res.text();
  try {return await res.json()}catch{throw Error('REG_PEOPLE_MAILBOX_INVALID_RESPONSE')}
}
function rowsFromPayload(payload) {
  const result=Array.isArray(payload) ? payload :
    (Array.isArray(payload?.data) ? payload.data :
     (Array.isArray(payload?.messages) ? payload.messages : null));
  if(!result)throw Error('REG_PEOPLE_MAILBOX_UNEXPECTED_LIST');
  return result;
}
function allRecipientAddresses(message){
  const raw=message.to ?? message.to_email ?? message.recipients ?? [];
  const array=Array.isArray(raw)?raw:[raw];
  return array.map(x=>typeof x==='string'?x:(x?.address||x?.email||''))
    .map(x=>String(x).trim().toLowerCase()).filter(Boolean);
}
function ownedMessage(message,recipient,startedAt){
  const id=String(message.id||'');
  const date=Date.parse(message.received_at||message.created_at||message.sent_at||'');
  return /^[\w-]{1,120}$/.test(id) &&
    allRecipientAddresses(message).includes(recipient.toLowerCase()) &&
    Number.isFinite(date) && date >= startedAt-30000;
}
async function listMessages(cfg,recipient,fetchImpl=fetch) {
  if(cfg.provider==='sendpit') {
    const result=await call(cfg,'/messages?limit=100',{fetchImpl});
    return rowsFromPayload(result);
  }
  const result=await call(cfg,'/messages?search='+encodeURIComponent(recipient),{fetchImpl});
  return rowsFromPayload(result);
}
async function preflight(cfg,fetchImpl=fetch){
  await listMessages(cfg,'mailbox-preflight.invalid',fetchImpl);
  return true;
}
async function waitForMessage(cfg,recipient,startedAt,{fetchImpl=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),timeoutMs=90000}={}) {
  assert.match(recipient,/^[a-z0-9+_.-]+@[a-z0-9.-]+$/i,'REG_PEOPLE_MAILBOX_RECIPIENT_INVALID');
  for(let elapsed=0;elapsed<=timeoutMs;elapsed+=4000){
    const items=await listMessages(cfg,recipient,fetchImpl);
    const owned=items.filter(m=>ownedMessage(m,recipient,startedAt));
    if(owned.length>1)throw Error('REG_PEOPLE_MAILBOX_MULTIPLE_MATCHES');
    if(owned.length===1)return owned[0];
    if(elapsed<timeoutMs)await sleep(4000);
  }
  throw Error('REG_PEOPLE_MAILBOX_DELIVERY_TIMEOUT');
}
async function messageBody(cfg,id,fetchImpl=fetch){
  assert.match(String(id),/^[\w-]{1,120}$/,'REG_PEOPLE_MAILBOX_MESSAGE_ID_INVALID');
  if(cfg.provider==='sendpit'){
    const data=await call(cfg,`/messages/${id}`,{fetchImpl});
    const msg=data?.data||data;
    return [msg?.bodies?.html,msg?.bodies?.text].filter(x=>typeof x==='string').join('\n');
  }
  return call(cfg,`/messages/${id}/body.htmlsource`,{asText:true,fetchImpl});
}
function decodeEntities(raw){
  return String(raw).replace(/&amp;/gi,'&').replace(/&#38;/g,'&')
    .replace(/&#x26;/gi,'&').replace(/&quot;/gi,'"')
    .replace(/&#39;/g,"'");
}
function verificationLink(body,route){
  const urls=decodeEntities(body).match(/https?:\/\/[^\s"'<>]+/g)||[];
  const valid=[];
  for(let raw of urls){
    raw=raw.replace(/[).,;]+$/,'');
    try{
      const u=new URL(raw);
      if(u.protocol==='https:' && u.origin===`https://${route.ref}.supabase.co` &&
         u.pathname==='/auth/v1/verify' &&
         ['signup','invite','recovery','magiclink','email'].includes(u.searchParams.get('type')) &&
         (u.searchParams.has('token') || u.searchParams.has('token_hash'))){
        const redirect=u.searchParams.get('redirect_to');
        if(redirect){
          const to=new URL(redirect);
          assert.equal(to.origin,'https://ansantosci.github.io','REG_PEOPLE_MAIL_REDIRECT_ORIGIN_DENIED');
          const paths=route.target==='DEMO' ? ['/Yebenes/','/Yebenes/demo/'] : ['/Yebenes/develop/','/Yebenes/test/'];
          assert.ok(paths.some(p=>to.pathname===p), 'REG_PEOPLE_MAIL_REDIRECT_PATH_DENIED');
        }
        valid.push(u.href);
      }
    }catch(e){if(String(e.message).startsWith('REG_PEOPLE_'))throw e;}
  }
  if(valid.length!==1)throw Error('REG_PEOPLE_MAIL_VERIFICATION_LINK_MISSING_OR_AMBIGUOUS');
  return valid[0];
}
module.exports={targetRoute,configFromEnv,safeError,rowsFromPayload,allRecipientAddresses,ownedMessage,
  preflight,waitForMessage,messageBody,verificationLink,decodeEntities};
