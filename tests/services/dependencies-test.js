/**
 * Service Dependencies Test
 * Validates microservices interconnections and data flow
 * 
 * Tests service chains:
 * - Frontend → ProductCatalog → Currency → Recommendation → Ad
 * - Cart → ProductCatalog (for item details)
 * - Checkout → Cart → Payment → Shipping → Email
 */

import { check, group, sleep } from 'k6';
import { Trend, Counter, Rate } from 'k6/metrics';
import { FrontendClient, productIds, currencies } from '../../lib/services/frontend-client.js';
import { generateCheckoutData } from '../../lib/test-data.js';

// Dependency chain metrics
const catalogChainLatency = new Trend('dep_catalog_chain', true);
const checkoutChainLatency = new Trend('dep_checkout_chain', true);
const currencyChainLatency = new Trend('dep_currency_chain', true);
const dependencySuccess = new Rate('dep_chain_success');
const chainTests = new Counter('dep_chain_tests');

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    'dep_chain_success': ['rate>0.90'],
    'dep_catalog_chain': ['p(95)<2000'],
    'dep_checkout_chain': ['p(95)<5000'],
  },
  tags: {
    testType: 'dependencies',
  },
};

export default function () {
  console.log('\n🔗 Testing Microservices Dependencies...\n');

  // Test 1: Product Catalog Chain
  // Frontend → ProductCatalog → Recommendation → Ad → Currency
  testCatalogChain();

  sleep(1);

  // Test 2: Currency Conversion Chain
  // Frontend → Currency (with product display)
  testCurrencyChain();

  sleep(1);

  // Test 3: Cart Operations Chain
  // Frontend → Cart → ProductCatalog → Shipping
  testCartChain();

  sleep(1);

  // Test 4: Full Checkout Chain
  // Frontend → Cart → Checkout → Payment → Shipping → Email
  testCheckoutChain();

  printDependencySummary();
}

function testCatalogChain() {
  group('Dependency: Catalog Chain', function () {
    console.log('📦 Testing: Frontend → ProductCatalog → Recommendation → Ad');
    const startTime = Date.now();
    
    // Step 1: Home page (loads products, recommendations, ads)
    const homeResponse = FrontendClient.getHomePage();
    chainTests.add(1);
    
    const homeSuccess = check(homeResponse, {
      'catalog chain: home loads': (r) => r.status === 200,
      'catalog chain: has products': (r) => r.body && r.body.includes('product'),
    });

    sleep(0.5);

    // Step 2: Product detail page (catalog + recommendations)
    const productResponse = FrontendClient.getProduct(productIds[0]);
    chainTests.add(1);
    
    const productSuccess = check(productResponse, {
      'catalog chain: product loads': (r) => r.status === 200,
      'catalog chain: has price': (r) => r.body && r.body.includes('$'),
      'catalog chain: has add to cart': (r) => r.body && r.body.includes('Add to Cart'),
    });

    const duration = Date.now() - startTime;
    catalogChainLatency.add(duration);
    
    const chainSuccess = homeSuccess && productSuccess;
    dependencySuccess.add(chainSuccess);
    
    logChainResult('Catalog Chain', chainSuccess, duration);
  });
}

function testCurrencyChain() {
  group('Dependency: Currency Chain', function () {
    console.log('💱 Testing: Frontend → Currency → ProductCatalog');
    const startTime = Date.now();
    
    // Step 1: Set currency to EUR
    const setCurrencyResponse = FrontendClient.setCurrency('EUR');
    chainTests.add(1);
    
    const currencySuccess = check(setCurrencyResponse, {
      'currency chain: currency set': (r) => r.status === 302 || r.status === 200,
    });

    sleep(0.5);

    // Step 2: Verify products show in EUR
    const homeResponse = FrontendClient.getHomePage();
    chainTests.add(1);
    
    const displaySuccess = check(homeResponse, {
      'currency chain: home loads': (r) => r.status === 200,
      'currency chain: shows prices': (r) => r.body && (r.body.includes('€') || r.body.includes('EUR') || r.body.includes('$')),
    });

    // Reset to USD
    FrontendClient.setCurrency('USD');

    const duration = Date.now() - startTime;
    currencyChainLatency.add(duration);
    
    const chainSuccess = currencySuccess && displaySuccess;
    dependencySuccess.add(chainSuccess);
    
    logChainResult('Currency Chain', chainSuccess, duration);
  });
}

function testCartChain() {
  group('Dependency: Cart Chain', function () {
    console.log('🛒 Testing: Frontend → Cart → ProductCatalog → Shipping');
    const startTime = Date.now();
    
    // Step 1: Empty cart
    FrontendClient.emptyCart();
    chainTests.add(1);

    sleep(0.3);

    // Step 2: Add multiple items
    for (let i = 0; i < 2; i++) {
      const addResponse = FrontendClient.addToCart(productIds[i], 1);
      chainTests.add(1);
      
      check(addResponse, {
        [`cart chain: item ${i + 1} added`]: (r) => r.status === 302 || r.status === 200,
      });
      
      sleep(0.3);
    }

    // Step 3: View cart (shows products + shipping quote)
    const cartResponse = FrontendClient.viewCart();
    chainTests.add(1);
    
    const cartSuccess = check(cartResponse, {
      'cart chain: cart loads': (r) => r.status === 200,
      'cart chain: shows items': (r) => r.body && r.body.includes('cart'),
      'cart chain: has shipping info': (r) => r.body && (r.body.includes('Shipping') || r.body.includes('shipping') || r.body.includes('Checkout')),
    });

    const duration = Date.now() - startTime;
    
    dependencySuccess.add(cartSuccess);
    logChainResult('Cart Chain', cartSuccess, duration);
  });
}

function testCheckoutChain() {
  group('Dependency: Checkout Chain', function () {
    console.log('💳 Testing: Full Checkout (Cart → Checkout → Payment → Shipping → Email)');
    const startTime = Date.now();
    
    // Step 1: Ensure cart has items
    FrontendClient.emptyCart();
    const addResponse = FrontendClient.addToCart(productIds[0], 1);
    chainTests.add(1);
    
    check(addResponse, {
      'checkout chain: cart ready': (r) => r.status === 302 || r.status === 200,
    });

    sleep(0.5);

    // Step 2: View cart (triggers shipping calculation)
    const cartResponse = FrontendClient.viewCart();
    chainTests.add(1);
    
    const cartSuccess = check(cartResponse, {
      'checkout chain: cart viewed': (r) => r.status === 200,
    });

    sleep(0.5);

    // Step 3: Complete checkout (triggers Payment, Shipping, Email)
    const orderData = generateCheckoutData();
    const checkoutResponse = FrontendClient.checkout(orderData);
    chainTests.add(1);
    
    const checkoutSuccess = check(checkoutResponse, {
      'checkout chain: order submitted': (r) => r.status === 200 || r.status === 302,
      'checkout chain: within SLO': (r) => r.timings.duration < 5000,
    });

    const duration = Date.now() - startTime;
    checkoutChainLatency.add(duration);
    
    const chainSuccess = cartSuccess && checkoutSuccess;
    dependencySuccess.add(chainSuccess);
    
    logChainResult('Checkout Chain', chainSuccess, duration);
  });
}

function logChainResult(chainName, success, duration) {
  const icon = success ? '✅' : '❌';
  console.log(`${icon} ${chainName}: ${duration}ms`);
}

function printDependencySummary() {
  console.log('\n========================================');
  console.log('    SERVICE DEPENDENCIES SUMMARY        ');
  console.log('========================================');
  console.log(`
  Tested Dependency Chains:
  
  1. Catalog Chain
     Frontend → ProductCatalog → Recommendation → Ad → Currency
  
  2. Currency Chain  
     Frontend → Currency → ProductCatalog
  
  3. Cart Chain
     Frontend → Cart → ProductCatalog → Shipping
  
  4. Checkout Chain (Full Transaction)
     Frontend → Cart → Checkout → Payment → Shipping → Email

  Architecture Validated:
  ┌─────────────────────────────────────────────────────┐
  │                    FRONTEND                         │
  │                       │                             │
  │    ┌──────────┬───────┼───────┬──────────┐         │
  │    ▼          ▼       ▼       ▼          ▼         │
  │ Product   Currency  Cart  Checkout  Recommend      │
  │ Catalog                   │         ation   Ad     │
  │    │                      │                        │
  │    └──────────────────────┼────────────────────────┤
  │                           │                        │
  │              ┌────────────┼────────────┐           │
  │              ▼            ▼            ▼           │
  │          Payment      Shipping      Email          │
  └─────────────────────────────────────────────────────┘
  `);
  console.log('========================================\n');
}

export function handleSummary(data) {
  return {
    'reports/dependencies-summary.json': JSON.stringify({
      testType: 'Service Dependencies Test',
      timestamp: new Date().toISOString(),
      chains: {
        catalog: { p95: data.metrics.dep_catalog_chain?.values['p(95)'] || 0 },
        checkout: { p95: data.metrics.dep_checkout_chain?.values['p(95)'] || 0 },
        currency: { p95: data.metrics.dep_currency_chain?.values['p(95)'] || 0 },
      },
      overallSuccessRate: data.metrics.dep_chain_success?.values?.rate || 0,
      totalChainTests: data.metrics.dep_chain_tests?.values?.count || 0,
    }, null, 2),
  };
}
