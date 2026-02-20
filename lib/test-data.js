/**
 * Test Data Generators
 * Generate realistic test data for Online Boutique transactions
 */

import { randomIntBetween, randomString, randomItem } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

// Sample data pools
const firstNames = ['John', 'Jane', 'Bob', 'Alice', 'Mike', 'Sarah', 'David', 'Emily'];
const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller'];
const cities = ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Seattle', 'Boston'];
const states = ['NY', 'CA', 'IL', 'TX', 'AZ', 'WA', 'MA'];
const countries = ['United States', 'Canada', 'United Kingdom'];
const streetTypes = ['Main St', 'Oak Ave', 'Park Blvd', 'First St', 'Elm Dr', 'Cedar Ln'];

/**
 * Generate checkout/order data
 */
export function generateCheckoutData() {
  const firstName = randomItem(firstNames);
  const lastName = randomItem(lastNames);
  const city = randomItem(cities);
  const stateIndex = cities.indexOf(city);
  
  return {
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomIntBetween(100, 999)}@test.com`,
    streetAddress: `${randomIntBetween(100, 9999)} ${randomItem(streetTypes)}`,
    zipCode: `${randomIntBetween(10000, 99999)}`,
    city: city,
    state: states[stateIndex] || randomItem(states),
    country: randomItem(countries),
    creditCardNumber: generateCreditCardNumber(),
    creditCardExpirationMonth: randomIntBetween(1, 12),
    creditCardExpirationYear: randomIntBetween(2025, 2030),
    creditCardCvv: randomIntBetween(100, 999),
  };
}

/**
 * Generate valid test credit card number (Luhn valid)
 */
function generateCreditCardNumber() {
  // Use test card numbers that pass Luhn validation
  const testCards = [
    '4111111111111111', // Visa test
    '5500000000000004', // Mastercard test
    '340000000000009',  // Amex test
  ];
  return randomItem(testCards);
}

/**
 * Generate user session data
 */
export function generateUserSession() {
  return {
    userId: `user-${randomString(8)}`,
    sessionId: `session-${randomString(16)}`,
    currency: randomItem(['USD', 'EUR', 'CAD', 'JPY', 'GBP']),
  };
}

/**
 * Generate cart with random items
 */
export function generateCartItems(minItems = 1, maxItems = 5) {
  const productIds = [
    'OLJCESPC7Z', '66VCHSJNUP', '1YMWWN1N4O', 'L9ECAV7KIM',
    '2ZYFJ3GM2N', '0PUK6V6EV0', 'LS4PSXUNUM', '9SIQT8TOJO', '6E92ZMYYFZ'
  ];
  
  const numItems = randomIntBetween(minItems, maxItems);
  const items = [];
  const usedProducts = new Set();
  
  for (let i = 0; i < numItems; i++) {
    let productId;
    do {
      productId = randomItem(productIds);
    } while (usedProducts.has(productId) && usedProducts.size < productIds.length);
    
    usedProducts.add(productId);
    items.push({
      productId: productId,
      quantity: randomIntBetween(1, 3),
    });
  }
  
  return items;
}

/**
 * Traffic distribution - simulate realistic user behavior
 */
export const trafficPatterns = {
  // Most users browse only
  browse: 0.60,
  // Some add to cart
  addToCart: 0.25,
  // Few complete checkout
  checkout: 0.10,
  // Even fewer change currency/settings
  settings: 0.05,
};

/**
 * Get weighted random action
 */
export function getRandomUserAction() {
  const rand = Math.random();
  let cumulative = 0;
  
  for (const [action, probability] of Object.entries(trafficPatterns)) {
    cumulative += probability;
    if (rand < cumulative) {
      return action;
    }
  }
  return 'browse';
}

/**
 * Peak hour multipliers
 */
export const peakHourMultipliers = {
  0: 0.2,   // 12 AM
  6: 0.5,   // 6 AM
  9: 1.0,   // 9 AM - Start of business
  12: 1.5,  // 12 PM - Lunch peak
  14: 1.2,  // 2 PM
  17: 1.8,  // 5 PM - End of work peak
  20: 1.3,  // 8 PM - Evening shopping
  22: 0.6,  // 10 PM
};

export function getCurrentLoadMultiplier() {
  const hour = new Date().getHours();
  const prevHour = Object.keys(peakHourMultipliers)
    .map(Number)
    .filter(h => h <= hour)
    .pop() || 0;
  return peakHourMultipliers[prevHour] || 1.0;
}
