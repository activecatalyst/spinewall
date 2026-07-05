// Minimal DOM/localStorage stub to execute the app's IIFE and exercise pure logic.
class FakeStore {
  constructor(){ this.d = {}; }
  getItem(k){ return this.d.hasOwnProperty(k) ? this.d[k] : null; }
  setItem(k,v){ this.d[k]=String(v); }
  removeItem(k){ delete this.d[k]; }
}
global.localStorage = new FakeStore();

class FakeClassList {
  constructor(){ this.set = new Set(); }
  add(...c){ c.forEach(x=>this.set.add(x)); }
  remove(...c){ c.forEach(x=>this.set.delete(x)); }
  toggle(c,f){ if(f===undefined){ f=!this.set.has(c);} if(f) this.set.add(c); else this.set.delete(c); }
  contains(c){ return this.set.has(c); }
}
class FakeStyle {
  setProperty(){} 
}
function makeEl(){
  const el = {
    style: new FakeStyle(),
    classList: new FakeClassList(),
    dataset: {},
    children: [],
    innerHTML: '',
    addEventListener(){},
    appendChild(c){ this.children.push(c); },
    setAttribute(){},
    querySelector(){ return null; },
    querySelectorAll(){ return []; },
    closest(){ return null; },
  };
  return el;
}
global.document = {
  documentElement: { style: new FakeStyle() },
  createDocumentFragment(){ return makeEl(); },
  createElement(){ return makeEl(); },
  getElementById(id){ return makeEl(); },
  addEventListener(){},
  querySelector(){ return null; },
  querySelectorAll(){ return []; },
};
global.window = global;
global.navigator = { serviceWorker: undefined };
global.confirm = () => true;
global.alert = () => {};

const fs = require('fs');
const html = fs.readFileSync('index.html','utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/);
eval(m[1]);

const api = global.window.__spineWall;
// seed some entries directly
api.state.entries = {
  1: { title:"Grand Illusion", year:1937, owned:true, watched:true },
  2: { title:"Seven Samurai", year:1954, owned:true, watched:true },
  3: { title:"Rules of the Game", year:1939, owned:true, watched:false },
  4: { title:"Beauty and the Beast", year:1946, watched:true },
  5: { title:"Wishlist Item", wishlist:true },
  10: { title:"Late one", year:1999, owned:true, watched:true },
  11: { title:"Late two", year:1999, owned:true, watched:true },
  12: { title:"Late three", year:1999, owned:true, watched:true },
};
api.state.config.maxSpine = 15;

const counts = api.computeCounts();
console.log("counts:", JSON.stringify(counts));
const run = api.longestWatchedRun();
console.log("longestWatchedRun:", JSON.stringify(run));
const gaps = api.largestGaps(5);
console.log("largestGaps:", JSON.stringify(gaps));
const decades = api.decadeBreakdown();
console.log("decadeBreakdown:", JSON.stringify(decades));

// CSV parser test: quoted commas, embedded newline, escaped quotes
const csvText = 'Spine,Title,Release Year,Netflix\n1,"Grand Illusion",1937,Yes\n2,"Movie, with comma",1954,No\n3,"Quote ""in"" title",1999,\n';
const parsed = api.parseCSV(csvText);
console.log("csv headers:", JSON.stringify(parsed.headers));
console.log("csv rows:", JSON.stringify(parsed.rows));

// sanity assertions
function assert(cond, msg){ if(!cond){ console.error("FAIL:", msg); process.exitCode = 1; } else { console.log("PASS:", msg); } }
assert(counts.max === 15, "max spine matches config");
assert(counts.ownedWatched === 5, "owned+watched count (1,2,10,11,12)");
assert(run.len === 3 && run.start===10 && run.end===12, "longest run is 10-12");
assert(parsed.headers.length === 4, "csv header count");
assert(parsed.rows.length === 3, "csv row count");
assert(parsed.rows[1][1] === "Movie, with comma", "csv embedded comma parsed");
assert(parsed.rows[2][1] === 'Quote "in" title', "csv escaped quotes parsed");
