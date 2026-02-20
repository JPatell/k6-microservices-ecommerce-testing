/**
 * Performance Thresholds & SLAs
 * Based on Google SRE practices
 */

// Per-service SLOs (Service Level Objectives)
export const serviceSLOs = {
  frontend: {
    latency_p50: 100,
    latency_p95: 300,
    latency_p99: 500,
    errorRate: 0.01,
  },
  productcatalog: {
    latency_p50: 50,
    latency_p95: 150,
    latency_p99: 300,
    errorRate: 0.001,
  },
  cart: {
    latency_p50: 50,
    latency_p95: 200,
    latency_p99: 400,
    errorRate: 0.001,
  },
  checkout: {
    latency_p50: 200,
    latency_p95: 800,
    latency_p99: 1500,
    errorRate: 0.01,
  },
  currency: {
    latency_p50: 20,
    latency_p95: 50,
    latency_p99: 100,
    errorRate: 0.0001,
  },
  shipping: {
    latency_p50: 50,
    latency_p95: 150,
    latency_p99: 300,
    errorRate: 0.001,
  },
  payment: {
    latency_p50: 100,
    latency_p95: 300,
    latency_p99: 500,
    errorRate: 0.001,
  },
  recommendation: {
    latency_p50: 100,
    latency_p95: 300,
    latency_p99: 500,
    errorRate: 0.01,
  },
  ad: {
    latency_p50: 50,
    latency_p95: 150,
    latency_p99: 300,
    errorRate: 0.05, // Ads can fail gracefully
  },
  email: {
    latency_p50: 200,
    latency_p95: 500,
    latency_p99: 1000,
    errorRate: 0.01,
  },
};

// Test type thresholds
export const thresholds = {
  // Health checks
  health: {
    'checks': ['rate>0.99'],
    'http_req_failed': ['rate<0.01'],
  },

  // Functional flow tests
  flows: {
    'checks': ['rate>0.95'],
    'http_req_failed': ['rate<0.05'],
    'http_req_duration': ['p(95)<2000'],
    'flow_browse_duration': ['p(95)<1000'],
    'flow_cart_duration': ['p(95)<1500'],
    'flow_checkout_duration': ['p(95)<3000'],
  },

  // Load test
  load: {
    'http_req_duration': ['p(95)<500', 'p(99)<1000'],
    'http_req_failed': ['rate<0.05'],
    'http_reqs': ['rate>50'],
    'checks': ['rate>0.95'],
  },

  // Stress test
  stress: {
    'http_req_duration': ['p(95)<2000'],
    'http_req_failed': ['rate<0.15'],
  },

  // Spike test
  spike: {
    'http_req_duration': ['p(95)<3000'],
    'http_req_failed': ['rate<0.20'],
  },

  // Soak test
  soak: {
    'http_req_duration': ['p(95)<600'],
    'http_req_failed': ['rate<0.02'],
  },
};

// E2E transaction SLAs
export const transactionSLAs = {
  browse_to_product: {
    maxDuration: 1000,
    successRate: 0.99,
  },
  add_to_cart: {
    maxDuration: 1500,
    successRate: 0.99,
  },
  full_checkout: {
    maxDuration: 5000,
    successRate: 0.95,
  },
  view_recommendations: {
    maxDuration: 500,
    successRate: 0.90, // Can fail gracefully
  },
};
