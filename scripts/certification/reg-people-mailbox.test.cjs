'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const mod=require('./reg-people-mailbox.cjs');
const runner=require('./reg-people-mail-test-s.cjs');
const root=path.resolve(__dirname,'../..');
const source=p=>fs.readFileSync(path.join(root,p),'utf8');
const SENDPIT={REG_PEOPLE_MAIL_TARGET:'TEST',SENDPIT_MAILBOX_USERNAME:'mb_example123',
 SENDPIT_MAILBOX_PASSWORD:'example_not_a_secret'};
const MAILTRAP={REG_PEOPLE_MAIL_TARGET:'DEMO',MAILTRAP_SANDBOX_ACCOUNT_ID:'123',
 MAILTRAP_SANDBOX_INBOX_ID:'456',MAILTRAP_SANDBOX_API_TOKEN:'not_a_real_token_12345'};

test('REG-MAIL: DEVELOP and TEST pin SendPit, DEMO pins Mailtrap only',()=>{
 for(const x of ['DEVELOP','TEST']){
  const r=mod.targetRoute(x);assert.equal(r.provider,'sendpit');assert.equal(r.ref,'eenzhtnwnimpqurjpaok');
 }
 assert.equal(mod.targetRoute('DEMO').provider,'mailtrap');
 assert.equal(mod.targetRoute('DEMO').ref,'ypyzochuqtetddffohpv');
 for(const x of ['PROD','PRODUCTION','',null,'LOCAL'])assert.throws(()=>mod.targetRoute(x),/REG_PEOPLE_MAIL_TARGET_DENIED/);
});
test('REG-MAIL: provider credentials never cross environments',()=>{
 const s=mod.configFromEnv(SENDPIT);
 assert.equal(s.base,'https://sendpit.com/api/v1');
 assert.ok(s.headers.Authorization.startsWith('Basic '));
 assert.equal(s.headers['Api-Token'],undefined);
 const m=mod.configFromEnv(MAILTRAP);
 assert.equal(m.base,'https://mailtrap.io/api/accounts/123/inboxes/456');
 assert.equal(m.headers['Api-Token'],'not_a_real_token_12345');
 assert.equal(m.headers.Authorization,undefined);
 assert.throws(()=>mod.configFromEnv({REG_PEOPLE_MAIL_TARGET:'TEST'}),/REG_PEOPLE_SENDPIT_MAILBOX_USERNAME_REQUIRED/);
 assert.throws(()=>mod.configFromEnv({...SENDPIT,REG_PEOPLE_MAIL_PROJECT_REF:'ypyzochuqtetddffohpv'}),/REG_PEOPLE_MAIL_PROJECT_REF_MISMATCH/);
 assert.throws(()=>mod.configFromEnv({REG_PEOPLE_MAIL_TARGET:'DEMO'}),/REG_PEOPLE_MAILTRAP_ACCOUNT_REQUIRED/);
});
test('REG-MAIL: SendPit API plan gating yields specific fail-closed error',()=>{
 assert.equal(mod.safeError(403,'sendpit'),'REG_PEOPLE_SENDPIT_API_PLAN_OR_PERMISSION_DENIED');
 assert.equal(mod.safeError(401,'sendpit'),'REG_PEOPLE_MAILBOX_CREDENTIALS_DENIED');
});
test('REG-MAIL: unique recipient and timestamp are both mandatory',()=>{
 const now=Date.now();
 const msg={id:'a123',to:[{address:'regpeople-ci-test.test@yebenes.test'}],received_at:new Date(now).toISOString()};
 assert.equal(mod.ownedMessage(msg,'regpeople-ci-test.test@yebenes.test',now),true);
 assert.equal(mod.ownedMessage(msg,'another@test.invalid',now),false);
 assert.equal(mod.ownedMessage(msg,'regpeople-ci-test.test@yebenes.test',now+70000),false);
});
test('REG-MAIL: SendPit list preflight handles permitted API and refuses Free plan before any Auth writes',async()=>{
 const cfg=mod.configFromEnv(SENDPIT);
 const mock=async (url)=>{
  assert.equal(url,'https://sendpit.com/api/v1/messages?limit=100');
  return {ok:true,json:async()=>({data:[]})};
 };
 assert.equal(await mod.preflight(cfg,mock),true);
 await assert.rejects(()=>mod.preflight(cfg,async()=>({ok:false,status:403})),
  /REG_PEOPLE_SENDPIT_API_PLAN_OR_PERMISSION_DENIED/);
});
test('REG-MAIL: only one exact matching delivered email can satisfy a scenario',async()=>{
 const cfg=mod.configFromEnv(SENDPIT),now=Date.now();
 const email='regpeople-ci-example.test@yebenes.test';
 const msgs=[{id:'one',to:[{address:email}],received_at:new Date(now).toISOString()}];
 const fetchImpl=async()=>({ok:true,json:async()=>({data:msgs})});
 const result=await mod.waitForMessage(cfg,email,now,{fetchImpl,timeoutMs:0});
 assert.equal(result.id,'one');
 msgs.push({id:'two',to:[{address:email}],received_at:new Date(now).toISOString()});
 await assert.rejects(()=>mod.waitForMessage(cfg,email,now,{fetchImpl,timeoutMs:0}),
  /REG_PEOPLE_MAILBOX_MULTIPLE_MATCHES/);
});
test('REG-MAIL: retrieves text and HTML from SendPit and Mailtrap endpoints without deleting',async()=>{
 const s=mod.configFromEnv(SENDPIT);
 const send=await mod.messageBody(s,'message-1',async url=>{
  assert.equal(url,'https://sendpit.com/api/v1/messages/message-1');
  return {ok:true,json:async()=>({data:{bodies:{html:'<a href="X">X</a>',text:'body'}}})};
 });
 assert.match(send,/body/);
 const m=mod.configFromEnv(MAILTRAP);
 const trap=await mod.messageBody(m,'message-1',async url=>{
  assert.equal(url,'https://mailtrap.io/api/accounts/123/inboxes/456/messages/message-1/body.htmlsource');
  return {ok:true,text:async()=>'<a>test</a>'};
 });
 assert.equal(trap,'<a>test</a>');
});
test('REG-MAIL: links must match exact Auth project and approved callback',()=>{
 const route=mod.targetRoute('TEST');
 const u='https://eenzhtnwnimpqurjpaok.supabase.co/auth/v1/verify?token=testing_test_token&type=signup&redirect_to=https%3A%2F%2Fansantosci.github.io%2FYebenes%2Fdevelop%2F';
 assert.equal(mod.verificationLink(`<a href="${u.replace(/&/g,'&amp;')}">Confirm</a>`,route),u);
 assert.throws(()=>mod.verificationLink('<a href="https://evil.example/confirm?token=x">click</a>',route),
  /REG_PEOPLE_MAIL_VERIFICATION_LINK_MISSING_OR_AMBIGUOUS/);
 assert.throws(()=>mod.verificationLink(u.replace('%2Fdevelop%2F','%2Fdemo%2F'),route),
  /REG_PEOPLE_MAIL_REDIRECT_PATH_DENIED/);
 assert.throws(()=>mod.verificationLink(u+' '+u,route),
  /REG_PEOPLE_MAIL_VERIFICATION_LINK_MISSING_OR_AMBIGUOUS/);
});
test('REG-MAIL: Auth mutations forbidden on DEMO within Action 03',()=>{
 assert.throws(()=>runner.guard({REG_PEOPLE_MAIL_TARGET:'DEMO'}),/REG_PEOPLE_MAIL_CONFIRM_REQUIRED/);
 assert.throws(()=>runner.guard({REG_PEOPLE_MAIL_TARGET:'DEMO',REG_PEOPLE_MAIL_RUN_CONFIRM:'CERTIFY_TEST_S_TRANSACTIONS'}),
  /REG_PEOPLE_MAIL_ACTION03_TEST_ONLY/);
});
test('REG-MAIL: two exact synthetic accounts, bounded cleanup, never log secrets or mail links',()=>{
 const a=runner.synthetic(),b=runner.synthetic();
 assert.notEqual(a.email,b.email);
 assert.match(a.email,/^regpeople-ci-[0-9a-f]{32}\.test@yebenes\.test$/);
 assert.ok(!JSON.stringify(runner.redactError(Error('private secret token'))).includes('secret'));
 const main=source('scripts/certification/reg-people-mail-test-s.cjs');
 assert.match(main,/await mailbox\.preflight\(inbox\)/);
 assert.match(main,/await clean\(db,cfg,key,id,s\)/);
 assert.match(main,/await cleanOwnedAccount\(/);
 assert.match(main,/\'\/auth\/v1\/signup\?redirect_to=\'/);
 assert.match(main,/\'\/auth\/v1\/invite\?redirect_to=\'/);
 assert.doesNotMatch(main,/DELETE FROM auth\.users|DELETE FROM storage\.objects/);
});
test('REG-MAIL: Action 03 preserves six jobs, two RESETs and opt-in mail checks',()=>{
 const yml=source('.github/workflows/certify-test-s-transactional.yml');
 for(const name of ['authorize','reset_before','certify','reset_after','verify','verdict'])
  assert.match(yml,new RegExp('^  '+name+':','m'));
 assert.equal((yml.match(/action: RESET/g)||[]).length,2);
 assert.match(yml,/vars\.REG_PEOPLE_MAIL_CI_ENABLED == 'true'/);
 assert.match(yml,/REG_PEOPLE_MAIL_TARGET: TEST/);
 assert.match(yml,/SENDPIT_MAILBOX_USERNAME: \$\{\{ secrets\.SENDPIT_MAILBOX_USERNAME \}\}/);
 assert.match(yml,/REG_PEOPLE_MAIL_TEST_S\.json/);
 assert.doesNotMatch(yml,/^\s*REG_PEOPLE_MAIL_TARGET: DEMO/m);
});
