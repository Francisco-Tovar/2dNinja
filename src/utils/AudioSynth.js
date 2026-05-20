/**
 * AudioSynth: Procedural Sound Effects Generator using Web Audio API
 * Provides 16-bit retro arcade-style sound effects.
 */
class AudioSynth {
  constructor() {
    this.ctx = null;
    this.chargeOsc = null;
    this.chargeGain = null;
  }

  /**
   * Initialize Web Audio Context (must be triggered by user interaction)
   */
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Helper to create a noise buffer
   */
  createNoiseBuffer() {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * 2; // 2 seconds of noise
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Play Jump sound (rapid rising pitch square wave)
   */
  playJump() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(700, this.ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  /**
   * Play Dash sound (noise sweep with lowpass filter decay)
   */
  playDash() {
    this.init();
    if (!this.ctx) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start();
    noise.stop(this.ctx.currentTime + 0.25);
  }

  /**
   * Play Slash sound (high-frequency sharp noise brush)
   */
  playSlash(delaySeconds = 0.5) {
    this.init();
    if (!this.ctx) return;

    const playTime = this.ctx.currentTime + delaySeconds;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1200, playTime);
    filter.frequency.exponentialRampToValueAtTime(4000, playTime + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, playTime);
    gain.gain.exponentialRampToValueAtTime(0.001, playTime + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start(playTime);
    noise.stop(playTime + 0.15);
  }

  /**
   * Play Buster Normal Shot sound (high-pitch pulse)
   */
  playBuster() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(900, this.ctx.currentTime);
    osc.frequency.setValueAtTime(450, this.ctx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  /**
   * Start Buster Charge Loop sound (pulsating rising pitch)
   */
  startCharge() {
    this.init();
    if (!this.ctx || this.chargeOsc) return;

    this.chargeOsc = this.ctx.createOscillator();
    this.chargeOsc.type = 'triangle';
    this.chargeOsc.frequency.setValueAtTime(200, this.ctx.currentTime);
    
    // Pulsate frequency
    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(12, this.ctx.currentTime); // 12Hz pulsation
    
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(30, this.ctx.currentTime); // vibrate by +/- 30Hz

    this.chargeGain = this.ctx.createGain();
    this.chargeGain.gain.setValueAtTime(0.02, this.ctx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(this.chargeOsc.frequency);
    
    this.chargeOsc.connect(this.chargeGain);
    this.chargeGain.connect(this.ctx.destination);

    lfo.start();
    this.chargeOsc.start();

    // Store references to kill them together
    this.chargeLfo = lfo;
  }

  /**
   * Update Charge sound frequency (call this as charge time increases)
   */
  updateCharge(progress) {
    if (!this.ctx || !this.chargeOsc) return;
    const baseFreq = 200 + (progress * 600); // go from 200Hz to 800Hz
    this.chargeOsc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
    this.chargeGain.gain.setValueAtTime(0.02 + (progress * 0.04), this.ctx.currentTime);
  }

  /**
   * Stop Buster Charge Loop sound
   */
  stopCharge() {
    if (this.chargeOsc) {
      try {
        this.chargeOsc.stop();
        this.chargeLfo.stop();
      } catch (e) {}
      this.chargeOsc = null;
      this.chargeLfo = null;
      this.chargeGain = null;
    }
  }

  /**
   * Play Charged Buster Shot sound (loud bass beam sweep)
   */
  playChargedBuster() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.35);

    const oscGain = this.ctx.createGain();
    const noiseGain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.35);

    oscGain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.38);

    noiseGain.gain.setValueAtTime(0.10, this.ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);

    osc.start();
    noise.start();

    osc.stop(this.ctx.currentTime + 0.4);
    noise.stop(this.ctx.currentTime + 0.4);
  }

  /**
   * Play Hit impact sound (short noisy burst)
   */
  playHit() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer();

    const oscGain = this.ctx.createGain();
    const noiseGain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, this.ctx.currentTime);
    osc.frequency.setValueAtTime(100, this.ctx.currentTime + 0.05);

    oscGain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

    noiseGain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    noise.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);

    osc.start();
    noise.start();

    osc.stop(this.ctx.currentTime + 0.08);
    noise.stop(this.ctx.currentTime + 0.08);
  }

  /**
   * Play Explosion sound (deep sub bass + decaying crash)
   */
  playExplosion() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.55);

    const oscGain = this.ctx.createGain();
    const noiseGain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + 0.5);

    oscGain.gain.setValueAtTime(0.20, this.ctx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.55);

    noiseGain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);

    osc.start();
    noise.start();

    osc.stop(this.ctx.currentTime + 0.6);
    noise.stop(this.ctx.currentTime + 0.6);
  }

  /**
   * Play Hurt sound (descending noise/square wave)
   */
  playHurt() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 0.25);

    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
  }
  
  /**
   * Play Powerup sound
   */
  playPowerUp() {
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C Major chord arpeggio
    
    notes.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + index * 0.05);
      
      gain.gain.setValueAtTime(0.04, now + index * 0.05);
      gain.gain.setValueAtTime(0.04, now + index * 0.05 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.05 + 0.15);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now + index * 0.05);
      osc.stop(now + index * 0.05 + 0.15);
    });
  }
}

// Export singleton instance
export const audioSynth = new AudioSynth();
