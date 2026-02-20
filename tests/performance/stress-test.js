/**
 * Microservices Stress Test
 * Push the system beyond normal capacity to find breaking points
 * 
 * Identifies:
 * - Service degradation patterns
 * - Which services fail first
 * - Recovery behavior
 */

import { check, group, sleep } from 'k6';
import { Trend, Counter, Rate, Gauge } from 'k6/metrics';
import { FrontendClient, getRandomProductId } from '../../lib/services/frontend-client.js';
import { generateCheckoutData } from '../../lib/test-data.js';
import { thresholds } from '../../config/thresholds.js';

// Stress test metrics
const responseTime = new Trend('stress_response_time', true);
const errorRate = new Rate('stress_error_rate');
const successRate = new Rate('stress_success_rate');
const activeVUs = new Gauge('stress_active_vus');
const degradationPoints = new Counter('stress_degradation_points');

export const options = {
  scenarios: {
    stress_ramp: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 20 },   // Below normal
        { duration: '2m', target: 50 },   // Normal load
        { duration: '2m', target: 100 },  // High load
        { duration: '2m', target: 150 },  // Stress level
        { duration: '3m', target: 200 },  // Breaking point
        { duration: '2m', target: 250 },  // Beyond limits
        { duration: '2m', target: 100 },  // Recovery phase
        { duration: '2m', target: 0 },    // Cool down
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: thresholds.stress,
  tags: {
    testType: 'stress-test',
  },
};

// Track when degradation starts
let baselineResponseTime = null;
const DEGRADATION_THRESHOLD = 2.0; // 100% slower = degraded

export default function () {
  activeVUs.add(__VU);
  
  // Mix of operations weighted toward read-heavy
  const operation = Math.random();
  
  if (operation < 0.50) {
    // 50% - Browse home page (tests ProductCatalog, Currency, Ad, Recommendation)
    stressHomePage();
  } else if (operation < 0.75) {
    // 25% - View product (tests ProductCatalog, Recommendation)
    stressProductPage();
  } else if (operation < 0.90) {
    // 15% - Cart operations (tests Cart, Shipping)
    stressCart();
  } else {
    // 10% - Checkout (tests ALL services)
    stressCheckout();
  }

  // Minimal sleep to maximize load
  sleep(Math.random() * 0.5);
}

function stressHomePage() {
  group('Stress: Home Page', function () {
    const response = FrontendClient.getHomePage();
    trackMetrics(response, 'home');
  });
}

function stressProductPage() {
  group('Stress: Product Page', function () {
    const productId = getRandomProductId();
    const response = FrontendClient.getProduct(productId);
    trackMetrics(response, 'product');
  });
}

function stressCart() {
  group('Stress: Cart', function () {
    const productId = getRandomProductId();
    
    // Add to cart
    const addResponse = FrontendClient.addToCart(productId, 1);
    trackMetrics(addResponse, 'cart_add');
    
    // View cart
    const viewResponse = FrontendClient.viewCart();
    trackMetrics(viewResponse, 'cart_view');
  });
}

function stressCheckout() {
  group('Stress: Checkout', function () {
    // Quick add to cart
    const productId = getRandomProductId();
    FrontendClient.emptyCart();
    FrontendClient.addToCart(productId, 1);
    
    // Checkout
    const orderData = generateCheckoutData();
    const response = FrontendClient.checkout(orderData);
    trackMetrics(response, 'checkout');
  });
}

function trackMetrics(response, operation) {
  const duration = response.timings.duration;
  responseTime.add(duration);
  
  // Track success/error
  const success = response.status >= 200 && response.status < 400;
  successRate.add(success);
  errorRate.add(!success);
  
  // Check for degradation
  if (success) {
    if (baselineResponseTime === null) {
      baselineResponseTime = duration;
    } else if (duration > baselineResponseTime * DEGRADATION_THRESHOLD) {
      degradationPoints.add(1);
    }
  }
  
  check(response, {
    [`stress ${operation}: responds`]: (r) => r.status !== 0,
    [`stress ${operation}: success`]: (r) => r.status >= 200 && r.status < 400,
    [`stress ${operation}: < 5s`]: (r) => r.timings.duration < 5000,
  });
}

export function handleSummary(data) {
  console.log('\n========== STRESS TEST SUMMARY ==========');
  console.log(`Max VUs Reached: 250`);
  console.log(`Duration: ~17 minutes`);
  console.log(`\nResponse Times:`);
  console.log(`  Avg:  ${data.metrics.stress_response_time?.values['avg']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  p95:  ${data.metrics.stress_response_time?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  p99:  ${data.metrics.stress_response_time?.values['p(99)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  Max:  ${data.metrics.stress_response_time?.values['max']?.toFixed(0) || 'N/A'}ms`);
  console.log(`\nSuccess Rate: ${((data.metrics.stress_success_rate?.values?.rate || 0) * 100).toFixed(1)}%`);
  console.log(`Error Rate: ${((data.metrics.stress_error_rate?.values?.rate || 0) * 100).toFixed(2)}%`);
  console.log(`Degradation Points: ${data.metrics.stress_degradation_points?.values?.count || 0}`);
  console.log(`Total Requests: ${data.metrics.http_reqs?.values?.count || 0}`);
  console.log(`Requests/sec: ${data.metrics.http_reqs?.values?.rate?.toFixed(1) || 0}`);
  console.log('==========================================\n');

  return {
    'reports/stress-test-summary.json': JSON.stringify({
      testType: 'Microservices Stress Test',
      timestamp: new Date().toISOString(),
      maxVUs: 250,
      responseTime: {
        avg: data.metrics.stress_response_time?.values['avg'] || 0,
        p95: data.metrics.stress_response_time?.values['p(95)'] || 0,
        p99: data.metrics.stress_response_time?.values['p(99)'] || 0,
        max: data.metrics.stress_response_time?.values['max'] || 0,
      },
      successRate: data.metrics.stress_success_rate?.values?.rate || 0,
      errorRate: data.metrics.stress_error_rate?.values?.rate || 0,
      degradationPoints: data.metrics.stress_degradation_points?.values?.count || 0,
      totalRequests: data.metrics.http_reqs?.values?.count || 0,
    }, null, 2),
  };
}
