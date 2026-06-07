(function(){
  if(!window.YSS) window.YSS = {};

  window.YSS.WhisperClient = {
    state: 'DISCONNECTED',
    ready: false,
    url: 'http://127.0.0.1:8022',
    _mediaRecorder: null,
    _audioChunks: [],

    init: function(url){
      this.url = url || this.url;
      this._checkConnection();
    },

    _checkConnection: function(retries, delay){
      var self = this;
      retries = retries || 0;
      delay = delay || 500;
      fetch(this.url + '/ready', { signal: AbortSignal.timeout(3000) })
        .then(function(r){
          if(r.ok){
            self.ready = true;
            self.state = 'CONNECTED';
            console.log('[Whisper] Connected');
          } else {
            self.state = 'ERROR';
            if(retries < 2) setTimeout(function(){ self._checkConnection(retries + 1, delay * 2); }, delay);
          }
        })
        .catch(function(){
          self.state = 'DISCONNECTED';
          if(retries < 2) setTimeout(function(){ self._checkConnection(retries + 1, delay * 2); }, delay);
        });
    },

    transcribe: function(audioBlob, lang){
      var self = this;
      return new Promise(function(resolve, reject){
        if(!self.ready){
          reject('Whisper not ready');
          return;
        }
        self.state = 'TRANSCRIBING';
        var formData = new FormData();
        formData.append('audio_file', audioBlob, 'audio.wav');
        formData.append('language', lang || 'auto');
        formData.append('response_format', 'json');
        fetch(self.url + '/inference', {
          method: 'POST',
          body: formData
        }).then(function(r){
          if(!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function(data){
          self.state = 'READY';
          resolve({
            text: data.text || '',
            segments: data.segments || [],
            language: data.language || lang || 'unknown'
          });
        }).catch(function(err){
          self.state = 'ERROR';
          reject(err.message);
        });
      });
    },

    captureAudio: function(video, durationMs){
      var self = this;
      return new Promise(function(resolve, reject){
        if(!video){
          reject('No video element');
          return;
        }
        var stream = video.captureStream();
        if(!stream){
          reject('captureStream not supported');
          return;
        }
        var audioTracks = stream.getAudioTracks();
        if(!audioTracks || audioTracks.length === 0){
          reject('No audio tracks');
          return;
        }
        var mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
        var chunks = [];
        mediaRecorder.ondataavailable = function(e){
          if(e.data.size > 0) chunks.push(e.data);
        };
        mediaRecorder.onstop = function(){
          var blob = new Blob(chunks, { type: 'audio/webm' });
          resolve(blob);
        };
        mediaRecorder.start();
        setTimeout(function(){ mediaRecorder.stop(); }, durationMs || 5000);
      });
    },

    destroy: function(){
      if(this._mediaRecorder && this._mediaRecorder.state !== 'inactive'){
        this._mediaRecorder.stop();
      }
      this._audioChunks = [];
    }
  };
})();
