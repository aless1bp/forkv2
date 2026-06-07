(function(){
  if(!window.YSS) window.YSS = {};

  window.YSS.EdgeTTSClient = {
    state: 'DISCONNECTED',
    ready: false,
    url: 'http://127.0.0.1:8021',
    _audioEl: null,
    _queue: [],
    _playing: false,

    init: function(url){
      this.url = url || this.url;
      this._audioEl = new Audio();
      this._audioEl.volume = 1;
      var self = this;
      this._audioEl.onended = function(){ self._next(); };
      this._audioEl.onerror = function(){ self._next(); };
      this._checkConnection();
    },

    _checkConnection: function(retries, delay){
      var self = this;
      retries = retries || 0;
      delay = delay || 500;
      fetch(this.url + '/voices', { signal: AbortSignal.timeout(3000) })
        .then(function(r){
          if(r.ok){
            self.ready = true;
            self.state = 'CONNECTED';
            console.log('[EdgeTTS] Connected');
          } else {
            self.ready = false;
            self.state = 'ERROR';
            if(retries < 2) setTimeout(function(){ self._checkConnection(retries + 1, delay * 2); }, delay);
          }
        })
        .catch(function(){
          self.ready = false;
          self.state = 'DISCONNECTED';
          if(retries < 2) setTimeout(function(){ self._checkConnection(retries + 1, delay * 2); }, delay);
        });
    },

    speak: function(text, lang, callback){
      var self = this;
      if(!self.ready){
        if(callback) callback('EdgeTTS not ready');
        return;
      }
      self._queue.push({text: text, lang: lang || 'es', cb: callback});
      if(!self._playing) self._next();
    },

    _next: function(){
      var self = this;
      if(self._queue.length === 0){
        self._playing = false;
        return;
      }
      self._playing = true;
      var item = self._queue.shift();
      self.state = 'SPEAKING';
      self._doTTS(item.text, item.lang, function(err, audioUrl){
        if(err || !audioUrl){
          self.state = 'ERROR';
          if(item.cb) item.cb(err || 'No audio');
          self._next();
          return;
        }
        self._audioEl.src = audioUrl;
        self._audioEl.play().then(function(){
          self.state = 'SPEAKING';
          if(item.cb) item.cb(null);
        }).catch(function(e){
          self.state = 'ERROR';
          if(item.cb) item.cb(e.message);
          self._next();
        });
      });
    },

    _doTTS: function(text, lang, callback){
      fetch(this.url + '/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text,
          voice: lang === 'en' ? 'en-US-JennyNeural' : 'es-ES-AlvaroNeural',
          rate: 0
        })
      }).then(function(r){
        if(!r.ok) throw new Error('HTTP ' + r.status);
        return r.blob();
      }).then(function(blob){
        var url = URL.createObjectURL(blob);
        callback(null, url);
      }).catch(function(err){
        callback(err.message);
      });
    },

    stop: function(){
      if(this._audioEl){
        this._audioEl.pause();
        this._audioEl.src = '';
      }
      this._queue = [];
      this._playing = false;
      this.state = 'READY';
    },

    destroy: function(){
      this.stop();
      if(this._audioEl){
        this._audioEl.onended = null;
        this._audioEl.onerror = null;
      }
    }
  };
})();
