'use strict';
// Chaque version contient le jeu de ressources complet, y compris les données.
const CACHE='atlas-des-possibles-v1.0.0';
const FILES=['./','./index.html','./style.css','./app.js','./sphere.js','./notes.json','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./icon-maskable.png','./carte.svg','./partage.png','./catalogue.html','./404.html'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key!==CACHE&&key.startsWith('atlas-des-possibles-'))await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;event.respondWith((async()=>{const cache=await caches.open(CACHE);const hit=await cache.match(req,{ignoreSearch:true});if(hit)return hit;try{const result=await fetch(req);if(result.ok&&FILES.some(file=>new URL(file,self.registration.scope).pathname===u.pathname))await cache.put(req,result.clone());return result}catch(err){if(req.mode==='navigate')return (await cache.match('./index.html'))||Response.error();return Response.error()}})())});
