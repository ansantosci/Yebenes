'use strict';
/**
 * Opt-in REAL Supabase Auth mail path on TEST, within existing Action 03.
 * Requires SendPit Pro/Max mailbox API; no DEMO Auth mutations, ever.
 * Uses unique .test recipients, no real mail delivery, read-only inbox API.
 * PRE-FLIGHT mailbox access BEFORE provisioning any Auth user.
 * Each synthetic account is cleaned after its isolated scenario, and the
 * report contains NO credentials, names, email, links, or tokens.
 *
 * Coverage: Auth public signup email + clicked verification link;
 *           Supabase Auth admin invitation email + clicked invitation link.
 * NOT covered: club gestionar-acceso invitation acceptance UI, minor coach.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const tls=require('node:tls');
const {validateTarget}=require('../../e2e/transactional/v111-admin-discovery.cjs');
const {apiConfig}=require('./fch3d3-utils.cjs');
const {cleanOwnedAccount}=require('./reg-people-positive-test-s.cjs');
const mailbox=require('./reg-people-mailbox.cjs');

const CONFIRM='CERTIFY_TEST_S_TRANSACTIONS';
const ORIGIN='reg-people-ci-ephemeral';
const OUTPUT=path.resolve(__dirname,'../../e2e/transactional-report/REG_PEOPLE_MAIL_TEST_S.json');
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const EMAIL=/^regpeople-ci-[0-9a-f]{32}\.test@yebenes\.test$/;
function guard(env){
  assert.equal(env.REG_PEOPLE_MAIL_RUN_CONFIRM,CONFIRM,'REG_PEOPLE_MAIL_CONFIRM_REQUIRED');
  assert.equal(env.REG_PEOPLE_MAIL_TARGET,'TEST','REG_PEOPLE_MAIL_ACTION03_TEST_ONLY');
  assert.equal(env.SUPABASE_TEST_PROJECT_REF,'eenzhtnwnimpqurjpaok','REG_PEOPLE_MAIL_TEST_REF_DENIED');
  assert.ok(env.SUPABASE_TEST_SERVICE_ROLE_KEY,'REG_PEOPLE_MAIL_SERVICE_ROLE_REQUIRED');
  assert.ok(env.SUPABASE_TEST_DB_URL,'REG_PEOPLE_MAIL_DB_REQUIRED');
  const u=validateTarget(env.SUPABASE_TEST_DB_URL,env.SUPABASE_TEST_PROJECT_REF);
  assert.equal(u.pathname,'/postgres','REG_PEOPLE_MAIL_DB_PATH_DENIED');
  const route=mailbox.targetRoute(env.REG_PEOPLE_MAIL_TARGET);
  assert.equal(route.provider,'sendpit','REG_PEOPLE_MAIL_PROVIDER_DENIED');
  return u;
}
function synthetic(){
  const tag=crypto.randomUUID().replace(/-/g,'');
  return {email:`regpeople-ci-${tag}.test@yebenes.test`,
    password:crypto.randomBytes(32).toString('base64url')+'A1!',nonce:crypto.randomUUID()};
}
function dbClient(dbUrl){
  const url=new URL(dbUrl);url.searchParams.delete('sslmode');
  const cert=fs.readFileSync(path.resolve(__dirname,'../../e2e/automation/certs/prod-ca-2021.crt'),'utf8');
  const {Client}=require('../../e2e/node_modules/pg');
  return new Client({connectionString:url.toString(),
    ssl:{rejectUnauthorized:true,servername:url.hostname,ca:[...tls.rootCertificates,cert]},
    connectionTimeoutMillis:15000,query_timeout:15000});
}
async function http(cfg,key,route,method='GET',body){
  const headers={apikey:key,'Content-Type':'application/json'};
  if(!key.startsWith('sb_publishable_'))headers.Authorization=`Bearer ${key}`;
  const res=await fetch(cfg.url+route,{method,headers,redirect:'error',signal:AbortSignal.timeout(20000),
    body:body===undefined?undefined:JSON.stringify(body)});
  let parsed={};try{parsed=await res.json()}catch{}
  return {ok:res.ok,status:res.status,data:parsed};
}
async function ownedAuthRow(db,id,s){
  assert.match(String(id),UUID,'REG_PEOPLE_MAIL_USER_ID_INVALID');
  assert.match(s.email,EMAIL,'REG_PEOPLE_MAIL_RECIPIENT_INVALID');
  const r=await db.query('SELECT id,email,raw_app_meta_data,raw_user_meta_data,created_at FROM auth.users WHERE id=$1',[id]);
  if(r.rowCount!==1 || r.rows[0].email?.toLowerCase()!==s.email ||
    r.rows[0].raw_user_meta_data?.club_ci_mail_probe!==s.nonce ||
    Date.now()-new Date(r.rows[0].created_at).getTime()>300000)
    throw Error('REG_PEOPLE_MAIL_AUTH_OWNERSHIP_DENIED');
  return r.rows[0];
}
async function claim(db,cfg,key,id,s){
  await ownedAuthRow(db,id,s);
  const r=await http(cfg,key,`/auth/v1/admin/users/${id}`,'PUT',
    {app_metadata:{account_origin:ORIGIN}});
  if(!r.ok)throw Error('REG_PEOPLE_MAIL_MARKER_WRITE_FAILED');
  const row=await ownedAuthRow(db,id,s);
  assert.equal(row.raw_app_meta_data?.account_origin,ORIGIN,
    'REG_PEOPLE_MAIL_MARKER_NOT_PERSISTED');
}
async function clean(db,cfg,key,id,s){
  const row=await ownedAuthRow(db,id,s);
  if(row.raw_app_meta_data?.account_origin===ORIGIN) {
    await cleanOwnedAccount(db,cfg,key,{id,email:s.email,app_metadata:{account_origin:ORIGIN}},s.email);
    return;
  }
  // If the marker write failed, the exact just-created Auth account is still
  // owned by its unique nonce. Never delete accounts with an existing Person.
  const relation=await db.query('SELECT count(*)::int AS n FROM public.personas WHERE auth_user_id=$1',[id]);
  assert.equal(relation.rows[0].n,0,'REG_PEOPLE_MAIL_UNMARKED_ACCOUNT_HAS_PERSON');
  const del=await http(cfg,key,`/auth/v1/admin/users/${id}`,'DELETE');
  if(!del.ok)throw Error('REG_PEOPLE_MAIL_UNMARKED_DELETE_FAILED');
  const left=await db.query('SELECT count(*)::int AS n FROM auth.users WHERE id=$1',[id]);
  assert.equal(left.rows[0].n,0,'REG_PEOPLE_MAIL_UNMARKED_RESIDUE');
}
async function clickAuthLink(url,expectedRef){
  const parsed=new URL(url);
  assert.equal(parsed.origin,`https://${expectedRef}.supabase.co`,
    'REG_PEOPLE_MAIL_LINK_TARGET_DENIED');
  assert.equal(parsed.pathname,'/auth/v1/verify','REG_PEOPLE_MAIL_LINK_PATH_DENIED');
  const res=await fetch(url,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(20000)});
  assert.ok(res.status>=200 && res.status<400,'REG_PEOPLE_MAIL_LINK_NOT_ACCEPTED');
  const next=res.headers.get('location');
  if(next){
    const redirect=new URL(next);
    assert.equal(redirect.origin,'https://ansantosci.github.io',
      'REG_PEOPLE_MAIL_CALLBACK_ORIGIN_DENIED');
    assert.ok(['/Yebenes/develop/','/Yebenes/test/'].includes(redirect.pathname),
      'REG_PEOPLE_MAIL_CALLBACK_PATH_DENIED');
    // Do NOT fetch redirect, log or save it: callback may contain tokens.
  }
}
async function runScenario(kind,{cfg,key,db,inbox,checks}) {
  const s=synthetic();let id=null;let failure=null;
  const startedAt=Date.now();
  try {
    let action;
    if(kind==='signup'){
      action=await http(cfg,cfg.key,
        '/auth/v1/signup?redirect_to='+encodeURIComponent('https://ansantosci.github.io/Yebenes/develop/'),
        'POST',{email:s.email,password:s.password,data:{
          club_signup_birth_date:'1990-05-04',club_signup_adult_declared:true,
          club_legal_version:'reg-people-ci-mail-v1',club_ci_mail_probe:s.nonce}});
    } else {
      action=await http(cfg,key,
        '/auth/v1/invite?redirect_to='+encodeURIComponent('https://ansantosci.github.io/Yebenes/develop/'),
        'POST',{email:s.email,data:{club_ci_mail_probe:s.nonce}});
    }
    if(!action.ok)throw Error(kind==='signup'?'REG_PEOPLE_MAIL_SIGNUP_FAILED':'REG_PEOPLE_MAIL_INVITE_FAILED');
    id=action.data?.user?.id || action.data?.id;
    if(!UUID.test(String(id||''))) {
      // A server version may omit the user object. Recover only the unique
      // *newly-created* account with our nonce, never by email alone.
      const match=await db.query(`SELECT id FROM auth.users WHERE email=$1
        AND raw_user_meta_data->>'club_ci_mail_probe'=$2
        AND created_at >= now()-interval '5 minutes'`,[s.email,s.nonce]);
      if(match.rowCount!==1)throw Error('REG_PEOPLE_MAIL_CREATED_AUTH_ID_MISSING');
      id=match.rows[0].id;
    }
    await claim(db,cfg,key,id,s);
    if(kind==='signup'){
      assert.equal(action.data?.session??null,null,'REG_PEOPLE_MAIL_UNCONFIRMED_SESSION_DENIED');
      checks.push({name:'signup_requires_email_confirmation',status:'PASS'});
    }
    const msg=await mailbox.waitForMessage(inbox,s.email,startedAt);
    const body=await mailbox.messageBody(inbox,msg.id);
    const link=mailbox.verificationLink(body,inbox);
    const type=new URL(link).searchParams.get('type');
    assert.equal(type,kind==='signup'?'signup':'invite',
      'REG_PEOPLE_MAIL_LINK_TYPE_DENIED');
    checks.push({name:`${kind}_message_received_via_sendpit`,status:'PASS'});
    await clickAuthLink(link,cfg.url.replace(/^https:\/\//,''));
    const row=await db.query('SELECT email_confirmed_at FROM auth.users WHERE id=$1',[id]);
    assert.equal(row.rowCount,1,'REG_PEOPLE_MAIL_AUTH_USER_LOST');
    assert.ok(row.rows[0].email_confirmed_at,'REG_PEOPLE_MAIL_LINK_DID_NOT_CONFIRM');
    checks.push({name:`${kind}_link_accepted_and_auth_confirmed`,status:'PASS'});
    if(kind==='signup') {
      const token=await http(cfg,cfg.key,'/auth/v1/token?grant_type=password',
        'POST',{email:s.email,password:s.password});
      assert.ok(token.ok && token.data?.access_token,
        'REG_PEOPLE_MAIL_CONFIRMED_SIGNIN_FAILED');
      const person=await db.query('SELECT count(*)::int AS n FROM public.personas WHERE auth_user_id=$1',[id]);
      assert.equal(person.rows[0].n,0,'REG_PEOPLE_MAIL_AUTO_PERSON_CREATED');
      checks.push({name:'verified_account_without_automatic_person_or_roles',status:'PASS'});
    }
  }catch(e){failure=e;}
  finally {
    if(id){
      try{await clean(db,cfg,key,id,s);checks.push({name:`${kind}_auth_cleanup`,status:'PASS'});}
      catch(e){failure=Error('REG_PEOPLE_MAIL_CLEANUP_FAILED');}
    }
  }
  if(failure)throw failure;
}
function redactError(e){return String(e?.message||'').match(/REG_PEOPLE_[A-Z0-9_]+/)?.[0]||'REG_PEOPLE_MAIL_CERTIFICATION_FAILED';}
async function main(){
  const report={target:'TEST',provider:'sendpit',certified_scope:false,
    public_signup_confirmed:false,auth_invitation_email_confirmed:false,
    club_invitation_acceptance_certified:false,minor_own_auth_invitation_certified:false,
    checked_cleanup:false,checks:[],error:null};
  let db=null;
  try{
    const dbUrl=guard(process.env);
    const inbox=mailbox.configFromEnv(process.env);
    // Fatal preflight BEFORE creating even the first Auth user.
    await mailbox.preflight(inbox);
    report.checks.push({name:'sendpit_mailbox_api_access_preflight',status:'PASS'});
    const cfg=apiConfig(); const key=process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
    db=dbClient(dbUrl);await db.connect();
    await runScenario('signup',{cfg,key,db,inbox,checks:report.checks});
    report.public_signup_confirmed=true;
    await runScenario('invite',{cfg,key,db,inbox,checks:report.checks});
    report.auth_invitation_email_confirmed=true;
    report.checked_cleanup=true;report.certified_scope=true;
  }catch(e){report.error=redactError(e);report.certified_scope=false;}
  finally {
    if(db)await db.end().catch(()=>{});
    // Exact contents and Auth verification tokens are never written to artifact.
    fs.mkdirSync(path.dirname(OUTPUT),{recursive:true});
    fs.writeFileSync(OUTPUT,JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({mail_certified:report.certified_scope,provider:report.provider,
      checks:report.checks.length,error:report.error,checked_cleanup:report.checked_cleanup,
      club_invitation_acceptance_certified:false,minor_own_auth_invitation_certified:false}));
    if(!report.certified_scope)process.exitCode=1;
  }
}
if(require.main===module)main();
module.exports={guard,synthetic,ownedAuthRow,redactError,clickAuthLink};
