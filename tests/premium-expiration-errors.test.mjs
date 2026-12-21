import test from 'node:test';
import assert from 'node:assert/strict';
import {expirationFailureCode} from '../src/lib/premium-expiration-errors.ts';
import {PremiumStorageError} from '../src/lib/premium-redis.ts';
test('expiration diagnostics distinguish storage and Telegram failures',()=>{
 assert.equal(expirationFailureCode(new PremiumStorageError('NETWORK')),'REDIS_NETWORK');
 assert.equal(expirationFailureCode(new Error('Action Telegram différée')),'TELEGRAM_ACTION_FAILED');
});
test('expiration diagnostics never echo arbitrary messages or codes',()=>{
 assert.equal(expirationFailureCode(new Error('Bearer private-token user=123')),'UNEXPECTED');
 assert.equal(expirationFailureCode(new PremiumStorageError('private-token')),'REDIS_FAILURE');
 assert.equal(expirationFailureCode({message:'customer data',code:'secret'}),'UNEXPECTED');
});
