import {forkById} from '../src/forks.mjs';
import {isCommit, sourceApproved} from '../src/source-versions.mjs';

export function reviewedSources(value = '') {
  const entries = [];
  for (const pair of String(value).split(',')) {
    const [framework, commit, extra] = pair.trim().toLowerCase().split(':');
    if (extra !== undefined || !Object.hasOwn(forkById, framework) || !forkById[framework].customBuild || !isCommit(commit)) continue;
    if (!sourceApproved(framework, commit, entries)) entries.push({ framework, commit });
  }
  return entries;
}
