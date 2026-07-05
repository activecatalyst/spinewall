
(function(){
  "use strict";

  /* ===================== STORAGE / STATE ===================== */
  var STORE_KEY = "spineWall.v1";
  var DEFAULT_CONFIG = { maxSpine: 1250, cols: 50, accent: "#F26419" };

  function loadState(){
    try{
      var raw = localStorage.getItem(STORE_KEY);
      if(!raw) return { version:1, config: Object.assign({}, DEFAULT_CONFIG), entries:{} };
      var parsed = JSON.parse(raw);
      parsed.config = Object.assign({}, DEFAULT_CONFIG, parsed.config || {});
      parsed.entries = parsed.entries || {};
      return parsed;
    }catch(e){
      console.warn("Spine Wall: failed to load state, starting fresh.", e);
      return { version:1, config: Object.assign({}, DEFAULT_CONFIG), entries:{} };
    }
  }

  var state = loadState();
  var currentFilter = "all";
  var zoom = 1;

  function saveState(){
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  }

  function getEntry(spine){
    return state.entries[spine] || null;
  }

  function setEntry(spine, data){
    var isEmpty = !data || (!data.title && !data.owned && !data.watched && !data.wishlist && !data.director && !data.year && !data.rating && !data.note);
    if(isEmpty){
      delete state.entries[spine];
    } else {
      state.entries[spine] = data;
    }
    saveState();
  }

  function statusOf(entry){
    if(!entry) return "untracked";
    if(entry.owned && entry.watched) return "owned-watched";
    if(entry.watched) return "watched";
    if(entry.owned) return "owned";
    if(entry.wishlist) return "wishlist";
    return "untracked";
  }

  /* ===================== COLOR HELPERS ===================== */
  function hexToRgb(hex){
    hex = hex.replace("#","");
    if(hex.length===3) hex = hex.split("").map(function(c){return c+c;}).join("");
    var n = parseInt(hex,16);
    return { r:(n>>16)&255, g:(n>>8)&255, b:n&255 };
  }
  function applyAccent(hex){
    var rgb = hexToRgb(hex);
    var root = document.documentElement.style;
    root.setProperty("--ar", rgb.r);
    root.setProperty("--ag", rgb.g);
    root.setProperty("--ab", rgb.b);
  }
  function hslToHex(h,s,l){
    s/=100; l/=100;
    var c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), m=l-c/2, r=0,g=0,b=0;
    if(h<60){r=c;g=x;b=0;} else if(h<120){r=x;g=c;b=0;} else if(h<180){r=0;g=c;b=x;}
    else if(h<240){r=0;g=x;b=c;} else if(h<300){r=x;g=0;b=c;} else {r=c;g=0;b=x;}
    var toHex = function(v){ v=Math.round((v+m)*255); return v.toString(16).padStart(2,"0"); };
    return "#"+toHex(r)+toHex(g)+toHex(b);
  }

  /* ===================== GRID RENDER ===================== */
  var wallEl = document.getElementById("wall");
  var legendEl = document.getElementById("legend");

  function decadeOf(year){
    if(!year) return null;
    return Math.floor(year/10)*10;
  }

  var decadeColorCache = {};
  function decadeColor(decade){
    if(decadeColorCache[decade]) return decadeColorCache[decade];
    var decades = allDecadesPresent();
    var idx = decades.indexOf(decade);
    var hue = decades.length ? Math.round((idx/Math.max(decades.length,1))*300) : 0;
    var color = hslToHex(hue, 65, 55);
    decadeColorCache[decade] = color;
    return color;
  }
  function allDecadesPresent(){
    var set = {};
    Object.keys(state.entries).forEach(function(k){
      var e = state.entries[k];
      if(e.year) set[decadeOf(e.year)] = true;
    });
    return Object.keys(set).map(Number).sort(function(a,b){return a-b;});
  }

  function renderGrid(){
    decadeColorCache = {};
    var max = state.config.maxSpine;
    var cols = state.config.cols;
    wallEl.style.setProperty("--cols", cols);
    wallEl.style.setProperty("--zoom", zoom);
    wallEl.innerHTML = "";
    var frag = document.createDocumentFragment();
    var any = Object.keys(state.entries).length > 0;
    document.getElementById("emptyHint").style.display = any ? "none" : "block";

    for(var n=1; n<=max; n++){
      var entry = getEntry(n);
      var status = statusOf(entry);
      var btn = document.createElement("button");
      btn.className = "sq";
      btn.type = "button";
      btn.dataset.spine = n;
      btn.dataset.state = status;
      var titleAttr = entry && entry.title ? (n + ". " + entry.title) : ("#" + n + " — untracked");
      btn.setAttribute("aria-label", titleAttr);
      btn.title = titleAttr;
      applyFilterStyle(btn, entry, status);
      frag.appendChild(btn);

      if(n % 100 === 0 && n !== max){
        var marker = document.createElement("div");
        marker.className = "century";
        marker.innerHTML = '<div class="ln"></div><div class="lbl">'+n+'</div><div class="ln"></div>';
        frag.appendChild(marker);
      }
    }
    wallEl.appendChild(frag);
    renderLegend();
  }

  function applyFilterStyle(btn, entry, status){
    btn.classList.remove("dimmed","faded");
    btn.style.background = "";
    btn.style.borderColor = "";
    btn.style.boxShadow = "";
    if(currentFilter === "all"){
      return;
    }
    if(currentFilter === "owned"){
      if(status !== "owned" && status !== "owned-watched") btn.classList.add("dimmed");
      return;
    }
    if(currentFilter === "watched"){
      if(status !== "watched" && status !== "owned-watched") btn.classList.add("dimmed");
      return;
    }
    if(currentFilter === "wishlist"){
      if(status === "wishlist"){
        var r = entry && entry.rating ? entry.rating : 3;
        var alpha = 0.35 + (r/5)*0.65;
        btn.style.background = "rgba(var(--ar),var(--ag),var(--ab),"+alpha.toFixed(2)+")";
        btn.style.borderColor = "rgba(var(--ar),var(--ag),var(--ab),.8)";
      } else {
        btn.classList.add("dimmed");
      }
      return;
    }
    if(currentFilter === "decade"){
      if(entry && entry.year){
        var d = decadeOf(entry.year);
        var color = decadeColor(d);
        btn.style.background = color;
        btn.style.borderColor = color;
        if(status === "untracked"){ /* has year metadata only, still show faint */ }
      } else {
        btn.classList.add("faded");
      }
      return;
    }
  }

  function renderLegend(){
    legendEl.innerHTML = "";
    if(currentFilter === "decade"){
      var decades = allDecadesPresent();
      if(!decades.length){
        legendEl.innerHTML = '<span>No release years tracked yet.</span>';
        return;
      }
      decades.forEach(function(d){
        var item = document.createElement("span");
        item.className = "lg-item";
        item.innerHTML = '<span class="sw" style="background:'+decadeColor(d)+'"></span>'+d+'s';
        legendEl.appendChild(item);
      });
    } else if(currentFilter === "all"){
      var items = [
        ["untracked", "#0c0c0f", "Untracked"],
        ["wishlist", "#232b38", "Wishlist"],
        ["owned", "#1a1a1b", "Owned"],
        ["watched", "rgba(var(--ar),var(--ag),var(--ab),.55)", "Watched"],
        ["owned-watched", "rgb(var(--ar),var(--ag),var(--ab))", "Owned + Watched"]
      ];
      items.forEach(function(it){
        var item = document.createElement("span");
        item.className = "lg-item";
        item.innerHTML = '<span class="sw" style="background:'+it[1]+'"></span>'+it[2];
        legendEl.appendChild(item);
      });
    }
  }

  function updateHeaderCounts(){
    var c = computeCounts();
    document.getElementById("headerCounts").innerHTML =
      '<b>'+c.owned+'</b> owned · <b>'+c.watched+'</b> watched · <b>'+c.wishlist+'</b> wishlist · of <b>'+state.config.maxSpine+'</b>';
  }

  /* ===================== STATS ===================== */
  function computeCounts(){
    var owned=0, watched=0, wishlist=0, ownedWatched=0, untracked=0;
    var max = state.config.maxSpine;
    for(var n=1;n<=max;n++){
      var e = getEntry(n);
      var s = statusOf(e);
      if(s==="owned"){ owned++; }
      else if(s==="watched"){ watched++; }
      else if(s==="owned-watched"){ owned++; watched++; ownedWatched++; }
      else if(s==="wishlist"){ wishlist++; }
      else { untracked++; }
    }
    return { owned:owned, watched:watched, wishlist:wishlist, ownedWatched:ownedWatched, untracked:untracked, max:max };
  }

  function decadeBreakdown(){
    var buckets = {};
    Object.keys(state.entries).forEach(function(k){
      var e = state.entries[k];
      if(!e.year) return;
      var d = decadeOf(e.year);
      buckets[d] = buckets[d] || { owned:0, watched:0, wishlist:0, other:0, total:0 };
      var s = statusOf(e);
      if(s==="owned"){ buckets[d].owned++; }
      else if(s==="watched"){ buckets[d].watched++; }
      else if(s==="owned-watched"){ buckets[d].owned++; buckets[d].watched++; }
      else if(s==="wishlist"){ buckets[d].wishlist++; }
      else { buckets[d].other++; }
      buckets[d].total++;
    });
    return Object.keys(buckets).map(Number).sort(function(a,b){return a-b;}).map(function(d){
      return Object.assign({decade:d}, buckets[d]);
    });
  }

  function longestWatchedRun(){
    var max = state.config.maxSpine;
    var best = {start:0,end:0,len:0}, curStart=null, curLen=0;
    for(var n=1;n<=max;n++){
      var e = getEntry(n);
      if(e && e.watched){
        if(curStart===null) curStart = n;
        curLen++;
        if(curLen > best.len){ best = {start:curStart, end:n, len:curLen}; }
      } else {
        curStart = null; curLen = 0;
      }
    }
    return best;
  }

  function largestGaps(topN){
    var max = state.config.maxSpine;
    var gaps = [];
    var curStart=null, curLen=0;
    for(var n=1;n<=max;n++){
      var e = getEntry(n);
      var watched = e && e.watched;
      if(!watched){
        if(curStart===null) curStart = n;
        curLen++;
      } else {
        if(curLen>0) gaps.push({start:curStart, end:n-1, len:curLen});
        curStart=null; curLen=0;
      }
    }
    if(curLen>0) gaps.push({start:curStart, end:max, len:curLen});
    gaps.sort(function(a,b){ return b.len - a.len; });
    return gaps.slice(0, topN||5);
  }

  function renderStats(){
    var c = computeCounts();
    var ownedPct = c.max ? (c.owned/c.max*100) : 0;
    var watchedPct = c.max ? (c.watched/c.max*100) : 0;
    var watchedOfOwnedPct = c.owned ? (c.ownedWatched/c.owned*100) : 0;
    var decades = decadeBreakdown();
    var run = longestWatchedRun();
    var gaps = largestGaps(5);

    var html = "";
    html += '<div class="stat-grid">'+
      statCard(ownedPct.toFixed(1)+"%","Owned")+
      statCard(watchedPct.toFixed(1)+"%","Watched")+
      statCard(watchedOfOwnedPct.toFixed(1)+"%","Watched of Owned")+
      '</div>';

    html += '<div class="subhead">Counts</div><div class="count-list">'+
      countRow("#1a1a1b","Owned (incl. watched)", c.owned)+
      countRow("rgba(var(--ar),var(--ag),var(--ab),.55)","Watched (incl. owned)", c.watched)+
      countRow("rgb(var(--ar),var(--ag),var(--ab))","Owned + Watched", c.ownedWatched)+
      countRow("#232b38","Wishlist", c.wishlist)+
      countRow("#0c0c0f","Untracked", c.untracked)+
      '</div>';

    html += '<div class="subhead">By Decade</div>';
    if(!decades.length){
      html += '<div class="hint">No release years tracked yet — import or add years to see this.</div>';
    } else {
      decades.forEach(function(d){
        var segs = decadeSegmentHtml(d);
        html += '<div class="decade-row"><div class="dy">'+d.decade+'s</div><div class="decade-bar">'+segs+'</div><div class="dt">'+d.total+'</div></div>';
      });
    }

    html += '<div class="subhead">Longest Watched Run</div>';
    html += run.len ? '<div class="hint">Spine #'+run.start+' &ndash; #'+run.end+' &nbsp;('+run.len+' in a row)</div>' : '<div class="hint">No watched titles yet.</div>';

    html += '<div class="subhead">Biggest Gaps (unwatched stretches)</div>';
    if(!gaps.length || gaps[0].len === state.config.maxSpine){
      html += '<div class="hint">Nothing watched yet, or no gaps — the whole wall is one stretch.</div>';
    }
    gaps.forEach(function(g){
      html += '<div class="gap-item"><span>#'+g.start+' &ndash; #'+g.end+'</span><span>'+g.len+' spines</span></div>';
    });

    document.getElementById("drawerBody").innerHTML = html;
  }

  function decadeSegmentHtml(d){
    // recompute both-count for this decade precisely
    var owned=0, watched=0, both=0, wishlist=0, other=0;
    Object.keys(state.entries).forEach(function(k){
      var e = state.entries[k];
      if(!e.year || decadeOf(e.year) !== d.decade) return;
      if(e.owned && e.watched) both++;
      else if(e.owned) owned++;
      else if(e.watched) watched++;
      else if(e.wishlist) wishlist++;
      else other++;
    });
    var total = owned+watched+both+wishlist+other || 1;
    function seg(n,color){ return n>0 ? '<span style="width:'+(n/total*100)+'%;background:'+color+'"></span>' : ''; }
    return seg(both,"rgb(var(--ar),var(--ag),var(--ab))") +
           seg(watched,"rgba(var(--ar),var(--ag),var(--ab),.55)") +
           seg(owned,"#3a3a3c") +
           seg(wishlist,"#465264") +
           seg(other,"#1c1c1f");
  }

  function statCard(num, lbl){
    return '<div class="stat-card"><div class="num">'+num+'</div><div class="lbl">'+lbl+'</div></div>';
  }
  function countRow(color, name, val){
    return '<div class="cl-row"><span class="sw" style="background:'+color+'"></span><span class="cl-name">'+name+'</span><span class="cl-val">'+val+'</span></div>';
  }

  /* ===================== DRAWER PLUMBING ===================== */
  var overlay = document.getElementById("overlay");
  var drawer = document.getElementById("drawer");
  var drawerTitle = document.getElementById("drawerTitle");
  var drawerBody = document.getElementById("drawerBody");

  function openDrawer(title){
    drawerTitle.textContent = title;
    overlay.classList.add("open");
    drawer.classList.add("open");
  }
  function closeDrawer(){
    overlay.classList.remove("open");
    drawer.classList.remove("open");
  }
  overlay.addEventListener("click", closeDrawer);
  document.getElementById("drawerClose").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function(e){ if(e.key==="Escape") closeDrawer(); });

  /* ===================== DETAIL DRAWER ===================== */
  function openDetail(spine){
    var e = getEntry(spine) || {};
    openDrawer("Spine");
    var rating = e.rating || 0;
    drawerBody.innerHTML =
      '<div style="display:flex;align-items:center;gap:12px;">'+
        '<div class="spine-badge">#'+spine+'</div>'+
        '<div style="flex:1;"><div class="field" style="margin:0;"><input type="text" id="fTitle" placeholder="Title" value="'+escAttr(e.title||"")+'"></div></div>'+
      '</div>'+
      '<div class="row2">'+
        '<div class="field"><label>Year</label><input type="number" id="fYear" placeholder="e.g. 1957" value="'+(e.year||"")+'"></div>'+
        '<div class="field"><label>Director</label><input type="text" id="fDirector" placeholder="Director" value="'+escAttr(e.director||"")+'"></div>'+
      '</div>'+
      '<div class="field"><label>Status</label>'+
        '<div class="toggles">'+
          '<button type="button" class="toggle'+(e.owned?" on":"")+'" data-key="owned">Owned</button>'+
          '<button type="button" class="toggle'+(e.watched?" on":"")+'" data-key="watched">Watched</button>'+
          '<button type="button" class="toggle'+(e.wishlist?" on":"")+'" data-key="wishlist">Wishlist</button>'+
        '</div>'+
      '</div>'+
      '<div class="field"><label>Rating</label><div class="stars" id="starRow"></div></div>'+
      '<div class="field"><label>Note</label><textarea id="fNote" placeholder="Notes...">'+esc(e.note||"")+'</textarea></div>'+
      '<div class="btn-row"><button class="btn primary full" id="saveBtn">Save</button><button class="btn danger" id="clearBtn">Clear</button></div>';

    var toggleState = { owned: !!e.owned, watched: !!e.watched, wishlist: !!e.wishlist };
    Array.prototype.forEach.call(drawerBody.querySelectorAll(".toggle"), function(btn){
      btn.addEventListener("click", function(){
        var key = btn.dataset.key;
        toggleState[key] = !toggleState[key];
        btn.classList.toggle("on", toggleState[key]);
      });
    });

    var starRow = document.getElementById("starRow");
    var curRating = rating;
    function renderStars(){
      starRow.innerHTML = "";
      for(var i=1;i<=5;i++){
        var s = document.createElement("button");
        s.type = "button";
        s.className = "star"+(i<=curRating ? " on":"");
        s.textContent = "★";
        s.addEventListener("click", (function(i){ return function(){
          curRating = (curRating === i) ? 0 : i;
          renderStars();
        };})(i));
        starRow.appendChild(s);
      }
    }
    renderStars();

    document.getElementById("saveBtn").addEventListener("click", function(){
      var data = {
        title: document.getElementById("fTitle").value.trim(),
        year: parseInt(document.getElementById("fYear").value,10) || null,
        director: document.getElementById("fDirector").value.trim(),
        owned: toggleState.owned,
        watched: toggleState.watched,
        wishlist: toggleState.wishlist,
        rating: curRating || null,
        note: document.getElementById("fNote").value.trim()
      };
      setEntry(spine, data);
      renderGrid();
      updateHeaderCounts();
      closeDrawer();
    });
    document.getElementById("clearBtn").addEventListener("click", function(){
      if(confirm("Clear all data for spine #"+spine+"?")){
        setEntry(spine, null);
        renderGrid();
        updateHeaderCounts();
        closeDrawer();
      }
    });
  }

  function esc(s){ return String(s).replace(/[&<>]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c]; }); }
  function escAttr(s){ return esc(s).replace(/"/g,"&quot;"); }

  /* ===================== SETTINGS DRAWER ===================== */
  var ACCENT_PRESETS = ["#F26419","#3AA0FF","#E4C580","#7ED957","#D64550","#B58BF5"];

  function openSettings(){
    openDrawer("Settings");
    drawerBody.innerHTML =
      '<div class="field"><label>Max spine number</label><input type="number" id="sMax" value="'+state.config.maxSpine+'" min="1"></div>'+
      '<div class="field"><label>Columns per row</label><input type="number" id="sCols" value="'+state.config.cols+'" min="5" max="100"></div>'+
      '<div class="field"><label>Accent color</label>'+
        '<div class="swatch-row">'+
          '<input type="color" id="sAccent" value="'+state.config.accent+'">'+
          ACCENT_PRESETS.map(function(c){ return '<button type="button" class="preset" data-c="'+c+'" style="background:'+c+'"></button>'; }).join("")+
        '</div>'+
      '</div>'+
      '<div class="btn-row"><button class="btn primary full" id="sSave">Apply</button></div>'+
      '<div class="subhead" style="margin-top:10px;">Backup</div>'+
      '<div class="btn-row"><button class="btn full" id="exportBtn">Export JSON</button><button class="btn full" id="importJsonBtn">Import JSON</button></div>'+
      '<input type="file" id="importJsonFile" accept="application/json" style="display:none;">'+
      '<div class="hint">Export creates a full backup of your wall (titles, statuses, ratings, notes, settings). Import replaces current data after confirmation.</div>'+
      '<div class="subhead" style="margin-top:10px;">Danger zone</div>'+
      '<button class="btn danger full" id="resetBtn">Erase all data</button>';

    Array.prototype.forEach.call(drawerBody.querySelectorAll(".preset"), function(btn){
      btn.addEventListener("click", function(){ document.getElementById("sAccent").value = btn.dataset.c; });
    });

    document.getElementById("sSave").addEventListener("click", function(){
      var newMax = parseInt(document.getElementById("sMax").value,10) || DEFAULT_CONFIG.maxSpine;
      var newCols = parseInt(document.getElementById("sCols").value,10) || DEFAULT_CONFIG.cols;
      var newAccent = document.getElementById("sAccent").value || DEFAULT_CONFIG.accent;
      state.config.maxSpine = newMax;
      state.config.cols = newCols;
      state.config.accent = newAccent;
      saveState();
      applyAccent(newAccent);
      renderGrid();
      updateHeaderCounts();
      closeDrawer();
    });

    document.getElementById("exportBtn").addEventListener("click", function(){
      var blob = new Blob([JSON.stringify(state, null, 2)], {type:"application/json"});
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "spine-wall-backup-"+(new Date().toISOString().slice(0,10))+".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    document.getElementById("importJsonBtn").addEventListener("click", function(){
      document.getElementById("importJsonFile").click();
    });
    document.getElementById("importJsonFile").addEventListener("change", function(e){
      var file = e.target.files[0];
      if(!file) return;
      var reader = new FileReader();
      reader.onload = function(){
        try{
          var parsed = JSON.parse(reader.result);
          if(!parsed.entries) throw new Error("Missing entries");
          if(confirm("This will replace all current data with the imported backup. Continue?")){
            state = { version:1, config: Object.assign({}, DEFAULT_CONFIG, parsed.config||{}), entries: parsed.entries||{} };
            saveState();
            applyAccent(state.config.accent);
            renderGrid();
            updateHeaderCounts();
            closeDrawer();
          }
        }catch(err){
          alert("Could not read that file as a Spine Wall backup.");
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("resetBtn").addEventListener("click", function(){
      if(confirm("Erase ALL Spine Wall data? This cannot be undone.")){
        state = { version:1, config: Object.assign({}, DEFAULT_CONFIG), entries:{} };
        saveState();
        applyAccent(state.config.accent);
        renderGrid();
        updateHeaderCounts();
        closeDrawer();
      }
    });
  }

  /* ===================== CSV IMPORT ===================== */
  function parseCSV(text){
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for(var i=0;i<text.length;i++){
      var c = text[i];
      if(inQuotes){
        if(c === '"'){
          if(text[i+1] === '"'){ field += '"'; i++; }
          else { inQuotes = false; }
        } else { field += c; }
      } else {
        if(c === '"'){ inQuotes = true; }
        else if(c === ','){ row.push(field); field = ""; }
        else if(c === '\n'){ row.push(field); rows.push(row); row = []; field = ""; }
        else { field += c; }
      }
    }
    if(field.length || row.length){ row.push(field); rows.push(row); }
    rows = rows.filter(function(r){ return !(r.length===1 && r[0]==="") ; });
    if(!rows.length) return { headers:[], rows:[] };
    return { headers: rows[0], rows: rows.slice(1) };
  }

  function truthy(v){
    if(v == null) return false;
    var s = String(v).trim().toLowerCase();
    if(s === "") return false;
    return !["0","no","false","n","-","none"].includes(s);
  }

  var FIELD_GUESSES = {
    spine: ["spine","spine #","spine no","spine number","#","catalog","catalog number","catalog #"],
    title: ["title","name","film","movie"],
    year: ["year","release year","released"],
    director: ["director","directed by"],
    owned: ["owned","own","have","physical","collection"],
    watched: ["watched","seen","viewed","streaming","streamed"],
    wishlist: ["wishlist","want","wanted","wish list"]
  };
  function guessField(headers, field){
    var candidates = FIELD_GUESSES[field];
    for(var i=0;i<headers.length;i++){
      var h = headers[i].trim().toLowerCase();
      if(candidates.indexOf(h) !== -1) return headers[i];
    }
    for(var j=0;j<headers.length;j++){
      var hh = headers[j].trim().toLowerCase();
      for(var k=0;k<candidates.length;k++){
        if(hh.indexOf(candidates[k]) !== -1) return headers[j];
      }
    }
    return "";
  }

  var pendingCSV = null;

  function openImport(){
    openDrawer("Import CSV");
    drawerBody.innerHTML =
      '<div class="drop" id="dropZone">Drag a CSV here, or <label style="color:rgb(var(--ar),var(--ag),var(--ab));cursor:pointer;">browse<input type="file" id="csvFile" accept=".csv,text/csv" style="display:none;"></label></div>'+
      '<div id="mapArea"></div>';

    var dropZone = document.getElementById("dropZone");
    ["dragenter","dragover"].forEach(function(evt){
      dropZone.addEventListener(evt, function(e){ e.preventDefault(); dropZone.classList.add("drag"); });
    });
    ["dragleave","drop"].forEach(function(evt){
      dropZone.addEventListener(evt, function(e){ e.preventDefault(); dropZone.classList.remove("drag"); });
    });
    dropZone.addEventListener("drop", function(e){
      var file = e.dataTransfer.files[0];
      if(file) readCSVFile(file);
    });
    document.getElementById("csvFile").addEventListener("change", function(e){
      var file = e.target.files[0];
      if(file) readCSVFile(file);
    });
  }

  function readCSVFile(file){
    var reader = new FileReader();
    reader.onload = function(){
      pendingCSV = parseCSV(reader.result);
      if(!pendingCSV.headers.length){
        document.getElementById("mapArea").innerHTML = '<div class="msg err">Could not find any columns in that file.</div>';
        return;
      }
      renderMapping();
    };
    reader.readAsText(file);
  }

  var TARGET_FIELDS = [
    ["spine","Spine # *", true],
    ["title","Title", false],
    ["year","Year", false],
    ["director","Director", false],
    ["owned","Owned", false],
    ["watched","Watched", false],
    ["wishlist","Wishlist", false]
  ];

  function renderMapping(){
    var headers = pendingCSV.headers;
    var opts = '<option value="">-- ignore --</option>' + headers.map(function(h){ return '<option value="'+escAttr(h)+'">'+esc(h)+'</option>'; }).join("");
    var rowsHtml = TARGET_FIELDS.map(function(f){
      var guess = guessField(headers, f[0]);
      return '<tr><td>'+f[1]+'</td><td><select data-field="'+f[0]+'" class="mapSelect">'+opts+'</select></td></tr>';
    }).join("");

    var area = document.getElementById("mapArea");
    area.innerHTML =
      '<div class="hint">'+pendingCSV.rows.length+' rows detected. Map your columns below, then preview and import.</div>'+
      '<table class="mapping">'+rowsHtml+'</table>'+
      '<div class="btn-row"><button class="btn primary full" id="previewBtn">Preview</button></div>'+
      '<div id="previewArea"></div>';

    Array.prototype.forEach.call(area.querySelectorAll(".mapSelect"), function(sel){
      var guess = guessField(headers, sel.dataset.field);
      if(guess) sel.value = guess;
    });

    document.getElementById("previewBtn").addEventListener("click", doPreview);
  }

  function currentMapping(){
    var map = {};
    Array.prototype.forEach.call(document.querySelectorAll(".mapSelect"), function(sel){
      map[sel.dataset.field] = sel.value;
    });
    return map;
  }

  function buildImportRows(map){
    var headers = pendingCSV.headers;
    var idx = {};
    Object.keys(map).forEach(function(f){
      idx[f] = map[f] ? headers.indexOf(map[f]) : -1;
    });
    var out = [];
    var skipped = 0;
    pendingCSV.rows.forEach(function(r){
      var spineRaw = idx.spine > -1 ? r[idx.spine] : null;
      var spine = parseInt(String(spineRaw||"").replace(/[^0-9]/g,""),10);
      if(!spine || spine < 1){ skipped++; return; }
      var rec = { spine: spine };
      if(idx.title > -1) rec.title = (r[idx.title]||"").trim();
      if(idx.year > -1){ var y = parseInt(String(r[idx.year]||"").replace(/[^0-9]/g,""),10); if(y) rec.year = y; }
      if(idx.director > -1) rec.director = (r[idx.director]||"").trim();
      if(idx.owned > -1) rec.owned = truthy(r[idx.owned]);
      if(idx.watched > -1) rec.watched = truthy(r[idx.watched]);
      if(idx.wishlist > -1) rec.wishlist = truthy(r[idx.wishlist]);
      out.push(rec);
    });
    return { rows: out, skipped: skipped };
  }

  function doPreview(){
    var map = currentMapping();
    if(!map.spine){
      document.getElementById("previewArea").innerHTML = '<div class="msg err">You must map a Spine # column.</div>';
      return;
    }
    var built = buildImportRows(map);
    var sample = built.rows.slice(0,5).map(function(r){ return JSON.stringify(r); }).join("\n");
    document.getElementById("previewArea").innerHTML =
      '<div class="msg ok">'+built.rows.length+' rows ready to import'+(built.skipped? " ("+built.skipped+" skipped — no valid spine #)":"")+'.</div>'+
      '<div class="preview">'+esc(sample || "(no rows)")+'</div>'+
      '<div class="btn-row" style="margin-top:10px;"><button class="btn primary full" id="commitBtn">Import '+built.rows.length+' titles</button></div>';
    document.getElementById("commitBtn").addEventListener("click", function(){ commitImport(built.rows); });
  }

  function commitImport(rows){
    var maxSeen = state.config.maxSpine;
    rows.forEach(function(r){
      var existing = getEntry(r.spine) || {};
      var merged = Object.assign({}, existing, r);
      delete merged.spine;
      setEntry(r.spine, merged);
      if(r.spine > maxSeen) maxSeen = r.spine;
    });
    if(maxSeen > state.config.maxSpine){
      state.config.maxSpine = maxSeen;
    }
    saveState();
    renderGrid();
    updateHeaderCounts();
    document.getElementById("previewArea").innerHTML = '<div class="msg ok">Imported '+rows.length+' titles.</div>';
  }

  /* ===================== EVENTS ===================== */
  wallEl.addEventListener("click", function(e){
    var btn = e.target.closest(".sq");
    if(!btn) return;
    openDetail(parseInt(btn.dataset.spine,10));
  });

  document.getElementById("statsBtn").addEventListener("click", function(){
    openDrawer("Stats");
    renderStats();
  });
  document.getElementById("importBtn").addEventListener("click", openImport);
  document.getElementById("settingsBtn").addEventListener("click", openSettings);

  document.getElementById("filterSelect").addEventListener("change", function(e){
    currentFilter = e.target.value;
    renderGrid();
  });

  document.getElementById("zoomRange").addEventListener("input", function(e){
    zoom = parseFloat(e.target.value);
    wallEl.style.setProperty("--zoom", zoom);
  });

  document.getElementById("jumpBtn").addEventListener("click", jumpToSpine);
  document.getElementById("jumpInput").addEventListener("keydown", function(e){ if(e.key==="Enter") jumpToSpine(); });
  function jumpToSpine(){
    var n = parseInt(document.getElementById("jumpInput").value,10);
    if(!n || n<1 || n>state.config.maxSpine) return;
    var el = wallEl.querySelector('.sq[data-spine="'+n+'"]');
    if(el){
      el.scrollIntoView({behavior:"smooth", block:"center", inline:"center"});
      el.style.outline = "2px solid rgb(var(--ar),var(--ag),var(--ab))";
      setTimeout(function(){ el.style.outline = ""; }, 1200);
    }
  }

  /* ===================== INIT ===================== */
  applyAccent(state.config.accent);
  renderGrid();
  updateHeaderCounts();

  if("serviceWorker" in navigator){
    window.addEventListener("load", function(){
      navigator.serviceWorker.register("sw.js").catch(function(err){
        console.warn("Spine Wall: service worker registration failed", err);
      });
    });
  }

  // expose for debugging / potential automated tests
  window.__spineWall = { state: state, computeCounts: computeCounts, longestWatchedRun: longestWatchedRun, largestGaps: largestGaps, parseCSV: parseCSV, decadeBreakdown: decadeBreakdown };
})();
