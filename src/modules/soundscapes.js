// FocusOS - Soundscapes Module
// Ambient noise player for focus (Rain, Cafe, White Noise)

import { storage } from '../utils/storage.js';

class Soundscapes {
    constructor() {
        this.audio = null;
        this.currentTrack = null;
        this.isPlaying = false;
        this.volume = 0.5;

        // Using high-quality open domain ambient sounds (hosted placeholders for now or encoded)
        // For an extension, it's best to bundle small loops or use online/offline capabilities.
        // We will use standard HTML5 Audio with online URLs for lightweight implementation.
        this.tracks = {
            rain: {
                id: 'rain',
                name: 'Heavy Rain',
                icon: '🌧️',
                url: 'https://actions.google.com/sounds/v1/weather/rain_heavy_loud.ogg'
            },
            cafe: {
                id: 'cafe',
                name: 'Cafe Ambience',
                icon: '☕',
                url: 'https://actions.google.com/sounds/v1/ambiences/coffee_shop.ogg'
            },
            white: {
                id: 'white',
                name: 'White Noise',
                icon: '🌊',
                url: 'https://actions.google.com/sounds/v1/water/waves_crashing_on_rocks.ogg' // Using waves as white noise proxy
            },
            forest: {
                id: 'forest',
                name: 'Forest Birds',
                icon: '🌲',
                url: 'https://actions.google.com/sounds/v1/animals/grey_squirrel_rattle.ogg' // Placeholder for forest
            }
        };
    }

    async init() {
        const state = await storage.get('soundscapeState');
        if (state) {
            this.volume = state.volume || 0.5;
            // We don't auto-play on load to avoid scaring the user
        }
    }

    async play(trackId) {
        if (this.currentTrack === trackId && this.isPlaying) {
            this.pause();
            return { isPlaying: false };
        }

        const track = this.tracks[trackId];
        if (!track) return null;

        if (this.audio) {
            this.audio.pause();
        }

        this.audio = new Audio(track.url);
        this.audio.loop = true;
        this.audio.volume = this.volume;

        try {
            await this.audio.play();
            this.currentTrack = trackId;
            this.isPlaying = true;

            await this.saveState();
            return { isPlaying: true, track: track };
        } catch (e) {
            console.error('[FocusOS] Audio play failed:', e);
            return { error: 'Could not play audio' };
        }
    }

    pause() {
        if (this.audio) {
            this.audio.pause();
        }
        this.isPlaying = false;
        this.saveState();
    }

    setVolume(val) {
        this.volume = Math.max(0, Math.min(1, val));
        if (this.audio) {
            this.audio.volume = this.volume;
        }
        this.saveState();
    }

    async saveState() {
        await storage.set('soundscapeState', {
            track: this.currentTrack,
            volume: this.volume
        });
    }

    getTracks() {
        return Object.values(this.tracks);
    }

    getStatus() {
        return {
            isPlaying: this.isPlaying,
            currentTrack: this.currentTrack ? this.tracks[this.currentTrack] : null,
            volume: this.volume
        };
    }
}

export const soundscapes = new Soundscapes();
export default soundscapes;
