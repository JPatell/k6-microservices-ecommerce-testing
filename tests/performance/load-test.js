/**
 * Microservices Load Test
 * Simulate realistic traffic patterns across Online Boutique services
 * 
 * Traffic distribution (based on typical e-commerce):
 * - 60% Browse (home + product pages)
 * - 25% Cart operations  
 * - 10% Checkout
 * - 5% Currency/settings
 */

import { check, group, sleep } from 'k6';
import { Trend, Counter, Rate } from 'k6/metrics';
import { FrontendClient, getRandomProductId, productIds, getRandomCurrency } from '../../lib/services/frontend-client.js';
import { generateCheckoutData, getRandomUserAction } from '../../lib/test-data.js';
import { thresholds } from '../../config/thresholds.js';

// Service-specific metrics
const frontendLatency = new Trend('load_frontend_latency', true);
const productLatency = new Trend('load_product_latency', true);
const cartLatency = new Trend('load_cart_latency', true);
const checkoutLatency = new Trend('load_checkout_latency', true);

const totalRequests = new Counter('load_total_requests');
const checkoutSuccess = new Rate('load_checkout_success');
const errorRate = new Rate('load_error_rate');

export const options = {
  scenarios: {
    // Ramp up realistic traffic
    load_test: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 10 },   // Warm up
        { duration: '3m', target: 25 },   // Normal load
        { duration: '3m', target: 50 },   // Peak load
        { duration: '2m', target: 25 },   // Scale down
        { duration: '1m', target: 0 },    // Cool down
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    ...thresholds.load,
    'load_frontend_latency': ['p(95)<1000'],
    'load_product_latency': ['p(95)<500'],
    'load_cart_latency': ['p(95)<800'],
    'load_checkout_latency': ['p(95)<3000'],
    'load_checkout_success': ['rate>0.90'],
    'load_error_rate': ['rate<0.05'],
  },
  tags: {
    testType: 'load-test',
  },
};

export default function () {
  const action = getRandomUserAction();
  
  switch (action) {
    case 'browse':
      browseBehavior();
      break;
    case 'addToCart':
      cartBehavior();
      break;
    case 'checkout':
      checkoutBehavior();
      break;
    case 'settings':
      settingsBehavior();
      break;
    default:
      browseBehavior();
  }
}

/**
 * Browse behavior - 60% of traffic
 * Views home page and product details
 */
function browseBehavior() {
  group('Load: Browse', function () {
    // Home page
    const homeResponse = FrontendClient.getHomePage();
    frontendLatency.add(homeResponse.timings.duration);
    totalRequests.add(1);
    
    const homeSuccess = check(homeResponse, {
      'browse: home loads': (r) => r.status === 200,
    });
    errorRate.add(!homeSuccess);

    sleep(randomThinkTime(1, 3));

    // View 1-3 products
    const productsToView = Math.floor(Math.random() * 3) + 1;
    for (let i = 0; i < productsToView; i++) {
      const productId = getRandomProductId();
      const productResponse = FrontendClient.getProduct(productId);
      productLatency.add(productResponse.timings.duration);
      totalRequests.add(1);
      
      const productSuccess = check(productResponse, {
        'browse: product loads': (r) => r.status === 200,
      });
      errorRate.add(!productSuccess);

      sleep(randomThinkTime(2, 5));
    }
  });
}

/**
 * Cart behavior - 25% of traffic
 * Adds items to cart, views cart
 */
function cartBehavior() {
  group('Load: Cart', function () {
    // View a product
    const productId = getRandomProductId();
    const productResponse = FrontendClient.getProduct(productId);
    totalRequests.add(1);
    
    check(productResponse, {
      'cart: product viewed': (r) => r.status === 200,
    });

    sleep(randomThinkTime(1, 2));

    // Add to cart
    const addResponse = FrontendClient.addToCart(productId, Math.floor(Math.random() * 3) + 1);
    cartLatency.add(addResponse.timings.duration);
    totalRequests.add(1);
    
    const addSuccess = check(addResponse, {
      'cart: item added': (r) => r.status === 302 || r.status === 200,
    });
    errorRate.add(!addSuccess);

    sleep(randomThinkTime(1, 2));

    // View cart
    const cartResponse = FrontendClient.viewCart();
    cartLatency.add(cartResponse.timings.duration);
    totalRequests.add(1);
    
    const cartSuccess = check(cartResponse, {
      'cart: cart viewed': (r) => r.status === 200,
    });
    errorRate.add(!cartSuccess);
  });

  sleep(randomThinkTime(1, 3));
}

/**
 * Checkout behavior - 10% of traffic
 * Full purchase flow
 */
function checkoutBehavior() {
  group('Load: Checkout', function () {
    // Empty cart first
    FrontendClient.emptyCart();
    totalRequests.add(1);

    // Add product
    const productId = getRandomProductId();
    FrontendClient.addToCart(productId, 1);
    totalRequests.add(1);

    sleep(randomThinkTime(0.5, 1));

    // Complete checkout
    const orderData = generateCheckoutData();
    const checkoutResponse = FrontendClient.checkout(orderData);
    checkoutLatency.add(checkoutResponse.timings.duration);
    totalRequests.add(1);
    
    const success = check(checkoutResponse, {
      'checkout: order placed': (r) => r.status === 200 || r.status === 302,
      'checkout: within SLO': (r) => r.timings.duration < 5000,
    });
    
    checkoutSuccess.add(success);
    errorRate.add(!success);
  });

  sleep(randomThinkTime(2, 5));
}

/**
 * Settings behavior - 5% of traffic
 * Currency changes
 */
function settingsBehavior() {
  group('Load: Settings', function () {
    const currency = getRandomCurrency();
    const response = FrontendClient.setCurrency(currency);
    totalRequests.add(1);
    
    const success = check(response, {
      'settings: currency changed': (r) => r.status === 302 || r.status === 200,
    });
    errorRate.add(!success);
  });

  sleep(randomThinkTime(1, 2));
}

function randomThinkTime(min, max) {
  return min + Math.random() * (max - min);
}

export function handleSummary(data) {
  console.log('\n========== LOAD TEST SUMMARY ==========');
  console.log(`Duration: 10 minutes`);
  console.log(`Max VUs: 50`);
  console.log(`\nLatencies (p95):`);
  console.log(`  Frontend:  ${data.metrics.load_frontend_latency?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  Product:   ${data.metrics.load_product_latency?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  Cart:      ${data.metrics.load_cart_latency?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  Checkout:  ${data.metrics.load_checkout_latency?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`\nTotal Requests: ${data.metrics.load_total_requests?.values?.count || 0}`);
  console.log(`Checkout Success: ${((data.metrics.load_checkout_success?.values?.rate || 0) * 100).toFixed(1)}%`);
  console.log(`Error Rate: ${((data.metrics.load_error_rate?.values?.rate || 0) * 100).toFixed(2)}%`);
  console.log(`Requests/sec: ${data.metrics.http_reqs?.values?.rate?.toFixed(1) || 0}`);
  console.log('========================================\n');

  return {
    'reports/load-test-summary.json': JSON.stringify({
      testType: 'Microservices Load Test',
      timestamp: new Date().toISOString(),
      duration: '10 minutes',
      maxVUs: 50,
      latencies: {
        frontend_p95: data.metrics.load_frontend_latency?.values['p(95)'] || 0,
        product_p95: data.metrics.load_product_latency?.values['p(95)'] || 0,
        cart_p95: data.metrics.load_cart_latency?.values['p(95)'] || 0,
        checkout_p95: data.metrics.load_checkout_latency?.values['p(95)'] || 0,
      },
      totalRequests: data.metrics.load_total_requests?.values?.count || 0,
      checkoutSuccessRate: data.metrics.load_checkout_success?.values?.rate || 0,
      errorRate: data.metrics.load_error_rate?.values?.rate || 0,
      requestsPerSecond: data.metrics.http_reqs?.values?.rate || 0,
    }, null, 2),
  };
}
