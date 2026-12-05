import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedVersions, sourceApproved, resolveLatestSource} from '../src/source-versions.mjs';
import {reviewedSources,latestReviewedConfig} from '../worker/reviewed-sources.mjs';

const a='a'.repeat(40),b='b'.repeat(40);
test('owner catalog is ordered, deduplicated and excludes unsupported adapters',()=>{
 const entries=reviewedSources('next:'+b+',kernelsu:'+a+',kernelsu:'+a+',kowsu:'+b+',unknown:'+a+',kernelsu:main');
 assert.deepEqual(approvedVersions('kernelsu',entries),[a]);
 assert.equal(sourceApproved('next',b,entries),true);
 assert.equal(sourceApproved('kowsu',b,entries),false);
 assert.equal(sourceApproved('kernelsu',b,entries),false);
});
test('resolve exact annotated release tag without using target branch or marking reviewed',async()=>{
 const replies=[{tag_name:'v1',target_commitish:'main'},{object:{type:'tag',sha:a}},{object:{type:'commit',sha:b}}];
 const urls=[];
 const result=await resolveLatestSource('kowsu',undefined,async url=>{urls.push(url);return new Response(JSON.stringify(replies.shift()));});
 assert.deepEqual(result,{tag:'v1',commit:b});
 assert.deepEqual(urls.map(url=>url.replace('https://api.github.com/repos/KOWX712/KernelSU','')),['/releases/latest','/git/ref/tags/v1','/git/tags/'+a]);
 assert.equal(sourceApproved('kowsu',result.commit,[]),false);
});
test('reject bad release tag and malformed object',async()=>{
 await assert.rejects(resolveLatestSource('kernelsu',undefined,async()=>new Response(JSON.stringify({tag_name:'../main'}))),/Invalid upstream tag/);
 const data=[{tag_name:'v2'},{object:{type:'tree',sha:a}}];
 await assert.rejects(resolveLatestSource('kernelsu',undefined,async()=>new Response(JSON.stringify(data.shift()))),/did not resolve/);
});

test('latest-only builds resolve current stable source and ignore a supplied stale commit',async()=>{
 const entries=reviewedSources('kernelsu:'+a+',kernelsu:'+b);
 const c=await latestReviewedConfig({framework:'kernelsu',commit:a,name:'Demo'},entries,async()=>({tag:'v2',commit:b}));
 assert.equal(c.commit,b);
 assert.equal(c.name,'Demo');
});
test('latest-only builds do not fall back to older approved source or accept a new unapproved release',async()=>{
 const entries=reviewedSources('kernelsu:'+a);
 await assert.rejects(latestReviewedConfig({framework:'kernelsu',commit:a},entries,async()=>({tag:'v2',commit:b})),/latest stable upstream release has not been approved/);
 await assert.rejects(latestReviewedConfig({framework:'kowsu'},entries,async()=>{throw Error('must not call upstream');}),/No approved build source/);
});
