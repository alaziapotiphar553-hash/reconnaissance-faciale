"use strict";

const firebaseConfig = {
  apiKey: "AIzaSyCRbG_EE19gu-dDk_qRzw8-mly1W7k3mck",
  authDomain: "face-278b9.firebaseapp.com",
  projectId: "face-278b9",
  storageBucket: "face-278b9.firebasestorage.app",
  messagingSenderId: "414329656461",
  appId: "1:414329656461:web:6e0946bbc6d27cafb5bec4"
};

const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model";
const RECONNAISSANCE_MIN = 0.60;
const ADMIN_EMAIL = "admin@gmail.com";

let db = null;
let auth = null;
let personnes = [];
let modeActuel = "aucun";
let cameraPrete = false;
let analyseEnCours = false;
let descripteursCaptures = [];
let enregistrementAutomatique = false;
let enregistrementTermine = false;
let captureTimer = null;
const NOMBRE_CAPTURES = 8;

const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const statusElement = document.getElementById("status");
const cameraResult = document.getElementById("cameraResult");
const personName = document.getElementById("personName");
const savePersonButton = document.getElementById("savePerson");
const registerModeButton = document.getElementById("registerMode");
const identifyModeButton = document.getElementById("identifyMode");
const registerControls = document.getElementById("registerControls");
const identifyControls = document.getElementById("identifyControls");
const actionDialog = document.getElementById("actionDialog");
const chooseRegister = document.getElementById("chooseRegister");
const chooseIdentify = document.getElementById("chooseIdentify");
const modeSwitch = document.getElementById("modeSwitch");
const loginDialog = document.getElementById("loginDialog");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminEmail = document.getElementById("adminEmail");
const adminPassword = document.getElementById("adminPassword");
const loginError = document.getElementById("loginError");
const cancelLogin = document.getElementById("cancelLogin");
const backToMain = document.getElementById("backToMain");
let adminConnecte = false;

function afficherStatut(message, type = "") {
    statusElement.textContent = message;
    statusElement.className = `status ${type}`;
}
function afficherResultat(message, type = "") {
    cameraResult.textContent = message;
    cameraResult.className = `camera-result ${type}`;
}
function firebaseEstConfigure() {
    return Boolean(firebaseConfig.apiKey) && !firebaseConfig.apiKey.startsWith("VOTRE_");
}
async function initialiserFirebase() {
    if (!firebaseEstConfigure()) {
        afficherStatut("Ajoutez votre firebaseConfig dans app.js", "error");
        return false;
    }
    try {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        db = firebase.firestore();
        auth = firebase.auth();
        auth.onAuthStateChanged((user) => {
            adminConnecte = Boolean(user && user.email && user.email.toLowerCase() === ADMIN_EMAIL);
        });
        afficherStatut("Firebase connecté", "success");
        await chargerPersonnes();
        return true;
    } catch (error) {
        console.error(error);
        afficherStatut("Impossible de connecter Firebase : " + error.code, "error");
        return false;
    }
}
async function chargerPersonnes() {
    if (!db) return;
    try {
        const snapshot = await db.collection("personnes").get();
        personnes = snapshot.docs.map((document) => {
            const data = document.data();
            return { id: document.id, nom: data.nom, descripteur: new Float32Array(data.descripteur) };
        });
        afficherStatut(`${personnes.length} personne(s) enregistrée(s)`, "success");
    } catch (error) {
        console.error(error);
        afficherStatut("Erreur pendant le chargement des personnes : " + error.code, "error");
    }
}
async function chargerModeles() {
    afficherStatut("Chargement des modèles Face API...", "loading");
    if (faceapi.tf) {
        try { await faceapi.tf.setBackend("webgl"); } catch (error) { await faceapi.tf.setBackend("cpu"); }
        await faceapi.tf.ready();
    }
    await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
    ]);
}
async function demarrerCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        afficherStatut("Votre navigateur ne prend pas la caméra en charge", "error");
        return;
    }
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
        video.srcObject = stream;
        await new Promise((resolve) => { video.onloadedmetadata = () => resolve(); });
        await video.play();
        cameraPrete = true;
        afficherStatut("Caméra prête", "success");
        ajusterCanvas();
        lancerAnalyseContinue();
    } catch (error) {
        console.error(error);
        afficherStatut("Accès caméra refusé. Utilisez HTTPS ou localhost.", "error");
    }
}
function ajusterCanvas() {
    if (!video.videoWidth || !video.videoHeight) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const videoWrap = video.closest(".video-wrap");
    if (videoWrap) videoWrap.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    const contexte = canvas.getContext("2d");
    contexte.setTransform(1, 0, 0, 1, 0, 0);
}
function optionsDetection() {
    return new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
}
function relancerCaptureAutomatique() {
    clearTimeout(captureTimer);
    if (!cameraPrete) { afficherStatut("La caméra n’est pas encore prête", "error"); return; }
    if (!firebaseEstConfigure() || !db) { afficherStatut("Configurez Firebase avant d’enregistrer", "error"); return; }
    const nom = personName.value.trim();
    if (nom.length < 2) { afficherStatut("Tapez au moins deux lettres pour démarrer", "error"); personName.focus(); return; }
    captureTimer = setTimeout(() => {
        descripteursCaptures = [];
        enregistrementAutomatique = true;
        enregistrementTermine = false;
        afficherStatut(`Capture automatique de ${nom}...`, "loading");
        afficherResultat("Analyse du visage en cours", "");
    }, 500);
}
function dessinerCadreEnregistrement(detection, contexte) {
    const box = detection.detection.box;
    contexte.strokeStyle = "#f6bd60";
    contexte.lineWidth = 3;
    contexte.strokeRect(box.x, box.y, box.width, box.height);
}
async function capturerDescriptorEnregistrement(detection) {
    if (!enregistrementAutomatique || enregistrementTermine) return;
    descripteursCaptures.push(Array.from(detection.descriptor));
    const nombreCapture = descripteursCaptures.length;
    afficherResultat(`Analyse : ${nombreCapture}/${NOMBRE_CAPTURES}`, "");
    if (nombreCapture < NOMBRE_CAPTURES) return;
    enregistrementTermine = true;
    enregistrementAutomatique = false;
    const descripteurMoyen = new Array(128).fill(0);
    descripteursCaptures.forEach((descripteur) => {
        descripteur.forEach((valeur, index) => { descripteurMoyen[index] += valeur / NOMBRE_CAPTURES; });
    });
    const nom = personName.value.trim();
    try {
        savePersonButton.disabled = true;
        const personneRef = db.collection("personnes").doc();
        await personneRef.set({
            nom: nom,
            descripteur: descripteurMoyen,
            dateEnregistrement: firebase.firestore.FieldValue.serverTimestamp()
        });
        await chargerPersonnes();
        afficherResultat(`Visage enregistré : ${nom}`, "known");
        afficherStatut(`"${nom}" a été enregistré automatiquement`, "success");
    } catch (error) {
        console.error(error);
        enregistrementTermine = false;
        afficherResultat("Échec de l’enregistrement", "unknown");
        afficherStatut("Échec Firebase : " + error.code, "error");
    } finally {
        savePersonButton.disabled = false;
        personName.value = "";
    }
}
function choisirCorrespondance(descripteur) {
    let meilleur = null;
    personnes.forEach((personne) => {
        const distance = faceapi.euclideanDistance(descripteur, personne.descripteur);
        if (!meilleur || distance < meilleur.distance) meilleur = { personne, distance };
    });
    if (!meilleur || meilleur.distance >= RECONNAISSANCE_MIN) return null;
    const pourcentage = Math.round(Math.max(0, Math.min(100, (1 - meilleur.distance / RECONNAISSANCE_MIN) * 100)));
    return { nom: meilleur.personne.nom, pourcentage };
}
async function analyserImage() {
    if (!cameraPrete || analyseEnCours) return;
    analyseEnCours = true;
    try {
        ajusterCanvas();
        const detections = await faceapi.detectAllFaces(video, optionsDetection()).withFaceLandmarks().withFaceDescriptors();
        const contexte = canvas.getContext("2d");
        contexte.clearRect(0, 0, canvas.width, canvas.height);
        if (detections.length === 0) {
            if (modeActuel === "identifier") afficherResultat("Aucun visage", "");
            if (modeActuel === "enregistrer" && enregistrementAutomatique) afficherResultat("Recherchez votre visage dans la caméra", "");
            return;
        }
        if (detections.length > 1 && modeActuel === "enregistrer") {
            afficherResultat("Placez une seule personne devant la caméra", "unknown");
            return;
        }
        if (modeActuel === "enregistrer") {
            await capturerDescriptorEnregistrement(detections[0]);
            dessinerCadreEnregistrement(detections[0], contexte);
            return;
        }
        detections.forEach((detection) => {
            const box = detection.detection.box;
            const correspondance = choisirCorrespondance(detection.descriptor);
            let texte, couleur;
            if (correspondance) { texte = `Bonjour ${correspondance.nom} - ${correspondance.pourcentage}%`; couleur = "#36d399"; }
            else { texte = "Inconnu"; couleur = "#ff5d73"; }
            contexte.strokeStyle = couleur;
            contexte.lineWidth = 3;
            contexte.strokeRect(box.x, box.y, box.width, box.height);
            contexte.fillStyle = couleur;
            contexte.font = "bold 18px Segoe UI";
            const largeurTexte = contexte.measureText(texte).width;
            contexte.fillRect(box.x, Math.max(0, box.y - 28), largeurTexte + 16, 28);
            contexte.fillStyle = "#11151d";
            contexte.fillText(texte, box.x + 8, Math.max(18, box.y - 8));
        });
        const correspondances = detections.map((detection) => choisirCorrespondance(detection.descriptor)).filter(Boolean);
        if (correspondances.length === 1) afficherResultat(`Bonjour ${correspondances[0].nom} - ${correspondances[0].pourcentage}%`, "known");
        else if (detections.length > 0) afficherResultat("Inconnu", "unknown");
    } catch (error) { console.error(error); } finally { analyseEnCours = false; }
}
function lancerAnalyseContinue() { setInterval(analyserImage, 500); }
function demanderConnexionAdmin() {
    actionDialog.classList.add("closed");
    loginDialog.classList.remove("closed");
    loginError.textContent = "";
    adminEmail.value = "";
    adminPassword.value = "";
    adminEmail.focus();
}
function changerMode(mode) {
    if (mode === "enregistrer" && !adminConnecte) { demanderConnexionAdmin(); return; }
    modeActuel = mode;
    actionDialog.classList.add("closed");
    modeSwitch.classList.remove("hidden");
    if (mode === "enregistrer") {
        registerModeButton.classList.add("active");
        identifyModeButton.classList.remove("active");
        registerControls.classList.remove("hidden");
        identifyControls.classList.add("hidden");
        afficherResultat("Entrez un nom pour démarrer", "");
        descripteursCaptures = [];
        enregistrementTermine = false;
        const contexte = canvas.getContext("2d");
        contexte.clearRect(0, 0, canvas.width, canvas.height);
    } else {
        registerModeButton.classList.remove("active");
        identifyModeButton.classList.add("active");
        registerControls.classList.add("hidden");
        identifyControls.classList.remove("hidden");
        afficherResultat("Scan en cours", "");
    }
}
chooseRegister.addEventListener("click", () => changerMode("enregistrer"));
chooseIdentify.addEventListener("click", () => changerMode("identifier"));
registerModeButton.addEventListener("click", () => { if (adminConnecte) changerMode("enregistrer"); else demanderConnexionAdmin(); });
identifyModeButton.addEventListener("click", () => changerMode("identifier"));
savePersonButton.addEventListener("click", relancerCaptureAutomatique);

// --- CONNEXION CORRIGÉE ---
adminLoginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.textContent = "";
    const email = adminEmail.value.trim().toLowerCase();
    const password = adminPassword.value;
    if (email !== ADMIN_EMAIL) { loginError.textContent = "Utilisez l’adresse e-mail de l’administrateur."; return; }
    if (!password) { loginError.textContent = "Entrez votre mot de passe."; return; }
    if (!auth) { loginError.textContent = "Firebase Auth n’est pas initialisé. Vérifiez index.html"; return; }
    try {
        await auth.signInWithEmailAndPassword(email, password);
        adminConnecte = true;
        loginDialog.classList.add("closed");
        changerMode("enregistrer");
    } catch (error) {
        console.error(error);
        if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password" || error.code === "auth/user-not-found") {
            loginError.textContent = "E-mail ou mot de passe incorrect.";
        } else if (error.code === "auth/too-many-requests") {
            loginError.textContent = "Trop de tentatives. Attendez quelques minutes.";
        } else if (error.code === "auth/network-request-failed") {
            loginError.textContent = "Problème de connexion internet.";
        } else if (error.code === "auth/invalid-api-key") {
            loginError.textContent = "Clé API invalide. Vérifiez apiKey dans app.js";
        } else if (error.code === "auth/operation-not-allowed") {
            loginError.textContent = "E-mail / Mot de passe non activé dans Firebase.";
        } else {
            loginError.textContent = (error.code || "Erreur") + " : " + error.message;
        }
        adminPassword.select();
    }
});
cancelLogin.addEventListener("click", () => { loginDialog.classList.add("closed"); actionDialog.classList.remove("closed"); });
backToMain.addEventListener("click", async () => {
    clearTimeout(captureTimer);
    descripteursCaptures = [];
    enregistrementAutomatique = false;
    enregistrementTermine = false;
    modeActuel = "aucun";
    personName.value = "";
    registerControls.classList.add("hidden");
    identifyControls.classList.add("hidden");
    modeSwitch.classList.add("hidden");
    actionDialog.classList.remove("closed");
    afficherResultat("En attente", "");
    const contexte = canvas.getContext("2d");
    contexte.clearRect(0, 0, canvas.width, canvas.height);
    if (auth && auth.currentUser) { await auth.signOut(); adminConnecte = false; }
});
personName.addEventListener("input", () => { if (modeActuel === "enregistrer" && personName.value.trim().length >= 2) relancerCaptureAutomatique(); });
personName.addEventListener("keydown", (event) => { if (event.key === "Enter") relancerCaptureAutomatique(); });
window.addEventListener("DOMContentLoaded", async () => {
    try { await chargerModeles(); await initialiserFirebase(); await demarrerCamera(); }
    catch (error) { console.error(error); afficherStatut("Impossible de charger les modèles Face API", "error"); }
});