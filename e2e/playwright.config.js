const {defineConfig,devices}=require('@playwright/test');
const path=require('node:path');
require('dotenv').config({path:path.resolve(__dirname,'.env')});
const {guardTarget}=require('./config/target');
module.exports=defineConfig({
 testDir:'./tests',timeout:85000,expect:{timeout:12000},fullyParallel:false,forbidOnly:true,
 retries:0,workers:1,
 reporter:[['list'],['html',{open:'never',outputFolder:'playwright-report'}],['json',{outputFile:'test-results/results.json'}]],
 use:{baseURL:guardTarget(),trace:process.env.CI?'off':'retain-on-failure',screenshot:'only-on-failure',video:process.env.CI?'off':'retain-on-failure',
   actionTimeout:12000,navigationTimeout:25000,serviceWorkers:'block'},
 projects:[
   {name:'desktop',use:{...devices['Desktop Chrome']}},
   {name:'mobile-chrome',use:{...devices['Pixel 7']}},
   {name:'mobile-safari',use:{...devices['iPhone 13']}}
 ]
});
