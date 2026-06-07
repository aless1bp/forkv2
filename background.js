importScripts('sw.bundle.hdh2cnbfpdin.js');

var HEALTH_CHECK_INTERVAL = 30000;
var HEALTH_SERVICES = {
  xtts:     { url: 'http://127.0.0.1:8020/health',   state: 'unknown' },
  edgetts:  { url: 'http://127.0.0.1:8021/voices',   state: 'unknown' },
  whisper:  { url: 'http://127.0.0.1:8022/ready',    state: 'unknown' },
  ollama:   { url: 'http://127.0.0.1:11434/api/tags', state: 'unknown' }
};

function runHealthChecks(){
  var results = {};
  var pending = 0;
  for(var key in HEALTH_SERVICES){
    (function(k){
      pending++;
      var svc = HEALTH_SERVICES[k];
      fetch(svc.url, { signal: AbortSignal.timeout(3000) })
        .then(function(r){ svc.state = r.ok ? 'connected' : 'error'; })
        .catch(function(){ svc.state = 'disconnected'; })
        .finally(function(){
          results[k] = svc.state;
          pending--;
          if(pending === 0){
            try { chrome.storage.local.set({yss_health: results}); } catch(e){}
          }
        });
    })(key);
  }
}

// Run health checks on install and periodically
chrome.runtime.onInstalled.addListener(function(){ runHealthChecks(); });
setInterval(runHealthChecks, HEALTH_CHECK_INTERVAL);

function doOllamaFetch(url, headers, bodyStr, onDone, signal){
  console.log('[Ollama] URL:', url);
  console.log('[Ollama] Method: POST');
  console.log('[Ollama] Headers:', JSON.stringify(headers));
  console.log('[Ollama] Body:', bodyStr);
  var opts = { method: 'POST', headers: headers, body: bodyStr };
  if(signal) opts.signal = signal;
  fetch(url, opts).then(function(r){
    console.log('[Ollama] Response status:', r.status);
    return r.text().then(function(txt){
      console.log('[Ollama] Response text:', txt.substring(0,500));
      if(!r.ok) throw new Error('HTTP ' + r.status + ' :: ' + (txt || r.statusText));
      try { return JSON.parse(txt); } catch(e){ throw new Error('Invalid JSON: ' + txt.substring(0,200)); }
    });
  }).then(function(data){
    console.log('[Ollama] Success, response:', (data.response || '').trim().substring(0,200));
    onDone(null, {ok: true, response: (data.response || '').trim()});
  }).catch(function(err){
    console.log('[Ollama] Error:', err.message);
    onDone(err, null);
  });
}

chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse){
  if(msg.action === 'tts_speak'){
    if(typeof chrome.tts !== 'undefined' && chrome.tts.speak){
      chrome.tts.speak(msg.text, {
        lang: msg.lang || 'en-US',
        rate: msg.rate || 1.0,
        pitch: msg.pitch || 1.0,
        volume: msg.volume || 1.0,
        voiceName: msg.voiceName || '',
        onEvent: function(evt){
          if(evt.type === 'end' || evt.type === 'interrupted' || evt.type === 'cancelled' || evt.type === 'error'){
            try { chrome.tabs.sendMessage(sender.tab.id, { action: 'tts_done', id: msg.id }); } catch(e){}
          }
        }
      });
      sendResponse({ok: true});
    } else {
      sendResponse({ok: false, error: 'chrome.tts not available'});
    }
    return true;
  }

  if(msg.action === 'tts_stop'){
    if(typeof chrome.tts !== 'undefined' && chrome.tts.stop){
      chrome.tts.stop();
    }
    sendResponse({ok: true});
    return true;
  }

  if(msg.action === 'ollama_generate'){
    var primaryUrl = msg.url || 'http://127.0.0.1:11434/api/generate';
    var headers = { 'Content-Type': 'application/json' };
    var bodyStr = JSON.stringify(msg.payload);
    // [YSS-FIX-BUG-L1] Timeout total de 20s para ambos intentos combinados
    var TOTAL_TIMEOUT_MS = 20000;
    var startTime = Date.now();
    var controller = new AbortController();
    var timeoutId = setTimeout(function(){ controller.abort(); }, TOTAL_TIMEOUT_MS);

    doOllamaFetch(primaryUrl, headers, bodyStr, function(err, res){
      if(err && primaryUrl.indexOf('127.0.0.1') !== -1){
        var elapsed = Date.now() - startTime;
        var remaining = TOTAL_TIMEOUT_MS - elapsed - 500; // 500ms buffer
        if(remaining <= 0){
          clearTimeout(timeoutId);
          sendResponse({ok: false, error: 'Ollama total timeout exceeded'});
          return;
        }
        var fallbackUrl = primaryUrl.replace('127.0.0.1', 'localhost');
        console.log('[Ollama] Retrying with:', fallbackUrl, '(remaining:', remaining + 'ms)');
        var c2 = new AbortController();
        var t2 = setTimeout(function(){ c2.abort(); }, remaining);
        doOllamaFetch(fallbackUrl, headers, bodyStr, function(err2, res2){
          clearTimeout(timeoutId);
          clearTimeout(t2);
          sendResponse(err2 ? {ok: false, error: err2.message} : res2);
        }, c2.signal);
      } else {
        clearTimeout(timeoutId);
        sendResponse(err ? {ok: false, error: err.message} : res);
      }
    }, controller.signal);
    return true;
  }

  if(msg.action === 'YSS_GET_STATE'){
    try {
      chrome.tabs.sendMessage(sender.tab.id, { action: 'YSS_GET_STATE' }, function(response){
        sendResponse(response || {ok: false, error: 'no response from content script'});
      });
    } catch(e) {
      sendResponse({ok: false, error: e.message});
    }
    return true;
  }

  if(msg.action === 'YSS_SET_MODE'){
    try {
      chrome.tabs.sendMessage(sender.tab.id, { action: 'YSS_SET_MODE', mode: msg.mode }, function(response){
        sendResponse(response || {ok: true});
      });
    } catch(e) {
      sendResponse({ok: false, error: e.message});
    }
    return true;
  }

  if(msg.action === 'YSS_PING_TTS_SERVER'){
    var ttsUrl = msg.url || 'http://127.0.0.1:8020/health';
    fetch(ttsUrl, { signal: AbortSignal.timeout(3000) })
      .then(function(r){
        sendResponse({ok: r.ok, status: r.status});
      })
      .catch(function(e){
        sendResponse({ok: false, error: e.message});
      });
    return true;
  }

  if(msg.action === 'translate_text'){
    translateText(msg.text, msg.sourceLang, msg.targetLang, msg.endpoint).then(function(result){
      sendResponse({translatedText: result});
    }).catch(function(err){
      sendResponse({error: err.message || 'Translation failed'});
    });
    return true;
  }
});

function translateText(text, sourceLang, targetLang, endpoint) {
  var payload = {
    q: text,
    source: sourceLang || 'auto',
    target: targetLang,
    format: 'text'
  };

  if (endpoint) {
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function(response){
      if(!response.ok) throw new Error('Translation endpoint error ' + response.status);
      return response.json();
    }).then(function(data){
      return data.translatedText || data.result || data.translation || '';
    });
  }

  var url = 'https://libretranslate.de/translate';
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).then(function(response){
    if(!response.ok) throw new Error('LibreTranslate error ' + response.status);
    return response.json();
  }).then(function(data){
    return data.translatedText || '';
  });
}
