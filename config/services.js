/**
 * Google Online Boutique - Service Registry
 * https://github.com/GoogleCloudPlatform/microservices-demo
 * 
 * This configuration maps all 11 microservices in the Online Boutique architecture.
 * Default ports are for local Docker Compose deployment.
 */

const BASE_HOST = __ENV.BASE_HOST || 'localhost';

export const services = {
  // Frontend - Main entry point (Go)
  frontend: {
    name: 'Frontend',
    host: __ENV.FRONTEND_HOST || BASE_HOST,
    httpPort: __ENV.FRONTEND_PORT || 8080,
    baseUrl: `http://${__ENV.FRONTEND_HOST || BASE_HOST}:${__ENV.FRONTEND_PORT || 8080}`,
    healthEndpoint: '/_healthz',
    language: 'Go',
    dependencies: ['productcatalog', 'cart', 'currency', 'shipping', 'checkout', 'recommendation', 'ad'],
  },

  // Product Catalog Service (Go)
  productcatalog: {
    name: 'Product Catalog',
    host: __ENV.PRODUCT_CATALOG_HOST || BASE_HOST,
    grpcPort: __ENV.PRODUCT_CATALOG_PORT || 3550,
    grpcAddress: `${__ENV.PRODUCT_CATALOG_HOST || BASE_HOST}:${__ENV.PRODUCT_CATALOG_PORT || 3550}`,
    language: 'Go',
    dependencies: [],
  },

  // Cart Service (C#)
  cart: {
    name: 'Cart',
    host: __ENV.CART_HOST || BASE_HOST,
    grpcPort: __ENV.CART_PORT || 7070,
    grpcAddress: `${__ENV.CART_HOST || BASE_HOST}:${__ENV.CART_PORT || 7070}`,
    language: 'C#',
    dependencies: ['redis'],
  },

  // Currency Service (C++)
  currency: {
    name: 'Currency',
    host: __ENV.CURRENCY_HOST || BASE_HOST,
    grpcPort: __ENV.CURRENCY_PORT || 7000,
    grpcAddress: `${__ENV.CURRENCY_HOST || BASE_HOST}:${__ENV.CURRENCY_PORT || 7000}`,
    language: 'C++',
    dependencies: [],
  },

  // Payment Service (Node.js)
  payment: {
    name: 'Payment',
    host: __ENV.PAYMENT_HOST || BASE_HOST,
    grpcPort: __ENV.PAYMENT_PORT || 50051,
    grpcAddress: `${__ENV.PAYMENT_HOST || BASE_HOST}:${__ENV.PAYMENT_PORT || 50051}`,
    language: 'Node.js',
    dependencies: [],
  },

  // Shipping Service (Go)
  shipping: {
    name: 'Shipping',
    host: __ENV.SHIPPING_HOST || BASE_HOST,
    grpcPort: __ENV.SHIPPING_PORT || 50051,
    grpcAddress: `${__ENV.SHIPPING_HOST || BASE_HOST}:${__ENV.SHIPPING_PORT || 50051}`,
    language: 'Go',
    dependencies: [],
  },

  // Email Service (Python)
  email: {
    name: 'Email',
    host: __ENV.EMAIL_HOST || BASE_HOST,
    grpcPort: __ENV.EMAIL_PORT || 5000,
    grpcAddress: `${__ENV.EMAIL_HOST || BASE_HOST}:${__ENV.EMAIL_PORT || 5000}`,
    language: 'Python',
    dependencies: [],
  },

  // Checkout Service (Go) - Orchestrator
  checkout: {
    name: 'Checkout',
    host: __ENV.CHECKOUT_HOST || BASE_HOST,
    grpcPort: __ENV.CHECKOUT_PORT || 5050,
    grpcAddress: `${__ENV.CHECKOUT_HOST || BASE_HOST}:${__ENV.CHECKOUT_PORT || 5050}`,
    language: 'Go',
    dependencies: ['productcatalog', 'cart', 'currency', 'shipping', 'payment', 'email'],
  },

  // Recommendation Service (Python)
  recommendation: {
    name: 'Recommendation',
    host: __ENV.RECOMMENDATION_HOST || BASE_HOST,
    grpcPort: __ENV.RECOMMENDATION_PORT || 8080,
    grpcAddress: `${__ENV.RECOMMENDATION_HOST || BASE_HOST}:${__ENV.RECOMMENDATION_PORT || 8080}`,
    language: 'Python',
    dependencies: ['productcatalog'],
  },

  // Ad Service (Java)
  ad: {
    name: 'Ad',
    host: __ENV.AD_HOST || BASE_HOST,
    grpcPort: __ENV.AD_PORT || 9555,
    grpcAddress: `${__ENV.AD_HOST || BASE_HOST}:${__ENV.AD_PORT || 9555}`,
    language: 'Java',
    dependencies: [],
  },

  // Redis (Cart storage)
  redis: {
    name: 'Redis',
    host: __ENV.REDIS_HOST || BASE_HOST,
    port: __ENV.REDIS_PORT || 6379,
    address: `${__ENV.REDIS_HOST || BASE_HOST}:${__ENV.REDIS_PORT || 6379}`,
    language: 'Redis',
    dependencies: [],
  },
};

// Service groups for targeted testing
export const serviceGroups = {
  core: ['frontend', 'productcatalog', 'cart', 'checkout'],
  checkout: ['cart', 'checkout', 'payment', 'shipping', 'email', 'currency'],
  catalog: ['productcatalog', 'recommendation', 'ad'],
  all: Object.keys(services).filter(s => s !== 'redis'),
};

// Get frontend URL
export function getFrontendUrl() {
  return services.frontend.baseUrl;
}

// Get service by name
export function getService(serviceName) {
  return services[serviceName];
}
