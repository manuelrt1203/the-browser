import test from 'node:test';
import assert from 'node:assert/strict';
import {analyticsPageView} from '../src/lib/analytics-privacy.ts';

test('audience : références de commande, recherches et fragments exclus des pages transmises',()=>{
 const events=[
  {type:'pageview',url:'https://the-browser-one.vercel.app/premium?order=private-order#return'},
  {type:'pageview',url:'https://the-browser-one.vercel.app/?q=private-search&email=private%40example.com#catalogue'},
  {type:'pageview',url:'https://user:password@example.com/mon-abonnement?token=private'},
 ];
 assert.deepEqual(events.map(analyticsPageView),[
  {type:'pageview',url:'https://the-browser-one.vercel.app/premium'},
  {type:'pageview',url:'https://the-browser-one.vercel.app/'},
  {type:'pageview',url:'https://example.com/mon-abonnement'},
 ]);
 assert.ok(events[0].url.includes('private-order'));
});

test('audience : événements personnalisés et URL invalides refusés',()=>{
 assert.equal(analyticsPageView({type:'event',url:'https://example.com/',payload:{email:'private@example.com'}}),null);
 for(const url of ['invalid','javascript:alert(1)','data:text/plain,private'])assert.equal(analyticsPageView({type:'pageview',url}),null);
 assert.deepEqual(analyticsPageView({type:'pageview',url:'http://localhost:3000/support'}),{type:'pageview',url:'http://localhost:3000/support'});
});
