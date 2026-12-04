export const APP_RELEASE = Object.freeze({
 id: '2026-12-shared-plans-v1', trainingRevision: 3,
 publishedAt: '2026-12-04T00:00:00Z',
 title: 'App update and new training',
 body: 'Plan With Friends is here. Share an outing shortlist, vote together, and choose your plan. See the updated training.',
 url: '/training?updates=1'
});
export function releaseEligible(settings, delivered, now = Date.now()) {
 return settings.appUpdates !== false && now >= Date.parse(APP_RELEASE.publishedAt) && now < Date.parse(APP_RELEASE.publishedAt) + 30 * 864e5 && !delivered.has('app-update|' + APP_RELEASE.id);
}
