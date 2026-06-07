(function(){
  if(!window.YSS) window.YSS = {};

  window.YSS.DubbingEngine = {
    state: 'IDLE',
    mode: 'soft_dub',
    video: null,
    audioCtx: null,
    currentTime: 0,
    drift: 0,
    latency: 0,

    config: {
      preloadMs: 800,
      maxDrift: 300,
      interBatchPauseMs: 400,
      cooldownMs: 30000,
      maxRetries: 3
    },

    clients: {},
    _scheduled: [],
    _spokenRegistry: new Map(),
    _pipeline: null,
    _interval: null,

    init: function(video){
      if(!video) return;
      this.video = video;
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      this.state = 'READY';
      this._startMonitor();
      console.log('[DubbingEngine] Initialized');
      this._notifyUI();
    },

    setMode: function(mode, video){
      this.mode = mode;
      var v = video || this.video;
      if(!v) return;
      v.muted = true;
      v.volume = 0;
    },

    setPipeline: function(pipelineName){
      this._pipeline = pipelineName;
    },

    onSubtitle: function(sub){
      if(!sub || !sub.text || sub.text.length < 2) return;
      var key = sub.text.substring(0, 80);
      var now = Date.now();
      var last = this._spokenRegistry.get(key);
      if(last && now - last < this.config.cooldownMs) return;
      this._spokenRegistry.set(key, now);
      this._scheduleSub(sub);
    },

    _scheduleSub: function(sub){
      var scheduleTime = Math.max(0, (sub.time || 0) - this.config.preloadMs);
      this._scheduled.push({
        sub: sub,
        scheduleTime: scheduleTime,
        state: 'pending'
      });
      this._scheduled.sort(function(a,b){ return a.scheduleTime - b.scheduleTime; });
    },

    speak: function(text, lang, callback){
      var self = this;
      self.state = 'SPEAKING';
      self._notifyUI();

      function tryXTTS(){
        if(self.clients.xtts && self.clients.xtts.ready){
          self.clients.xtts.speak(text, lang, function(err){
            if(err){
              console.warn('[DubbingEngine] XTTS failed, fallback to EdgeTTS:', err);
              tryEdgeTTS();
            } else {
              if(callback) callback();
              self.state = 'READY';
              self._notifyUI();
            }
          });
        } else {
          tryEdgeTTS();
        }
      }

      function tryEdgeTTS(){
        if(self.clients.edgeTts && self.clients.edgeTts.ready){
          self.clients.edgeTts.speak(text, lang, function(err){
            if(err){
              console.warn('[DubbingEngine] EdgeTTS failed, fallback to browser:', err);
              tryBrowser();
            } else {
              if(callback) callback();
              self.state = 'READY';
              self._notifyUI();
            }
          });
        } else {
          tryBrowser();
        }
      }

      function tryBrowser(){
        var u = new SpeechSynthesisUtterance(text);
        u.lang = lang || 'es-ES';
        if(window.YSS && window.YSS._currentVoiceName){
          var voices = window.speechSynthesis.getVoices();
          for(var vi = 0; vi < voices.length; vi++){
            if(voices[vi].name === window.YSS._currentVoiceName){
              u.voice = voices[vi];
              break;
            }
          }
        }
        u.onend = function(){
          if(callback) callback();
          self.state = 'READY';
          self._notifyUI();
        };
        u.onerror = function(){
          if(callback) callback();
          self.state = 'READY';
          self._notifyUI();
        };
        window.speechSynthesis.speak(u);
      }

      tryXTTS();
    },

    _startMonitor: function(){
      var self = this;
      if(self._interval) clearInterval(self._interval);
      self._interval = setInterval(function(){
        if(!self.video || self.video.ended){
          self.state = 'IDLE';
          self._notifyUI();
          return;
        }
        var ct = self.video.currentTime * 1000;
        self.currentTime = ct;
        self._processSchedule(ct);
      }, 100);
    },

    _processSchedule: function(nowMs){
      var self = this;
      var ready = [];
      var remaining = [];
      for(var i = 0; i < self._scheduled.length; i++){
        var item = self._scheduled[i];
        if(item.state === 'pending' && nowMs >= item.scheduleTime){
          ready.push(item);
        } else {
          remaining.push(item);
        }
      }
      self._scheduled = remaining;
      for(var j = 0; j < ready.length; j++){
        self._speakScheduled(ready[j]);
      }
    },

    _speakScheduled: function(item){
      var self = this;
      var sub = item.sub;
      var lang = sub.lang || 'es-ES';
      self.speak(sub.text, lang, function(){
        self.latency = Date.now() - (sub.time || 0);
        self.drift = self.latency;
        if(Math.abs(self.drift) > self.config.maxDrift){
          console.warn('[DubbingEngine] Drift >300ms:', self.drift);
        }
      });
    },

    setClient: function(name, client){
      this.clients[name] = client;
    },

    _notifyUI: function(){
      try {
        chrome.storage.local.set({ 'yss_engine_state': {
          state: this.state,
          mode: this.mode,
          drift: this.drift,
          latency: this.latency,
          whisper: this.clients.whisper ? this.clients.whisper.state : 'N/A',
          ollama: this.clients.ollama ? this.clients.ollama.state : 'N/A',
          tts: this.clients.xtts && this.clients.xtts.ready ? 'XTTS' : (this.clients.edgeTts && this.clients.edgeTts.ready ? 'EdgeTTS' : 'Browser')
        }});
      } catch(e){}
    },

    getState: function(){
      return {
        state: this.state,
        mode: this.mode,
        drift: this.drift,
        latency: this.latency,
        whisper: this.clients.whisper ? this.clients.whisper.state : 'N/A',
        ollama: this.clients.ollama ? this.clients.ollama.state : 'N/A',
        tts: this.clients.xtts && this.clients.xtts.ready ? 'XTTS' : (this.clients.edgeTts && this.clients.edgeTts.ready ? 'EdgeTTS' : 'Browser'),
        scheduled: this._scheduled.length
      };
    },

    destroy: function(){
      if(this._interval) clearInterval(this._interval);
      if(this.audioCtx) this.audioCtx.close();
      this._scheduled = [];
      this.state = 'IDLE';
      this.video = null;
    }
  };
})();
