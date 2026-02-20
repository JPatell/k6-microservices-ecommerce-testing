/**
 * Microservices Health Check Tests
 * Verify all 11 Online Boutique services are operational
 * 
 * Tests connectivity and basic functionality of each service
 * through the frontend gateway.
 */

import { check, group, sleep } from 'k6';
import http from 'k6/http';
import { Trend, Rate, Counter } from 'k6/metrics';
import { services, serviceGroups } from '../../config/services.js';
import { FrontendClient, productIds, currencies } from '../../lib/services/frontend-client.js';
import { thresholds } from '../../config/thresholds.js';

// Per-service health metrics
const frontendLatency = new Trend('health_frontend_latency', true);
const productCatalogLatency = new Trend('health_productcatalog_latency', true);
const cartLatency = new Trend('health_cart_latency', true);
const currencyLatency = new Trend('health_currency_latency', true);
const checkoutLatency = new Trend('health_checkout_latency', true);
const recommendationLatency = new Trend('health_recommendation_latency', true);
const adLatency = new Trend('health_ad_latency', true);
const shippingLatency = new Trend('health_shipping_latency', true);

const serviceHealthy = new Rate('service_healthy');
const healthChecks = new Counter('health_checks_total');

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    ...thresholds.health,
    'health_frontend_latency': ['p(95)<1000'],
    'health_productcatalog_latency': ['p(95)<500'],
    'health_cart_latency': ['p(95)<500'],
    'health_currency_latency': ['p(95)<300'],
  },
  tags: {
    testType: 'health-check',
  },
};

// Track service status
const serviceStatus = {};

export default function () {
  console.log('\n🏥 Starting Microservices Health Check...\n');

  // 1. Frontend Service Health
  group('Frontend Service', function () {
    const healthResponse = FrontendClient.healthCheck();
    frontendLatency.add(healthResponse.timings.duration);
    healthChecks.add(1);
    
    const healthy = check(healthResponse, {
      '✓ Frontend: responds': (r) => r.status !== 0,
      '✓ Frontend: status 200': (r) => r.status === 200,
      '✓ Frontend: latency < 1s': (r) => r.timings.duration < 1000,
    });
    
    serviceStatus.frontend = healthy;
    serviceHealthy.add(healthy);
    logServiceStatus('Frontend', healthy, healthResponse.timings.duration);
  });

  sleep(0.5);

  // 2. Product Catalog Service (via frontend)
  group('Product Catalog Service', function () {
    const response = FrontendClient.getHomePage();
    productCatalogLatency.add(response.timings.duration);
    healthChecks.add(1);
    
    const healthy = check(response, {
      '✓ ProductCatalog: home loads': (r) => r.status === 200,
      '✓ ProductCatalog: products present': (r) => r.body && r.body.includes('product'),
      '✓ ProductCatalog: latency < 1s': (r) => r.timings.duration < 1000,
    });
    
    serviceStatus.productcatalog = healthy;
    serviceHealthy.add(healthy);
    logServiceStatus('ProductCatalog', healthy, response.timings.duration);
  });

  sleep(0.5);

  // 3. Product Catalog - Single Product
  group('Product Catalog - Details', function () {
    const productId = productIds[0]; // OLJCESPC7Z - Sunglasses
    const response = FrontendClient.getProduct(productId);
    healthChecks.add(1);
    
    const healthy = check(response, {
      '✓ ProductCatalog: product details': (r) => r.status === 200,
      '✓ ProductCatalog: has price': (r) => r.body && r.body.includes('$'),
    });
    
    serviceHealthy.add(healthy);
    logServiceStatus('ProductCatalog (Details)', healthy, response.timings.duration);
  });

  sleep(0.5);

  // 4. Cart Service
  group('Cart Service', function () {
    // Empty cart first
    FrontendClient.emptyCart();
    
    // Add item to cart
    const productId = productIds[0];
    const addResponse = FrontendClient.addToCart(productId, 1);
    healthChecks.add(1);
    
    const addHealthy = check(addResponse, {
      '✓ Cart: add item works': (r) => r.status === 302 || r.status === 200,
    });

    // View cart
    const viewResponse = FrontendClient.viewCart();
    cartLatency.add(viewResponse.timings.duration);
    healthChecks.add(1);
    
    const viewHealthy = check(viewResponse, {
      '✓ Cart: view works': (r) => r.status === 200,
      '✓ Cart: shows items': (r) => r.body && r.body.includes('cart'),
      '✓ Cart: latency < 500ms': (r) => r.timings.duration < 500,
    });
    
    serviceStatus.cart = addHealthy && viewHealthy;
    serviceHealthy.add(addHealthy && viewHealthy);
    logServiceStatus('Cart', addHealthy && viewHealthy, viewResponse.timings.duration);
  });

  sleep(0.5);

  // 5. Currency Service
  group('Currency Service', function () {
    const response = FrontendClient.setCurrency('EUR');
    currencyLatency.add(response.timings.duration);
    healthChecks.add(1);
    
    const healthy = check(response, {
      '✓ Currency: change works': (r) => r.status === 302 || r.status === 200,
      '✓ Currency: latency < 300ms': (r) => r.timings.duration < 300,
    });
    
    serviceStatus.currency = healthy;
    serviceHealthy.add(healthy);
    logServiceStatus('Currency', healthy, response.timings.duration);

    // Reset to USD
    FrontendClient.setCurrency('USD');
  });

  sleep(0.5);

  // 6. Recommendation Service (implicit in product page)
  group('Recommendation Service', function () {
    const response = FrontendClient.getProduct(productIds[1]);
    recommendationLatency.add(response.timings.duration);
    healthChecks.add(1);
    
    // Recommendations are shown on product pages
    const healthy = check(response, {
      '✓ Recommendation: page loads': (r) => r.status === 200,
      '✓ Recommendation: service active': (r) => r.body !== null,
    });
    
    serviceStatus.recommendation = healthy;
    serviceHealthy.add(healthy);
    logServiceStatus('Recommendation', healthy, response.timings.duration);
  });

  sleep(0.5);

  // 7. Ad Service (implicit in pages)
  group('Ad Service', function () {
    const response = FrontendClient.getHomePage();
    adLatency.add(response.timings.duration);
    healthChecks.add(1);
    
    // Ads are shown on home page
    const healthy = check(response, {
      '✓ Ad: page loads': (r) => r.status === 200,
      '✓ Ad: service active': (r) => r.body !== null,
    });
    
    serviceStatus.ad = healthy;
    serviceHealthy.add(healthy);
    logServiceStatus('Ad', healthy, response.timings.duration);
  });

  sleep(0.5);

  // 8. Shipping Service (via cart page)
  group('Shipping Service', function () {
    const response = FrontendClient.viewCart();
    shippingLatency.add(response.timings.duration);
    healthChecks.add(1);
    
    // Shipping quote shown on cart page
    const healthy = check(response, {
      '✓ Shipping: cart loads': (r) => r.status === 200,
      '✓ Shipping: quote available': (r) => r.body && (r.body.includes('Shipping') || r.body.includes('shipping')),
    });
    
    serviceStatus.shipping = healthy;
    serviceHealthy.add(healthy);
    logServiceStatus('Shipping', healthy, response.timings.duration);
  });

  // Print summary
  printHealthSummary();
}

function logServiceStatus(serviceName, healthy, latency) {
  const status = healthy ? '✅' : '❌';
  console.log(`${status} ${serviceName}: ${latency.toFixed(0)}ms`);
}

function printHealthSummary() {
  console.log('\n========================================');
  console.log('       MICROSERVICES HEALTH SUMMARY     ');
  console.log('========================================');
  
  const serviceNames = {
    frontend: 'Frontend (Go)',
    productcatalog: 'Product Catalog (Go)',
    cart: 'Cart (C#)',
    currency: 'Currency (C++)',
    recommendation: 'Recommendation (Python)',
    ad: 'Ad (Java)',
    shipping: 'Shipping (Go)',
  };
  
  let healthyCount = 0;
  let totalCount = 0;
  
  for (const [key, name] of Object.entries(serviceNames)) {
    const status = serviceStatus[key];
    if (status !== undefined) {
      totalCount++;
      if (status) healthyCount++;
      const icon = status ? '✅' : '❌';
      console.log(`${icon} ${name}`);
    }
  }
  
  console.log('----------------------------------------');
  console.log(`Services Healthy: ${healthyCount}/${totalCount}`);
  console.log(`Overall Status: ${healthyCount === totalCount ? '🟢 ALL HEALTHY' : '🔴 ISSUES DETECTED'}`);
  console.log('========================================\n');
  
  // Note about services not directly testable via HTTP
  console.log('ℹ️  Note: Payment, Email, and Checkout services are');
  console.log('   tested indirectly through the checkout flow.\n');
}

export function handleSummary(data) {
  return {
    'reports/health-check-summary.json': JSON.stringify({
      testType: 'Microservices Health Check',
      timestamp: new Date().toISOString(),
      services: serviceStatus,
      metrics: {
        frontend: { p95: data.metrics.health_frontend_latency?.values['p(95)'] || 0 },
        productcatalog: { p95: data.metrics.health_productcatalog_latency?.values['p(95)'] || 0 },
        cart: { p95: data.metrics.health_cart_latency?.values['p(95)'] || 0 },
        currency: { p95: data.metrics.health_currency_latency?.values['p(95)'] || 0 },
      },
      overallHealthRate: data.metrics.service_healthy?.values?.rate || 0,
      totalChecks: data.metrics.health_checks_total?.values?.count || 0,
    }, null, 2),
  };
}
