import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveInventoryStock } from '../lib/checkout-stock';
import { restoreInventoryForItems } from '../lib/inventory-stock';
import { validateCheckoutContactAndAddress } from '../lib/checkout-validation';

test('uses the cart item stock when the product inventory lookup is missing', () => {
  const item = { id: 'prod_1', quantity: 1, price: 100, stock: 4, selectedSize: 'M' };
  assert.equal(resolveInventoryStock(item, null), 4);
});

test('uses the selected size entry from sizeStock when present', () => {
  const item = { id: 'prod_2', quantity: 1, price: 100, selectedSize: 'L', sizeStock: { L: 2, XL: 5 } };
  assert.equal(resolveInventoryStock(item, { stock: 1, sizeStock: { L: 2, XL: 5 } }), 2);
});

test('falls back to the product stock when no item-specific stock is provided', () => {
  const item = { id: 'prod_3', quantity: 1, price: 100, selectedSize: undefined };
  assert.equal(resolveInventoryStock(item, { stock: 7 }), 7);
});

test('restores size stock for cancelled order items', () => {
  const products = [
    { id: 'prod_4', name: 'Kurta', price: 100, category: 'men', imageUrl: '/kurta.jpg', stock: 1, sizeStock: { M: 1, L: 0 } },
  ];

  const restored = restoreInventoryForItems(products, [{ id: 'prod_4', name: 'Kurta', quantity: 2, selectedSize: 'L' }]);

  assert.equal(restored[0].stock, 3);
  assert.deepEqual(restored[0].sizeStock, { M: 1, L: 2 });
});

test('restores flat stock for products without size stock', () => {
  const products = [
    { id: 'prod_5', name: 'Saree', price: 100, category: 'women', imageUrl: '/saree.jpg', stock: 4 },
  ];

  const restored = restoreInventoryForItems(products, [{ id: 'prod_5', name: 'Saree', quantity: 1 }]);

  assert.equal(restored[0].stock, 5);
});

test('accepts strict checkout contact and address details', () => {
  const result = validateCheckoutContactAndAddress({
    customerName: 'Rishabh Kumar',
    customerEmail: 'RISHABH.KUMAR@gmail.com',
    customerPhone: '9876543210',
    shippingAddress: {
      line1: 'House 12 MG Road',
      line2: 'Near College Circle',
      city: 'Bagalkot',
      state: 'Karnataka',
      pincode: '587101',
    },
  });

  assert.equal(result.valid, true);
  if (result.valid) {
    assert.equal(result.normalized.customerEmail, 'rishabh.kumar@gmail.com');
  }
});

test('rejects non Gmail checkout email addresses', () => {
  const result = validateCheckoutContactAndAddress({
    customerName: 'Rishabh Kumar',
    customerEmail: 'rishabh@example.com',
    customerPhone: '9876543210',
    shippingAddress: {
      line1: 'House 12 MG Road',
      city: 'Bagalkot',
      state: 'Karnataka',
      pincode: '587101',
    },
  });

  assert.equal(result.valid, false);
});

test('rejects fake checkout addresses', () => {
  const result = validateCheckoutContactAndAddress({
    customerName: 'Rishabh Kumar',
    customerEmail: 'rishabh@gmail.com',
    customerPhone: '9876543210',
    shippingAddress: {
      line1: 'asdf',
      city: 'Bagalkot',
      state: 'Karnataka',
      pincode: '587101',
    },
  });

  assert.equal(result.valid, false);
});
