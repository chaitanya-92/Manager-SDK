import {getFork} from './forks.mjs';

export const isCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);

export function approvedVersions(framework, entries = []) {
  getFork(framework);
  return [...new Set((Array.isArray(entries) ? entries : [])
    .filter(entry => entry?.framework === framework && isCommit(entry.commit))
    .map(entry => entry.commit.toLowerCase()))];
}

export function sourceApproved(framework, commit, entries) {
  return isCommit(commit) && approvedVersions(framework, entries).includes(commit.toLowerCase());
}

export async function resolveLatestSource(framework, signal, request = fetch) {
  const repo = getFork(framework).repository;
  const base = 'https://api.github.com/repos/' + repo;
  const read = async path => {
    const response = await request(base + path, { signal, headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) throw new Error('Upstream lookup failed (HTTP ' + response.status + ')');
    return response.json();
  };
  const release = await read('/releases/latest');
  const tag = release.tag_name;
  if (typeof tag !== 'string' || !tag || tag.length > 200 || release.draft || release.prerelease) throw new Error('No stable upstream release found.');
  const encodedTag = tag.split('/').map(encodeURIComponent).join('/');
  if (tag.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('Invalid upstream tag.');
  let object = (await read('/git/ref/tags/' + encodedTag)).object;
  for (let depth = 0; depth < 5 && object?.type === 'tag'; depth++) {
    if (!isCommit(object.sha)) throw new Error('Invalid upstream tag object.');
    object = (await read('/git/tags/' + object.sha)).object;
  }
  if (object?.type !== 'commit' || !isCommit(object.sha)) throw new Error('Release tag did not resolve to a commit.');
  return { tag, commit: object.sha.toLowerCase() };
}
