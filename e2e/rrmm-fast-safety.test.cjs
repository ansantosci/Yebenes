'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
test('RRMM independent route is not enabled for users without explicit preview flag',()=>{
 assert.match(app,/YEBENES_RRMM_FAST_PREVIEW===true/);
 assert.match(app,/currentRole==='club'/);
});
test('RRMM list and details are independently scoped',()=>{
 assert.match(app,/async function loadIndependentMedicalListSnapshot/);
 assert.match(app,/async function fetchIndependentMedicalDetail/);
 assert.match(app,/serial!==medicalListSerial/);
});
