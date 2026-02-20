/**
 * Microservices Spike Test
 * Test system behavior under sudden traffic bursts
 * 
 * Simulates:
 * - Flash sales
 * - Viral social media mentions
 * - Marketing campaign launches
 */

import { check, group, sleep } from 'k6';
import { Trend, Counter, Rate } from 'k6/metrics';
import { FrontendClient, getRandomProductId } from '../../lib/services/frontend-client.js';
import { generateCheckoutData } from '../../lib/test-data.js';
import { thresholds } from '../../config/thresholds.js';

// Spike metrics
const spikeResponseTime = new Trend('spike_response_time', true);
const spikeErrors = new Rate('spike_error_rate');
const recoveryTime = new Trend('spike_recovery_time', true);
const spikeRequests = new Counter('spike_requests');

export const options = {
  scenarios: {
    spike_test: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 10 },    // Warm up - baseline
        { duration: '30s', target: 10 },   // Stable baseline
        { duration: '10s', target: 150 },  // SPIKE! Sudden jump
        { duration: '2m', target: 150 },   // Maintain spike
        { duration: '10s', target: 10 },   // Drop back
        { duration: '1m', target: 10 },    // Recovery observation
        { duration: '10s', target: 200 },  // BIGGER SPIKE!
        { duration: '2m', target: 200 },   // Maintain max spike
        { duration: '30s', target: 10 },   // Recovery
        { duration: '1m', target: 10 },    // Stabilize
        { duration: '30s', target: 0 },    // Cool down
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: thresholds.spike,
  tags: {
    testType: 'spike-test',
  },
};

export default function () {
  // During spikes, focus on high-value operations
  const operation = Math.random();
  
  group('Spike Traffic', function () {
    if (operation < 0.40) {
      // 40% - Home page
      const response = FrontendClient.getHomePage();
      trackSpike(response, 'home');
    } else if (operation < 0.70) {
      // 30% - Product page (hot item!)
      const productId = getRandomProductId();
      const response = FrontendClient.getProduct(productId);
      trackSpike(response, 'product');
    } else if (operation < 0.90) {
      // 20% - Add to cart
      const productId = getRandomProductId();
      FrontendClient.addToCart(productId, 1);
      const response = FrontendClient.viewCart();
      trackSpike(response, 'cart');
    } else {
      // 10% - Checkout (flash sale!)
      FrontendClient.emptyCart();
      FrontendClient.addToCart(getRandomProductId(), 1);
      const orderData = generateCheckoutData();
      const response = FrontendClient.checkout(orderData);
      trackSpike(response, 'checkout');
    }
  });

  // Very short sleep during spike
  sleep(Math.random() * 0.3);
}

function trackSpike(response, operation) {
  spikeResponseTime.add(response.timings.duration);
  spikeRequests.add(1);
  
  const success = response.status >= 200 && response.status < 400;
  spikeErrors.add(!success);
  
  check(response, {
    [`spike ${operation}: responds`]: (r) => r.status !== 0,
    [`spike ${operation}: success`]: (r) => r.status >= 200 && r.status < 400,
    [`spike ${operation}: < 5s`]: (r) => r.timings.duration < 5000,
  });
}

export function handleSummary(data) {
  console.log('\n========== SPIKE TEST SUMMARY ==========');
  console.log(`Spike Levels: 150 → 200 VUs`);
  console.log(`Duration: ~10 minutes`);
  console.log(`\nResponse Times:`);
  console.log(`  Avg:  ${data.metrics.spike_response_time?.values['avg']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  p95:  ${data.metrics.spike_response_time?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  p99:  ${data.metrics.spike_response_time?.values['p(99)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  Max:  ${data.metrics.spike_response_time?.values['max']?.toFixed(0) || 'N/A'}ms`);
  console.log(`  Min:  ${data.metrics.spike_response_time?.values['min']?.toFixed(0) || 'N/A'}ms`);
  console.log(`\nError Rate: ${((data.metrics.spike_error_rate?.values?.rate || 0) * 100).toFixed(2)}%`);
  console.log(`Total Requests: ${data.metrics.spike_requests?.values?.count || 0}`);
  console.log(`Requests/sec: ${data.metrics.http_reqs?.values?.rate?.toFixed(1) || 0}`);
  console.log('=========================================\n');

  return {
    'reports/spike-test-summary.json': JSON.stringify({
      testType: 'Microservices Spike Test',
      timestamp: new Date().toISOString(),
      spikeLevels: [150, 200],
      responseTime: {
        avg: data.metrics.spike_response_time?.values['avg'] || 0,
        p95: data.metrics.spike_response_time?.values['p(95)'] || 0,
        p99: data.metrics.spike_response_time?.values['p(99)'] || 0,
        max: data.metrics.spike_response_time?.values['max'] || 0,
      },
      errorRate: data.metrics.spike_error_rate?.values?.rate || 0,
      totalRequests: data.metrics.spike_requests?.values?.count || 0,
    }, null, 2),
  };
}
