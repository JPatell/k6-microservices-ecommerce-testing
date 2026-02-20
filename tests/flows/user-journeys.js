/**
 * User Journey Tests
 * End-to-end flows that traverse multiple microservices
 * 
 * Each journey simulates real user behavior and validates
 * the integration between services.
 */

import { check, group, sleep } from 'k6';
import { Trend, Counter, Rate } from 'k6/metrics';
import { FrontendClient, getRandomProductId, products, productIds } from '../../lib/services/frontend-client.js';
import { generateCheckoutData, generateCartItems } from '../../lib/test-data.js';
import { thresholds } from '../../config/thresholds.js';

// Custom metrics for user journeys
const browseJourneyDuration = new Trend('flow_browse_duration', true);
const cartJourneyDuration = new Trend('flow_cart_duration', true);
const checkoutJourneyDuration = new Trend('flow_checkout_duration', true);
const journeySuccess = new Rate('journey_success_rate');
const journeySteps = new Counter('journey_steps_completed');

export const options = {
  scenarios: {
    browse_journey: {
      executor: 'constant-vus',
      vus: 3,
      duration: '2m',
      exec: 'browseJourney',
      tags: { journey: 'browse' },
    },
    cart_journey: {
      executor: 'constant-vus',
      vus: 2,
      duration: '2m',
      exec: 'cartJourney',
      tags: { journey: 'cart' },
    },
    checkout_journey: {
      executor: 'constant-vus',
      vus: 1,
      duration: '2m',
      exec: 'checkoutJourney',
      tags: { journey: 'checkout' },
    },
  },
  thresholds: thresholds.flows,
  tags: {
    testType: 'user-journeys',
  },
};

/**
 * Browse Journey
 * User lands on home → browses products → views details
 * Services: Frontend → ProductCatalog → Currency → Recommendation → Ad
 */
export function browseJourney() {
  const startTime = Date.now();
  let success = true;

  group('Browse: Home Page', function () {
    const response = FrontendClient.getHomePage();
    journeySteps.add(1);
    
    const passed = check(response, {
      'browse: home page loads': (r) => r.status === 200,
      'browse: home has products': (r) => r.body && r.body.includes('product'),
    });
    if (!passed) success = false;
  });

  sleep(randomThinkTime(1, 3));

  group('Browse: Product Listing', function () {
    // Browse multiple products
    const productsToView = 3;
    for (let i = 0; i < productsToView; i++) {
      const productId = productIds[i % productIds.length];
      const response = FrontendClient.getProduct(productId);
      journeySteps.add(1);
      
      const passed = check(response, {
        'browse: product page loads': (r) => r.status === 200,
        'browse: product has details': (r) => r.body && (r.body.includes('Add to Cart') || r.body.includes('$')),
      });
      if (!passed) success = false;
      
      sleep(randomThinkTime(2, 5));
    }
  });

  const duration = Date.now() - startTime;
  browseJourneyDuration.add(duration);
  journeySuccess.add(success);

  sleep(randomThinkTime(1, 2));
}

/**
 * Add to Cart Journey
 * User browses → adds items to cart → views cart
 * Services: Frontend → ProductCatalog → Cart → Currency → Shipping
 */
export function cartJourney() {
  const startTime = Date.now();
  let success = true;

  // Start fresh - empty cart
  group('Cart: Empty Cart', function () {
    const response = FrontendClient.emptyCart();
    journeySteps.add(1);
    // 302 redirect is expected
    check(response, {
      'cart: cart emptied': (r) => r.status === 302 || r.status === 200,
    });
  });

  sleep(randomThinkTime(0.5, 1));

  group('Cart: Browse Products', function () {
    const response = FrontendClient.getHomePage();
    journeySteps.add(1);
    
    const passed = check(response, {
      'cart: home page loads': (r) => r.status === 200,
    });
    if (!passed) success = false;
  });

  sleep(randomThinkTime(1, 2));

  group('Cart: Add Items', function () {
    const items = generateCartItems(2, 4);
    
    for (const item of items) {
      // View product first
      const productResponse = FrontendClient.getProduct(item.productId);
      journeySteps.add(1);
      
      check(productResponse, {
        'cart: product viewed': (r) => r.status === 200,
      });

      sleep(randomThinkTime(1, 3));

      // Add to cart
      const cartResponse = FrontendClient.addToCart(item.productId, item.quantity);
      journeySteps.add(1);
      
      const passed = check(cartResponse, {
        'cart: item added': (r) => r.status === 302 || r.status === 200,
      });
      if (!passed) success = false;

      sleep(randomThinkTime(0.5, 1));
    }
  });

  group('Cart: View Cart', function () {
    const response = FrontendClient.viewCart();
    journeySteps.add(1);
    
    const passed = check(response, {
      'cart: cart page loads': (r) => r.status === 200,
      'cart: shows items': (r) => r.body && (r.body.includes('Checkout') || r.body.includes('cart')),
    });
    if (!passed) success = false;
  });

  const duration = Date.now() - startTime;
  cartJourneyDuration.add(duration);
  journeySuccess.add(success);

  sleep(randomThinkTime(1, 2));
}

/**
 * Full Checkout Journey
 * User browses → adds to cart → proceeds to checkout → places order
 * Services: ALL (Frontend, ProductCatalog, Cart, Checkout, Payment, Shipping, Currency, Email)
 */
export function checkoutJourney() {
  const startTime = Date.now();
  let success = true;

  // Empty cart first
  group('Checkout: Prepare', function () {
    const emptyResponse = FrontendClient.emptyCart();
    journeySteps.add(1);
    check(emptyResponse, {
      'checkout: cart prepared': (r) => r.status === 302 || r.status === 200,
    });
  });

  sleep(randomThinkTime(0.5, 1));

  // Browse and select product
  group('Checkout: Select Product', function () {
    const productId = getRandomProductId();
    
    const productResponse = FrontendClient.getProduct(productId);
    journeySteps.add(1);
    
    const passed = check(productResponse, {
      'checkout: product viewed': (r) => r.status === 200,
    });
    if (!passed) success = false;

    sleep(randomThinkTime(1, 2));

    // Add to cart
    const cartResponse = FrontendClient.addToCart(productId, 1);
    journeySteps.add(1);
    
    check(cartResponse, {
      'checkout: item added to cart': (r) => r.status === 302 || r.status === 200,
    });
  });

  sleep(randomThinkTime(1, 2));

  // View cart
  group('Checkout: Review Cart', function () {
    const response = FrontendClient.viewCart();
    journeySteps.add(1);
    
    const passed = check(response, {
      'checkout: cart reviewed': (r) => r.status === 200,
    });
    if (!passed) success = false;
  });

  sleep(randomThinkTime(2, 4));

  // Complete checkout
  group('Checkout: Place Order', function () {
    const orderData = generateCheckoutData();
    const response = FrontendClient.checkout(orderData);
    journeySteps.add(1);
    
    const passed = check(response, {
      'checkout: order placed': (r) => r.status === 200 || r.status === 302,
      'checkout: within SLO': (r) => r.timings.duration < 5000,
    });
    if (!passed) success = false;

    // Check for order confirmation
    if (response.status === 200) {
      check(response, {
        'checkout: confirmation received': (r) => 
          r.body && (r.body.includes('order') || r.body.includes('Order') || r.body.includes('confirmation')),
      });
    }
  });

  const duration = Date.now() - startTime;
  checkoutJourneyDuration.add(duration);
  journeySuccess.add(success);

  sleep(randomThinkTime(1, 2));
}

/**
 * Simulate realistic think time between actions
 */
function randomThinkTime(minSeconds, maxSeconds) {
  return minSeconds + Math.random() * (maxSeconds - minSeconds);
}

export function handleSummary(data) {
  console.log('\n========== USER JOURNEY SUMMARY ==========');
  console.log(`Browse Journey p95: ${data.metrics.flow_browse_duration?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`Cart Journey p95: ${data.metrics.flow_cart_duration?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`Checkout Journey p95: ${data.metrics.flow_checkout_duration?.values['p(95)']?.toFixed(0) || 'N/A'}ms`);
  console.log(`Journey Success Rate: ${((data.metrics.journey_success_rate?.values?.rate || 0) * 100).toFixed(1)}%`);
  console.log(`Total Steps Completed: ${data.metrics.journey_steps_completed?.values?.count || 0}`);
  console.log('==========================================\n');

  return {
    'reports/user-journeys-summary.json': JSON.stringify({
      testType: 'User Journey Tests',
      timestamp: new Date().toISOString(),
      journeys: {
        browse: { p95: data.metrics.flow_browse_duration?.values['p(95)'] || 0 },
        cart: { p95: data.metrics.flow_cart_duration?.values['p(95)'] || 0 },
        checkout: { p95: data.metrics.flow_checkout_duration?.values['p(95)'] || 0 },
      },
      successRate: data.metrics.journey_success_rate?.values?.rate || 0,
      totalSteps: data.metrics.journey_steps_completed?.values?.count || 0,
    }, null, 2),
  };
}
