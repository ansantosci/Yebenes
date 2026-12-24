'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {validate}=require('./assert-playwright-results.cjs');
const good={suites:[{specs:['YEB-CP-03','YEB-CP-04'].map(id=>({title:id+' valid',tests:[{projectName:'desktop',status:'expected',results:[{status:'passed'}]}]}))}],errors:[]};
test('requires both real passed browser executions',()=>assert.equal(validate(good).status,'PASS'));
for(const bad of [{status:'skipped',results:[{status:'skipped'}]},{status:'expected',results:[]},{status:'unexpected',results:[{status:'failed'}]}]){
  test('reject incomplete browser certification '+bad.status,()=>{
    const clone=structuredClone(good);Object.assign(clone.suites[0].specs[1].tests[0],bad);assert.throws(()=>validate(clone));
  });
}
test('reject missing browser test',()=>{const clone=structuredClone(good);clone.suites[0].specs.pop();assert.throws(()=>validate(clone))});
