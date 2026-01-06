// ==================== //
// App Configuration     //
// ==================== //
const APP_VERSION = '1.0.0';
const CACHE_NAME = 'healthbridge-v1';

// Geolocation constants
const MAX_LATITUDE = 90;
const MIN_LATITUDE = -90;
const MAX_LONGITUDE = 180;
const MIN_LONGITUDE = -180;

// ==================== //
// State Management      //
// ==================== //
let recognition = null;
let isListening = false;
let deferredPrompt = null;

// ==================== //
// DOM Elements          //
// ==================== //
const elements = {
    symptomText: document.getElementById('symptomText'),
    voiceBtn: document.getElementById('voiceBtn'),
    voiceBtnText: document.getElementById('voiceBtnText'),
    voiceStatus: document.getElementById('voiceStatus'),
    analyzeBtn: document.getElementById('analyzeBtn'),
    clearBtn: document.getElementById('clearBtn'),
    results: document.getElementById('results'),
    resultsContent: document.getElementById('resultsContent'),
    findHospitalBtn: document.getElementById('findHospitalBtn'),
    saveResultsBtn: document.getElementById('saveResultsBtn'),
    offlineIndicator: document.getElementById('offlineIndicator'),
    installBtn: document.getElementById('installBtn'),
    checkboxes: document.querySelectorAll('.symptom-checkbox')
};

// ==================== //
// Initialize App        //
// ==================== //
document.addEventListener('DOMContentLoaded', () => {
    initServiceWorker();
    initVoiceRecognition();
    initEventListeners();
    checkOnlineStatus();
    initPWA();
    loadSavedRecords();
});

// ==================== //
// Service Worker        //
// ==================== //
function initServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('Service Worker registered:', registration);
            })
            .catch(error => {
                console.error('Service Worker registration failed:', error);
            });
    }
}

// ==================== //
// Voice Recognition     //
// ==================== //
function initVoiceRecognition() {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isListening = true;
            elements.voiceBtn.classList.add('listening');
            elements.voiceBtnText.textContent = 'Listening...';
            elements.voiceStatus.textContent = '🎙️ Speak now';
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            elements.symptomText.value += (elements.symptomText.value ? ' ' : '') + transcript;
            elements.voiceStatus.textContent = '✓ Captured: ' + transcript.substring(0, 50) + '...';
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            elements.voiceStatus.textContent = '❌ Error: ' + event.error;
            resetVoiceButton();
        };

        recognition.onend = () => {
            resetVoiceButton();
        };
    } else {
        elements.voiceBtn.disabled = true;
        elements.voiceBtn.title = 'Voice input not supported in this browser';
        elements.voiceBtnText.textContent = 'Voice Not Supported';
    }
}

function resetVoiceButton() {
    isListening = false;
    elements.voiceBtn.classList.remove('listening');
    elements.voiceBtnText.textContent = 'Tap to Speak';
}

// ==================== //
// Event Listeners       //
// ==================== //
function initEventListeners() {
    elements.voiceBtn.addEventListener('click', handleVoiceInput);
    elements.analyzeBtn.addEventListener('click', analyzeSymptoms);
    elements.clearBtn.addEventListener('click', clearForm);
    elements.findHospitalBtn.addEventListener('click', findNearestHospital);
    elements.saveResultsBtn.addEventListener('click', saveResults);
    elements.installBtn.addEventListener('click', installPWA);

    // Online/Offline detection
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Smooth scroll for navigation
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

// ==================== //
// Voice Input Handler   //
// ==================== //
function handleVoiceInput() {
    if (!recognition) return;

    if (isListening) {
        recognition.stop();
    } else {
        recognition.start();
    }
}

// ==================== //
// Symptom Analysis      //
// ==================== //
function analyzeSymptoms() {
    const text = elements.symptomText.value.trim();
    const selectedSymptoms = Array.from(elements.checkboxes)
        .filter(cb => cb.checked)
        .map(cb => cb.value);

    if (!text && selectedSymptoms.length === 0) {
        alert('Please describe your symptoms or select from the checkboxes.');
        return;
    }

    // AI-Powered Analysis (simulated)
    const analysis = performSymptomAnalysis(text, selectedSymptoms);
    displayResults(analysis);

    // Save to local storage if offline
    if (!navigator.onLine) {
        saveToLocalStorage(analysis);
    }
}

function performSymptomAnalysis(text, symptoms) {
    // Urgency scoring based on keywords and selected symptoms
    let urgencyScore = 0;
    const lowercaseText = text.toLowerCase();

    // High urgency keywords
    const highUrgencyKeywords = ['severe', 'chest pain', 'difficulty breathing', 'unconscious', 'bleeding heavily', 'stroke', 'heart attack'];
    const moderateUrgencyKeywords = ['pain', 'fever', 'vomiting', 'dizzy', 'persistent'];
    const lowUrgencyKeywords = ['mild', 'slight', 'occasional'];

    // Check text for urgency keywords
    highUrgencyKeywords.forEach(keyword => {
        if (lowercaseText.includes(keyword)) urgencyScore += 3;
    });

    moderateUrgencyKeywords.forEach(keyword => {
        if (lowercaseText.includes(keyword)) urgencyScore += 2;
    });

    lowUrgencyKeywords.forEach(keyword => {
        if (lowercaseText.includes(keyword)) urgencyScore -= 1;
    });

    // Check selected symptoms
    if (symptoms.includes('breathing')) urgencyScore += 3;
    if (symptoms.includes('fever')) urgencyScore += 2;
    if (symptoms.includes('cough')) urgencyScore += 1;
    if (symptoms.includes('headache')) urgencyScore += 1;
    if (symptoms.includes('fatigue')) urgencyScore += 1;
    if (symptoms.includes('nausea')) urgencyScore += 2;

    // Determine urgency level
    let urgencyLevel, urgencyClass;
    if (urgencyScore >= 6) {
        urgencyLevel = 'High';
        urgencyClass = 'urgency-high';
    } else if (urgencyScore >= 3) {
        urgencyLevel = 'Moderate';
        urgencyClass = 'urgency-moderate';
    } else {
        urgencyLevel = 'Low';
        urgencyClass = 'urgency-low';
    }

    // Generate recommendations
    const recommendations = generateRecommendations(urgencyLevel, symptoms, lowercaseText);

    return {
        timestamp: new Date().toISOString(),
        text: text,
        symptoms: symptoms,
        urgencyLevel: urgencyLevel,
        urgencyClass: urgencyClass,
        urgencyScore: urgencyScore,
        recommendations: recommendations
    };
}

function generateRecommendations(urgencyLevel, symptoms, text) {
    const recommendations = {
        actions: [],
        advice: [],
        warnings: []
    };

    if (urgencyLevel === 'High') {
        recommendations.actions = [
            '🚨 Seek immediate medical attention',
            '📞 Call emergency services (911 or local emergency number)',
            '🏥 Go to the nearest emergency room'
        ];
        recommendations.warnings = [
            'Do not delay - this could be a medical emergency',
            'Have someone accompany you if possible'
        ];
    } else if (urgencyLevel === 'Moderate') {
        recommendations.actions = [
            '📞 Contact your healthcare provider within 24 hours',
            '🏥 Consider visiting an urgent care clinic',
            '📝 Monitor your symptoms closely'
        ];
        recommendations.advice = [
            'Rest and stay hydrated',
            'Keep a symptom diary',
            'Avoid strenuous activities'
        ];
        if (symptoms.includes('fever')) {
            recommendations.advice.push('Take fever-reducing medication if advised by a doctor');
        }
    } else {
        recommendations.actions = [
            '🏠 Monitor symptoms at home',
            '📞 Schedule a routine appointment with your doctor',
            '💊 Use over-the-counter remedies if appropriate'
        ];
        recommendations.advice = [
            'Get plenty of rest',
            'Stay well hydrated',
            'Maintain a healthy diet',
            'Track any changes in symptoms'
        ];
    }

    // Add specific advice based on symptoms
    if (symptoms.includes('cough')) {
        recommendations.advice.push('Use throat lozenges or warm liquids for cough relief');
    }
    if (symptoms.includes('headache')) {
        recommendations.advice.push('Rest in a quiet, dark room if you have a headache');
    }
    if (symptoms.includes('nausea')) {
        recommendations.advice.push('Eat bland foods and avoid strong odors');
    }

    return recommendations;
}

function displayResults(analysis) {
    const html = `
        <div class="results-content">
            <div class="urgency-badge ${analysis.urgencyClass}">
                Urgency Level: ${analysis.urgencyLevel}
            </div>
            
            ${analysis.symptoms.length > 0 ? `
                <h4>Reported Symptoms:</h4>
                <ul>
                    ${analysis.symptoms.map(s => `<li>${s.charAt(0).toUpperCase() + s.slice(1)}</li>`).join('')}
                </ul>
            ` : ''}
            
            <h4>Recommended Actions:</h4>
            <ul>
                ${analysis.recommendations.actions.map(action => `<li>${action}</li>`).join('')}
            </ul>
            
            ${analysis.recommendations.advice.length > 0 ? `
                <h4>Additional Advice:</h4>
                <ul>
                    ${analysis.recommendations.advice.map(advice => `<li>${advice}</li>`).join('')}
                </ul>
            ` : ''}
            
            ${analysis.recommendations.warnings.length > 0 ? `
                <h4>⚠️ Important Warnings:</h4>
                <ul>
                    ${analysis.recommendations.warnings.map(warning => `<li><strong>${warning}</strong></li>`).join('')}
                </ul>
            ` : ''}
            
            <p style="margin-top: 1rem; font-size: 0.9rem; color: var(--text-light);">
                <strong>Disclaimer:</strong> This is an AI-powered analysis for educational purposes only. 
                Always consult with qualified healthcare professionals for proper medical diagnosis and treatment.
            </p>
        </div>
    `;

    elements.resultsContent.innerHTML = html;
    elements.results.style.display = 'block';
    elements.results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Store latest analysis for saving
    window.latestAnalysis = analysis;
}

// ==================== //
// Clear Form            //
// ==================== //
function clearForm() {
    elements.symptomText.value = '';
    elements.checkboxes.forEach(cb => cb.checked = false);
    elements.results.style.display = 'none';
    elements.voiceStatus.textContent = '';
    window.latestAnalysis = null;
}

// ==================== //
// Find Nearest Hospital //
// ==================== //
function isValidCoordinate(lat, lng) {
    return lat >= MIN_LATITUDE && lat <= MAX_LATITUDE && 
           lng >= MIN_LONGITUDE && lng <= MAX_LONGITUDE;
}

function findNearestHospital() {
    if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser');
        return;
    }

    elements.findHospitalBtn.textContent = '📍 Locating...';
    elements.findHospitalBtn.disabled = true;

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            
            // Validate coordinates are within valid ranges
            if (isValidCoordinate(lat, lng)) {
                // Open Google Maps with hospital search
                const mapsUrl = `https://www.google.com/maps/search/hospitals+near+me/@${lat},${lng},15z`;
                window.open(mapsUrl, '_blank');
            } else {
                console.error('Invalid coordinates:', lat, lng);
                alert('Unable to determine valid location.');
            }
            
            elements.findHospitalBtn.textContent = '📍 Find Nearest Hospital';
            elements.findHospitalBtn.disabled = false;
        },
        (error) => {
            console.error('Geolocation error:', error);
            alert('Unable to get your location. Please enable location services.');
            elements.findHospitalBtn.textContent = '📍 Find Nearest Hospital';
            elements.findHospitalBtn.disabled = false;
        }
    );
}

// ==================== //
// Save Results          //
// ==================== //
function saveResults() {
    if (!window.latestAnalysis) {
        alert('No analysis to save');
        return;
    }

    saveToLocalStorage(window.latestAnalysis);
    alert('✓ Results saved to your local health records');
}

function saveToLocalStorage(analysis) {
    try {
        const records = JSON.parse(localStorage.getItem('healthRecords') || '[]');
        records.push(analysis);
        
        // Keep only last 50 records
        if (records.length > 50) {
            records.shift();
        }
        
        localStorage.setItem('healthRecords', JSON.stringify(records));
        console.log('Health record saved locally');
    } catch (error) {
        console.error('Error saving to localStorage:', error);
    }
}

function loadSavedRecords() {
    try {
        const records = JSON.parse(localStorage.getItem('healthRecords') || '[]');
        console.log(`Loaded ${records.length} health records from local storage`);
    } catch (error) {
        console.error('Error loading from localStorage:', error);
    }
}

// ==================== //
// Online/Offline Status //
// ==================== //
function checkOnlineStatus() {
    if (navigator.onLine) {
        handleOnline();
    } else {
        handleOffline();
    }
}

function handleOnline() {
    elements.offlineIndicator.style.display = 'none';
    console.log('Online - syncing data...');
    syncOfflineData();
}

function handleOffline() {
    elements.offlineIndicator.style.display = 'flex';
    console.log('Offline mode - data will be saved locally');
}

function syncOfflineData() {
    // In a real implementation, this would sync with a backend
    const records = JSON.parse(localStorage.getItem('healthRecords') || '[]');
    if (records.length > 0) {
        console.log(`Ready to sync ${records.length} records when backend is available`);
    }
}

// ==================== //
// PWA Installation      //
// ==================== //
function initPWA() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        elements.installBtn.style.display = 'inline-block';
    });

    window.addEventListener('appinstalled', () => {
        console.log('PWA installed successfully');
        deferredPrompt = null;
        elements.installBtn.style.display = 'none';
    });
}

function installPWA() {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
            console.log('User accepted the install prompt');
        }
        deferredPrompt = null;
        elements.installBtn.style.display = 'none';
    });
}

// ==================== //
// Utility Functions     //
// ==================== //
function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
}

// Export for testing (if needed)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        performSymptomAnalysis,
        generateRecommendations
    };
}
