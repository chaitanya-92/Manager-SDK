import test from 'node:test';
import assert from 'node:assert/strict';
import {forks,getFork,frameworks,buildAvailability} from '../src/forks.mjs';
import {manifest} from '../src/model.mjs';
import {normalizeRelease,releaseEndpoint} from '../src/releases.mjs';
import {validateBuild} from '../worker/factory.mjs';

const config={framework:'kowsu',name:'Lab Manager',package:'com.example.manager',commit:'a'.repeat(40)};

test('catalog has unique IDs and trusted upstream links',()=>{
  assert.equal(new Set(forks.map(f=>f.id)).size,3);
  assert.equal(frameworks.kowsu,'https://github.com/KOWX712/KernelSU');
  assert.throws(()=>getFork('constructor'));
});

test('KowSU manifests and hypothetical stable release metadata work without claiming a native build',()=>{
  assert.equal(manifest(config).verified.root,false);
  assert.equal(releaseEndpoint('kowsu'),'https://api.github.com/repos/KOWX712/KernelSU/releases/latest');
  const url='https://github.com/KOWX712/KernelSU/releases/download/v1/manager.apk';
  assert.equal(normalizeRelease({tag_name:'v1',assets:[{name:'manager.apk',browser_download_url:url},{name:'other.apk',browser_download_url:'https://example.com/other.apk'}]},'kowsu').assets.length,1);
});

test('unsupported native adapters fail closed even with a ready worker',()=>{
  assert.equal(buildAvailability('kowsu',{ready:true}).ready,false);
  assert.match(validateBuild(config).join(' '),/not verified/);
  assert.equal(buildAvailability('kernelsu',{ready:false}).ready,false);
  assert.equal(buildAvailability('kernelsu',{ready:true}).ready,true);
});
