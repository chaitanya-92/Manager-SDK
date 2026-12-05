import {forkById} from '../src/forks.mjs';
import {isCommit, sourceApproved, approvedVersions, resolveLatestSource} from '../src/source-versions.mjs';

export function reviewedSources(value = '') {
  const entries = [];
  for (const pair of String(value).split(',')) {
    const [framework, commit, extra] = pair.trim().toLowerCase().split(':');
    if (extra !== undefined || !Object.hasOwn(forkById, framework) || !forkById[framework].customBuild || !isCommit(commit)) continue;
    if (!sourceApproved(framework, commit, entries)) entries.push({ framework, commit });
  }
  return entries;
}

/** Resolve current stable release once per request; never substitute an older approved revision. */
export async function latestReviewedConfig(config, entries, resolve = resolveLatestSource) {
  const framework = config.framework;
  if (!approvedVersions(framework, entries).length) throw new Error('No approved build source is configured for this framework.');
  const source = await resolve(framework, AbortSignal.timeout(15000));
  if (!sourceApproved(framework, source.commit, entries)) throw new Error('The latest stable upstream release has not been approved for compilation. Update the worker source catalog after review.');
  return {...config,commit:source.commit};
}
