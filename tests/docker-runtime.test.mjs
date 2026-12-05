import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('hosted Docker runtime includes the full relative import graph',()=>{
  const docker=readFileSync(new URL('../Dockerfile',import.meta.url),'utf8');
  const stage=docker.split('FROM node:22-bookworm-slim').at(-1);
  const seen=new Set();
  function visit(path){
    if(seen.has(path))return;
    seen.add(path);
    assert.ok(stage.includes('/app/'+path),'Missing runtime module in Dockerfile: '+path);
    const url=new URL('../'+path,import.meta.url);
    const source=readFileSync(url,'utf8');
    for(const match of source.matchAll(/(?:from\s*|import\s*)['"](\.{1,2}\/[^'"]+)['"]/g)){
      const relative=new URL(match[1],url).href.slice(new URL('../',import.meta.url).href.length);
      visit(relative);
    }
  }
  visit('worker/hosted-start.mjs');
  assert.ok(stage.includes("await import('./worker/hosted-start.mjs')"));
});
