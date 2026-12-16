// The content bucket, through curl's SigV4 signing (no SDK). Credentials come from a folder with
// one file per value, $CRAFTLAB_S3_DIR by default: access-key-id, secret-access-key, endpoint,
// region, bucket. The endpoint is the S3 API (path-style), e.g. Garage's in-cluster one.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** The bucket, or null when no credentials are configured. */
export function bucketFrom(dir = process.env.CRAFTLAB_S3_DIR) {
  if (!dir) return null;
  const v = (k) => fs.readFileSync(path.join(dir, k), 'utf8').trim();
  const c = { key: v('access-key-id'), secret: v('secret-access-key'), endpoint: v('endpoint').replace(/\/$/, ''), region: v('region'), bucket: v('bucket') };
  const url = (key) => `${c.endpoint}/${c.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const curl = (key, extra, out = '/dev/null') => spawnSync('curl', ['-sS', '-o', out, '-w', '%{http_code}',
    '--aws-sigv4', `aws:amz:${c.region}:s3`, '--user', `${c.key}:${c.secret}`,
    // Garage refuses a signed request without it (400), HEAD included.
    '-H', 'x-amz-content-sha256: UNSIGNED-PAYLOAD', ...extra, url(key)], { encoding: 'utf8' });
  return {
    bucket: c.bucket,
    exists(key) {
      const code = curl(key, ['-I']).stdout.trim();
      if (code !== '200' && code !== '404') throw new Error(`HEAD ${key}: HTTP ${code}`);
      return code === '200';
    },
    put(key, file, type, cache) {
      const r = curl(key, ['-T', file, '-H', `Content-Type: ${type}`, '-H', `Cache-Control: ${cache}`]);
      if (r.stdout.trim() !== '200') throw new Error(`PUT ${key}: HTTP ${r.stdout.trim()} ${r.stderr.trim()}`);
    },
    /** Downloads `key` to `file`; false when it doesn't exist. */
    get(key, file) {
      const r = curl(key, [], file);
      const code = r.stdout.trim();
      if (code === '200') return true;
      fs.rmSync(file, { force: true });
      if (code === '404') return false;
      throw new Error(`GET ${key}: HTTP ${code} ${r.stderr.trim()}`);
    },
  };
}

/** Like bucketFrom, but exits with `why` when there are no credentials. */
export function requireBucket(why) {
  const b = bucketFrom();
  if (!b) {
    console.error(`${why} needs CRAFTLAB_S3_DIR (access-key-id, secret-access-key, endpoint, region, bucket)`);
    process.exit(2);
  }
  return b;
}
