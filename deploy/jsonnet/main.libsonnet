// craftlab-web's Kubernetes objects, as a dependency-free jsonnet library: a
// Deployment and a Service, and with pipeline.enabled the content pipeline's
// CronJob. No Namespace, Secret, RBAC or route.
//
//   local craftlab = import 'github.com/derfred/craftlab/deploy/jsonnet/main.libsonnet';
//   craftlab.objects(craftlab.config { contentUrl: 'https://…' })

local pipelineJob(cfg, meta) = (
  local p = cfg.pipeline;
  assert p.s3Secret != null : 'craftlab: pipeline.enabled needs pipeline.s3Secret, the bucket credentials';
  local name = cfg.name + '-pipeline';
  local labels = { 'app.kubernetes.io/name': name };
  local args = ['--solidcraft', p.solidcraft, '--work', '/work/run', '--report']
               + (if p.publish then ['--publish'] else [])
               + (if p.mvp then ['--mvp'] else []);
  {
    apiVersion: 'batch/v1',
    kind: 'CronJob',
    metadata: meta(name) { labels: labels },
    spec: {
      schedule: p.schedule,
      timeZone: 'Etc/UTC',
      // One run at a time; a missed run is not caught up (the next one takes the newer release).
      concurrencyPolicy: 'Forbid',
      startingDeadlineSeconds: 3600,
      successfulJobsHistoryLimit: 3,
      failedJobsHistoryLimit: 3,
      jobTemplate: {
        metadata: { labels: labels },
        spec: {
          // A failed run is reported, not retried: the next day's run starts afresh.
          backoffLimit: 0,
          activeDeadlineSeconds: p.deadlineSeconds,
          ttlSecondsAfterFinished: 7 * 86400,
          template: {
            metadata: { labels: labels },
            spec: {
              restartPolicy: 'Never',
              securityContext: {
                runAsNonRoot: true,
                runAsUser: 1000,  // the image's node user
                runAsGroup: 1000,
                fsGroup: 1000,
                seccompProfile: { type: 'RuntimeDefault' },
              },
              containers: [{
                name: 'pipeline',
                image: p.image,
                args: args,
                env: [
                  { name: 'CRAFTLAB_REF', value: p.ref },
                  { name: 'CRAFTLAB_CHECKOUT', value: '/work/craftlab' },
                  { name: 'CRAFTLAB_CACHE', value: '/work/cache' },
                  { name: 'CRAFTLAB_S3_DIR', value: '/etc/craftlab/s3' },
                  { name: 'HOME', value: '/work/home' },
                  { name: 'TMPDIR', value: '/work/tmp' },
                ],
                // TMPDIR must exist before node starts.
                command: ['bash', '-c', 'mkdir -p /work/home /work/tmp && exec craftlab-pipeline "$@"', 'craftlab-pipeline'],
                resources: p.resources,
                securityContext: {
                  allowPrivilegeEscalation: false,
                  capabilities: { drop: ['ALL'] },
                },
                volumeMounts: [
                  { name: 'work', mountPath: '/work' },
                  { name: 's3', mountPath: '/etc/craftlab/s3', readOnly: true },
                ],
              }],
              volumes: [
                { name: 'work', emptyDir: { sizeLimit: p.workSize } },
                { name: 's3', secret: { secretName: p.s3Secret } },
              ],
            },
          },
        },
      },
    },
  }
);

{
  config:: import 'config.libsonnet',

  objects(cfg):: (
    assert cfg.contentUrl != null : 'craftlab: set contentUrl, where the lessons are published';
    local labels = { 'app.kubernetes.io/name': cfg.name };
    local meta(name) = { name: name, namespace: cfg.namespace, labels: labels };
    local settings =
      { CRAFTLAB_CONTENT_URL: cfg.contentUrl, CRAFTLAB_CACHE_DIR: '/cache' }
      + (if cfg.downloadsUrl == null then {} else { CRAFTLAB_DOWNLOADS_URL: cfg.downloadsUrl })
      + cfg.env;
    [
      {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: meta(cfg.name) { labels+: { 'app.kubernetes.io/version': cfg.version } },
        spec: {
          replicas: 1,
          // Nothing is kept in the pod: a new one takes over once it answers.
          strategy: { type: 'RollingUpdate', rollingUpdate: { maxSurge: 1, maxUnavailable: 0 } },
          minReadySeconds: 10,
          progressDeadlineSeconds: 300,
          selector: { matchLabels: labels },
          template: {
            metadata: { labels: labels },
            spec: {
              securityContext: {
                runAsNonRoot: true,
                runAsUser: 65532,  // the image's nonroot user
                runAsGroup: 65532,
                fsGroup: 65532,
                seccompProfile: { type: 'RuntimeDefault' },
              },
              containers: [{
                name: 'web',
                image: cfg.image,
                ports: [{ name: 'http', containerPort: 8080, protocol: 'TCP' }],
                env: [{ name: k, value: settings[k] } for k in std.objectFields(settings)],
                readinessProbe: { httpGet: { path: '/healthz', port: 'http' }, periodSeconds: 10 },
                livenessProbe: { httpGet: { path: '/healthz', port: 'http' }, initialDelaySeconds: 5, periodSeconds: 30 },
                resources: cfg.resources,
                securityContext: {
                  allowPrivilegeEscalation: false,
                  readOnlyRootFilesystem: true,
                  capabilities: { drop: ['ALL'] },
                },
                volumeMounts: [{ name: 'cache', mountPath: '/cache' }],
              }],
              volumes: [{ name: 'cache', emptyDir: { sizeLimit: cfg.cacheSize } }],
            },
          },
        },
      },
      {
        apiVersion: 'v1',
        kind: 'Service',
        metadata: meta(cfg.name),
        spec: {
          type: 'ClusterIP',
          selector: labels,
          ports: [{ name: 'http', port: 80, targetPort: 'http', protocol: 'TCP' }],
        },
      },
    ] + (if cfg.pipeline.enabled then [pipelineJob(cfg, meta)] else [])
  ),
}
