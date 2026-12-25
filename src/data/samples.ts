export interface JsonSample {
  id: string;
  label: string;
  filename: string;
  content: string;
}

export const JSON_SAMPLES: JsonSample[] = [
  {
    id: 'staging-config',
    label: 'Staging Config',
    filename: 'staging-config.json',
    content: JSON.stringify(
      {
        service: 'billing-gateway',
        environment: 'staging',
        version: '2.4.1',
        container: {
          image: 'registry.example.com/billing-gateway:2.4.1',
          port: 8080,
          replicas: 2,
          healthcheck: {
            path: '/healthz',
            intervalSeconds: 30,
            timeoutSeconds: 3,
          },
        },
        features: {
          enableWebhooks: true,
          strictSchemaValidation: true,
          maintenanceMode: false,
          deprecatedEndpoint: null,
        },
        allowedOrigins: [
          'https://staging.example.com',
          'https://preview.example.com',
        ],
        rateLimits: {
          requestsPerMinute: 120,
          burst: 30,
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'api-response',
    label: 'API Response',
    filename: 'users-response.json',
    content: JSON.stringify(
      {
        status: 'ok',
        page: 1,
        perPage: 3,
        total: 48,
        data: [
          {
            id: 'usr_1042',
            name: 'Hannah Lindstrom',
            role: 'admin',
            active: true,
            lastLogin: '2026-12-23T18:42:10Z',
          },
          {
            id: 'usr_1043',
            name: 'Daniel Okafor',
            role: 'developer',
            active: true,
            lastLogin: '2026-12-24T04:15:02Z',
          },
          {
            id: 'usr_1044',
            name: 'Mei-Ling Zhou',
            role: 'viewer',
            active: false,
            lastLogin: null,
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'package-manifest',
    label: 'Package Manifest',
    filename: 'package.json',
    content: JSON.stringify(
      {
        name: 'edge-router',
        private: true,
        type: 'module',
        scripts: {
          dev: 'vite --port=3000',
          build: 'vite build',
          preview: 'vite preview --port=8080',
          test: 'tsx --test src/**/*.test.ts',
        },
        dependencies: {
          react: '^19.0.1',
          'react-dom': '^19.0.1',
        },
        engines: {
          node: '>=22.0.0',
        },
      },
      null,
      2,
    ),
  },
];
