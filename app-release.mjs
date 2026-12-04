export const APP_RELEASE = Object.freeze({
 id: '2026-12-discovery-feed-v1', trainingRevision: 4,
 publishedAt: '2026-12-04T00:00:00Z',
 title: 'App update and new training',
 body: 'Local Discovery is here. Explore spotlights, videos, and fresh listing cards, then save ideas for your next outing. New training is available.',
 url: '/training?updates=1'
});
export function releaseEligible(settings, delivered, now = Date.now()) {
 return settings.appUpdates !== false && now >= Date.parse(APP_RELEASE.publishedAt) && now < Date.parse(APP_RELEASE.publishedAt) + 30 * 864e5 && !delivered.has('app-update|' + APP_RELEASE.id);
}
