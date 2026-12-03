// Saved experiences remain account-scoped and use the existing deletion lifecycle.
export function bucketFields(saved) {
  return { bucket: typeof saved.bucket === 'string' && saved.bucket.trim() ? saved.bucket : 'My Bucket List', completed_at: typeof saved.completed_at === 'string' ? saved.completed_at : null };
}
export function bucketMatches(item, bucket, status) {
  const fields = bucketFields(item);
  return (!bucket || fields.bucket === bucket) && (status === 'all' || (status === 'completed' ? !!fields.completed_at : !fields.completed_at));
}
export function validateBucketUpdate(body, now = new Date()) {
  if (typeof body.bucket !== 'string' || !body.bucket.trim() || body.bucket.trim().length > 60 || /[\x00-\x1f\x7f]/.test(body.bucket)) return { error: 'List names must contain 1 to 60 characters without control characters.' };
  if (typeof body.completed !== 'boolean') return { error: 'Choose whether this experience is completed.' };
  return { bucket: body.bucket.trim(), completed_at: body.completed ? now.toISOString() : null };
}
