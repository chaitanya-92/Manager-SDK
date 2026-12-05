const catalog = [
  { id: 'kernelsu', name: 'KernelSU', repository: 'tiann/KernelSU', branch: 'main', description: 'Official upstream framework', customBuild: true },
  { id: 'next', name: 'KernelSU Next', repository: 'KernelSU-Next/KernelSU-Next', branch: 'dev', description: 'Independent upstream framework', customBuild: true, applicationId: 'com.rifsxd.ksunext' },
  { id: 'kowsu', name: 'KowSU', repository: 'KOWX712/KernelSU', branch: 'master', description: 'Community fork by KOWX712', customBuild: false }
];

export const forks = Object.freeze(catalog.map(Object.freeze));
export const forkById = Object.freeze(Object.fromEntries(forks.map(fork => [fork.id, fork])));
export const frameworks = Object.freeze(Object.fromEntries(forks.map(fork => [fork.id, 'https://github.com/' + fork.repository])));

export function getFork(id) {
  if (!Object.hasOwn(forkById, id)) throw new Error('Unsupported framework');
  return forkById[id];
}

export function buildAvailability(id, worker) {
  const fork = getFork(id);
  if (!fork.customBuild) return { ready: false, reason: 'Upstream releases and project manifests are supported; the native build adapter is not verified.' };
  if (worker?.frameworks && !worker.frameworks[id]?.ready) return { ready: false, reason: 'Selected framework is missing build prerequisites. See worker diagnostics.' };
  if (!worker?.ready) return { ready: false, reason: worker?.reason || 'Android build worker unavailable.' };
  return { ready: true, reason: 'Worker available; device compatibility remains unverified.' };
}
