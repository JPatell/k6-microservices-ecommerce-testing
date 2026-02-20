/**
 * Frontend Service Client
 * HTTP client for Online Boutique frontend endpoints
 * 
 * The frontend service exposes REST endpoints that orchestrate calls
 * to backend microservices via gRPC.
 */

import http from 'k6/http';
import { check } from 'k6';
import { services } from '../../config/services.js';

const FRONTEND_URL = services.frontend.baseUrl;

const defaultHeaders = {
  'Content-Type': 'application/x-www-form-urlencoded',
  'Accept': 'text/html,application/json',
};

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
};

/**
 * Frontend Client - Simulates user interactions with the web UI
 */
export const FrontendClient = {
  /**
   * Health check
   */
  healthCheck() {
    const response = http.get(`${FRONTEND_URL}/_healthz`, {
      tags: { service: 'frontend', operation: 'health' },
    });
    return response;
  },

  /**
   * Get home page (loads products, currencies, cart, ads)
   * This triggers calls to: ProductCatalog, Currency, Cart, Ad, Recommendation
   */
  getHomePage() {
    const response = http.get(`${FRONTEND_URL}/`, {
      headers: defaultHeaders,
      tags: { service: 'frontend', operation: 'home' },
    });
    return response;
  },

  /**
   * Get product details page
   * Triggers: ProductCatalog, Currency, Cart, Recommendation, Ad
   */
  getProduct(productId) {
    const response = http.get(`${FRONTEND_URL}/product/${productId}`, {
      headers: defaultHeaders,
      tags: { service: 'frontend', operation: 'product_detail' },
    });
    return response;
  },

  /**
   * Add item to cart
   * Triggers: Cart service
   */
  addToCart(productId, quantity = 1) {
    const response = http.post(
      `${FRONTEND_URL}/cart`,
      `product_id=${productId}&quantity=${quantity}`,
      {
        headers: defaultHeaders,
        tags: { service: 'frontend', operation: 'add_to_cart' },
        redirects: 0, // Don't follow redirect to capture response
      }
    );
    return response;
  },

  /**
   * View cart
   * Triggers: Cart, ProductCatalog, Currency, Shipping, Recommendation
   */
  viewCart() {
    const response = http.get(`${FRONTEND_URL}/cart`, {
      headers: defaultHeaders,
      tags: { service: 'frontend', operation: 'view_cart' },
    });
    return response;
  },

  /**
   * Empty cart
   * Triggers: Cart service
   */
  emptyCart() {
    const response = http.post(
      `${FRONTEND_URL}/cart/empty`,
      '',
      {
        headers: defaultHeaders,
        tags: { service: 'frontend', operation: 'empty_cart' },
        redirects: 0,
      }
    );
    return response;
  },

  /**
   * Set currency
   * Triggers: Currency service
   */
  setCurrency(currencyCode) {
    const response = http.post(
      `${FRONTEND_URL}/setCurrency`,
      `currency_code=${currencyCode}`,
      {
        headers: defaultHeaders,
        tags: { service: 'frontend', operation: 'set_currency' },
        redirects: 0,
      }
    );
    return response;
  },

  /**
   * Checkout - Place order
   * Triggers: Checkout → Cart, ProductCatalog, Currency, Shipping, Payment, Email
   */
  checkout(orderData) {
    const formData = [
      `email=${encodeURIComponent(orderData.email)}`,
      `street_address=${encodeURIComponent(orderData.streetAddress)}`,
      `zip_code=${encodeURIComponent(orderData.zipCode)}`,
      `city=${encodeURIComponent(orderData.city)}`,
      `state=${encodeURIComponent(orderData.state)}`,
      `country=${encodeURIComponent(orderData.country)}`,
      `credit_card_number=${encodeURIComponent(orderData.creditCardNumber)}`,
      `credit_card_expiration_month=${orderData.creditCardExpirationMonth}`,
      `credit_card_expiration_year=${orderData.creditCardExpirationYear}`,
      `credit_card_cvv=${orderData.creditCardCvv}`,
    ].join('&');

    const response = http.post(
      `${FRONTEND_URL}/cart/checkout`,
      formData,
      {
        headers: defaultHeaders,
        tags: { service: 'frontend', operation: 'checkout' },
        redirects: 0,
      }
    );
    return response;
  },

  /**
   * Validate home page response
   */
  validateHomePage(response) {
    return check(response, {
      'home: status 200': (r) => r.status === 200,
      'home: contains products': (r) => r.body.includes('product') || r.body.includes('Product'),
      'home: contains hot products': (r) => r.body.includes('hot-product') || r.body.includes('Hot Products'),
      'home: loads within SLO': (r) => r.timings.duration < 1000,
    });
  },

  /**
   * Validate product page response
   */
  validateProductPage(response) {
    return check(response, {
      'product: status 200': (r) => r.status === 200,
      'product: contains price': (r) => r.body.includes('$') || r.body.includes('price'),
      'product: contains add to cart': (r) => r.body.includes('Add to Cart') || r.body.includes('add-to-cart'),
      'product: loads within SLO': (r) => r.timings.duration < 500,
    });
  },

  /**
   * Validate cart response
   */
  validateCart(response) {
    return check(response, {
      'cart: status 200': (r) => r.status === 200,
      'cart: contains cart items or empty': (r) => 
        r.body.includes('cart') || r.body.includes('Cart') || r.body.includes('empty'),
      'cart: loads within SLO': (r) => r.timings.duration < 500,
    });
  },

  /**
   * Validate checkout response
   */
  validateCheckout(response) {
    return check(response, {
      'checkout: status 200 or redirect': (r) => r.status === 200 || r.status === 302,
      'checkout: completes within SLO': (r) => r.timings.duration < 3000,
    });
  },
};

// Product IDs available in Online Boutique
export const products = {
  OLJCESPC7Z: 'Sunglasses',
  '66VCHSJNUP': 'Tank Top',
  '1YMWWN1N4O': 'Watch',
  'L9ECAV7KIM': 'Loafers',
  '2ZYFJ3GM2N': 'Hairdryer',
  '0PUK6V6EV0': 'Candle Holder',
  'LS4PSXUNUM': 'Salt & Pepper Shakers',
  '9SIQT8TOJO': 'Bamboo Glass Jar',
  '6E92ZMYYFZ': 'Mug',
};

export const productIds = Object.keys(products);

// Helper to get random product
export function getRandomProductId() {
  return productIds[Math.floor(Math.random() * productIds.length)];
}

// Supported currencies
export const currencies = ['USD', 'EUR', 'CAD', 'JPY', 'GBP', 'TRY'];

export function getRandomCurrency() {
  return currencies[Math.floor(Math.random() * currencies.length)];
}
