// craftlab-web's Kubernetes objects, as a dependency-free jsonnet library: a
// Deployment and a Service. No Namespace, Secret, RBAC or route.
//
//   local craftlab = import 'github.com/derfred/craftlab/deploy/jsonnet/main.libsonnet';
//   craftlab.objects(craftlab.config { contentUrl: 'https://…' })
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
    ]
  ),
}
