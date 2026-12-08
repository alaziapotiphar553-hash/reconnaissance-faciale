"use strict";

const firebaseConfig = {
  apiKey: "AIzaSyCRbG_EE19gu-dDk_qRzw8-mly1W7k3mck",
  authDomain: "face-278b9.firebaseapp.com",
  projectId: "face-278b9",
  messagingSenderId: "414329656461",
  appId: "1:414329656461:web:6e0946bbc6d27cafb5bec4"
};

const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model";
const RECONNAISSANCE_MIN = 0.48;
const CONFIANCE_DETECTION_MIN = 0.75;
const INTERVALLE_ANALYSE_MS = 180;
const NOMBRE_ANALYSES_CAPTURE_STABLE = 3;
const ADMIN_EMAIL = "admin@gmail.com";

let db = null;
let auth = null;
let personnes = [];
let modeActuel = "aucun";
let cameraPrete = false;
let modelesPrets = false;
let analyseEnCours = false;
let descripteursCaptures = [];
let enregistrementAutomatique = false;
let pistesIdentifications = [];
let numeroImageAnalyse = 0;
let derniereAnalyse = 0;
let cameraActuelle = "user";
let cameraStream = null;
let changementCameraEnCours = false;
let animationAnalyse = null;
let portraitNumerique = null;
let identificationAnnoncee = "";
let derniereAlerteIdentite = 0;
let identitesVerrouillees = new Map();
let fichesIdentiteMasquees = false;
let contexteAudio = null;
let formulairePersonneValide = false;
let personneSelectionnee = null;
let imageCaptureePrete = false;
let nombreAnalysesCaptureStables = 0;
let sauvegardeEnCours = false;
let sauvegardeEnEchec = false;
let progressionSauvegarde = 0;
let messageProgressionSauvegarde = "";

// À changer : code PIN Admin
const ADMIN_PIN = "2026"; // À changer

const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const statusElement = document.getElementById("status");
const cameraResult = document.getElementById("cameraResult");
const personName = document.getElementById("personName");
const personLocation = document.getElementById("personLocation");
const personFunction = document.getElementById("personFunction");
const personField = document.getElementById("personField");
const personLevel = document.getElementById("personLevel");
const personInfoForm = document.getElementById("personInfoForm");
const photoRegistration = document.getElementById("photoRegistration");
const openPersonManager = document.getElementById("openPersonManager");
const closePersonManager = document.getElementById("closePersonManager");
const personManager = document.getElementById("personManager");
const personSearch = document.getElementById("personSearch");
const personSearchResults = document.getElementById("personSearchResults");
const editPersonForm = document.getElementById("editPersonForm");
const editPersonName = document.getElementById("editPersonName");
const editPersonLocation = document.getElementById("editPersonLocation");
const editPersonFunction = document.getElementById("editPersonFunction");
const editPersonField = document.getElementById("editPersonField");
const editPersonLevel = document.getElementById("editPersonLevel");
const deletePerson = document.getElementById("deletePerson");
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
const cameraSwitch = document.getElementById("cameraSwitch");
const frontCamera = document.getElementById("frontCamera");
const rearCamera = document.getElementById("rearCamera");
const captureProgressText = document.getElementById("captureProgressText");
const captureProgressBar = document.getElementById("captureProgressBar");
const retakePhotoButton = document.getElementById("retakePhoto");
const identityCard = document.getElementById("identityCard");
const identityProfiles = document.getElementById("identityProfiles");

const closeIdentityCard = document.getElementById("closeIdentityCard");
// Admin/User mode elements
const adminModeBtn = document.getElementById("adminModeBtn");
const adminPinModal = document.getElementById("adminPinModal");
const adminPinInput = document.getElementById("adminPinInput");
const adminPinSubmit = document.getElementById("adminPinSubmit");
const adminPinCancel = document.getElementById("adminPinCancel");
const adminPinError = document.getElementById("adminPinError");
const adminModeBanner = document.getElementById("adminModeBanner");

let adminModeActive = false;
let adminConnecte = false;
// --- ADMIN/USER MODE LOGIC ---
function setAdminMode(active) {
    adminModeActive = !!active;
    if (adminModeActive) {
        // Affiche la carte "Enregistrer une personne"
        if (chooseRegister) chooseRegister.style.display = "";
        if (adminModeBanner) adminModeBanner.style.display = "block";
        sessionStorage.setItem("adminMode", "1");
    } else {
        // Cache la carte "Enregistrer une personne"
        if (chooseRegister) chooseRegister.style.display = "none";
        if (adminModeBanner) adminModeBanner.style.display = "none";
        sessionStorage.removeItem("adminMode");
    }
}

function showAdminPinModal() {
    if (adminPinModal) {
        adminPinModal.style.display = "flex";
        adminPinInput.value = "";
        adminPinError.textContent = "";
        setTimeout(() => { adminPinInput.focus(); }, 100);
    }
}

function hideAdminPinModal() {
    if (adminPinModal) adminPinModal.style.display = "none";
}

function handleAdminPinSubmit() {
    const pin = adminPinInput.value.trim();
    if (pin === ADMIN_PIN) {
        setAdminMode(true);
        hideAdminPinModal();
    } else {
        adminPinError.textContent = "Code incorrect";
        adminPinInput.value = "";
        adminPinInput.focus();
    }
}

// Initialisation du mode selon sessionStorage
window.addEventListener("DOMContentLoaded", () => {
    // Par défaut : mode USER (admin caché)
    if (sessionStorage.getItem("adminMode") === "1") {
        setAdminMode(true);
    } else {
        setAdminMode(false);
    }

    // Bouton/lien admin
    if (adminModeBtn) {
        adminModeBtn.addEventListener("click", (e) => {
            e.preventDefault();
            showAdminPinModal();
        });
    }
    if (adminPinCancel) {
        adminPinCancel.addEventListener("click", (e) => {
            e.preventDefault();
            hideAdminPinModal();
        });
    }
    if (adminPinSubmit) {
        adminPinSubmit.addEventListener("click", (e) => {
            e.preventDefault();
            handleAdminPinSubmit();
        });
    }
    if (adminPinInput) {
        adminPinInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                handleAdminPinSubmit();
            }
        });
    }
});

function afficherStatut(message, type = "") {
    statusElement.textContent = message;
    statusElement.className = `status ${type}`;
}
function afficherResultat(message, type = "") {
    cameraResult.textContent = message;
    cameraResult.className = `camera-result ${type}`;
}
function afficherResultatsPersonnes(recherche = "") {
    const terme = recherche.trim().toLowerCase();
    const resultats = personnes.filter((personne) => {
        const contenu = [personne.nom, personne.lieu, personne.fonction, personne.filiere, personne.niveauEtude]
            .join(" ").toLowerCase();
        return !terme || contenu.includes(terme);
    });

    personSearchResults.replaceChildren();
    if (resultats.length === 0) {
        const aucun = document.createElement("p");
        aucun.className = "person-empty";
        aucun.textContent = "Aucune personne trouvée.";
        personSearchResults.appendChild(aucun);
        return;
    }

    resultats.forEach((personne) => {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "person-result";
        bouton.innerHTML = `<strong>${escapeHtml(personne.nom)}</strong><span>${escapeHtml([personne.lieu, personne.fonction, personne.filiere, personne.niveauEtude].filter(Boolean).join(" - "))}</span>`;
        bouton.addEventListener("click", () => selectionnerPersonne(personne));
        personSearchResults.appendChild(bouton);
    });
}
function escapeHtml(texte) {
    const conteneur = document.createElement("div");
    conteneur.textContent = texte || "";
    return conteneur.innerHTML;
}
function ouvrirGestionPersonnes() {
    personManager.classList.remove("hidden");
    registerControls.classList.add("hidden");
    cameraSwitch.classList.add("hidden");
    personSearch.value = "";
    editPersonForm.classList.add("hidden");
    personneSelectionnee = null;
    afficherResultatsPersonnes();
}
function fermerGestionPersonnes() {
    personManager.classList.add("hidden");
    if (modeActuel === "enregistrer") {
        registerControls.classList.remove("hidden");
        cameraSwitch.classList.remove("hidden");
    }
}
function selectionnerPersonne(personne) {
    personneSelectionnee = personne;
    editPersonName.value = personne.nom || "";
    editPersonLocation.value = personne.lieu || "";
    editPersonFunction.value = personne.fonction || "";
    editPersonField.value = personne.filiere || "";
    editPersonLevel.value = personne.niveauEtude || "";
    editPersonForm.classList.remove("hidden");
    editPersonName.scrollIntoView({ behavior: "smooth", block: "center" });
}
function reinitialiserInformationsPersonne() {
    formulairePersonneValide = false;
    portraitNumerique = null;
    personInfoForm.reset();
    personInfoForm.classList.remove("hidden");
    photoRegistration.classList.add("hidden");
}
function mettreAJourProgressionCapture() {
    if (!captureProgressText || !captureProgressBar) return;
    const pourcentage = sauvegardeEnCours
        ? progressionSauvegarde
        : sauvegardeEnEchec
            ? 0
            : imageCaptureePrete
                ? 100
                : Math.round((nombreAnalysesCaptureStables / NOMBRE_ANALYSES_CAPTURE_STABLE) * 100);
    captureProgressText.textContent = sauvegardeEnCours || sauvegardeEnEchec
        ? messageProgressionSauvegarde
        : imageCaptureePrete
            ? "Image prête à valider"
            : nombreAnalysesCaptureStables > 0
                ? `Stabilisation de l’image ${nombreAnalysesCaptureStables}/${NOMBRE_ANALYSES_CAPTURE_STABLE}`
                : "Recherche d’un visage net";
    captureProgressBar.style.width = `${pourcentage}%`;
    captureProgressBar.parentElement.classList.toggle("saving", sauvegardeEnCours);
    captureProgressBar.parentElement.classList.toggle("failed", sauvegardeEnEchec);
    captureProgressBar.parentElement.setAttribute("aria-valuenow", String(pourcentage));
    captureProgressBar.parentElement.setAttribute("aria-valuetext", captureProgressText.textContent);
}
function firebaseEstConfigure() {
    return Boolean(firebaseConfig.apiKey) && !firebaseConfig.apiKey.startsWith("VOTRE_");
}
function estCompteAdministrateur(utilisateur = auth && auth.currentUser) {
    return Boolean(utilisateur && utilisateur.email && utilisateur.email.toLowerCase() === ADMIN_EMAIL);
}
function administrateurAutorise() {
    return Boolean(adminConnecte && estCompteAdministrateur());
}
async function initialiserFirebase() {
    if (!firebaseEstConfigure()) {
        afficherStatut("Ajoutez votre firebaseConfig dans app.js", "error");
        return false;
    }
    if (typeof firebase === "undefined" || typeof firebase.auth !== "function") {
        afficherStatut("Firebase Auth n’est pas chargé. Vérifiez votre connexion et les scripts Firebase dans index.html.", "error");
        return false;
    }
    try {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        auth = firebase.auth();
        await auth.signOut();
        auth.onAuthStateChanged(async (user) => {
            adminConnecte = estCompteAdministrateur(user);
            if (adminConnecte) await chargerPersonnes();
        });
        afficherStatut("Firebase Auth prêt", "success");
        try {
            db = firebase.firestore();
            await chargerPersonnes();
        } catch (error) {
            console.error(error);
            afficherStatut("Firebase Auth est prêt, mais Firestore n’est pas chargé : " + (error.code || error.message), "error");
        }
        return true;
    } catch (error) {
        console.error(error);
        afficherStatut("Impossible de connecter Firebase : " + error.code, "error");
        return false;
    }
}
async function chargerPersonnes() {
    if (!db) return false;
    try {
        const snapshot = await db.collection("personnes").get();
        personnes = await Promise.all(snapshot.docs.map(async (document) => {
            const data = document.data();
            let descripteurs = [];
            if (Array.isArray(data.descripteur) && data.descripteur.length === 128) {
                descripteurs = [new Float32Array(data.descripteur)];
            } else if (Array.isArray(data.descripteurs) && Array.isArray(data.descripteurs[0])) {
                descripteurs = data.descripteurs.map((descripteur) => new Float32Array(descripteur));
            } else if (Array.isArray(data.descripteurs)) {
                for (let index = 0; index + 128 <= data.descripteurs.length; index += 128) {
                    descripteurs.push(new Float32Array(data.descripteurs.slice(index, index + 128)));
                }
            } else if (Array.isArray(data.descripteur)) {
                descripteurs = [new Float32Array(data.descripteur)];
            }
            return {
                id: document.id,
                nom: data.nomComplet || data.nom,
                lieu: data.lieu || "",
                fonction: data.fonction || "",
                filiere: data.filiere || "",
                niveauEtude: data.niveauEtude || "",
                portraitNumerique: Array.isArray(data.portraitNumerique) ? data.portraitNumerique : null,
                portraitLargeur: Number(data.portraitLargeur) || 160,
                portraitHauteur: Number(data.portraitHauteur) || 120,
                descripteurs
            };
        }));
        afficherStatut(`${personnes.length} personne(s) enregistrée(s)`, "success");
        return true;
    } catch (error) {
        console.error(error);
        afficherStatut("Erreur pendant le chargement des personnes : " + error.code, "error");
        return false;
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
async function demarrerCamera(facingMode = "user") {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        afficherStatut("Votre navigateur ne prend pas la caméra en charge", "error");
        return false;
    }
    if (changementCameraEnCours) return false;
    changementCameraEnCours = true;
    try {
        if (cameraStream) {
            cameraStream.getTracks().forEach((track) => track.stop());
            cameraStream = null;
        }
        cameraPrete = false;
        const contraintes = { video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false };
        const stream = await navigator.mediaDevices.getUserMedia(contraintes);
        cameraStream = stream;
        cameraActuelle = facingMode;
        video.srcObject = stream;
        await new Promise((resolve) => { video.onloadedmetadata = () => resolve(); });
        await video.play();
        cameraPrete = true;
        afficherStatut("Caméra prête", "success");
        ajusterCanvas();
        lancerAnalyseContinue();
        return true;
    } catch (error) {
        console.error(error);
        if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
            afficherStatut("Autorisez l’accès à la caméra dans les réglages du navigateur, puis réessayez.", "error");
        } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
            afficherStatut("Aucune caméra n’a été détectée sur cet appareil.", "error");
        } else if (error.name === "NotReadableError" || error.name === "TrackStartError") {
            afficherStatut("La caméra est utilisée par une autre application. Fermez-la puis réessayez.", "error");
        } else if (error.name === "SecurityError" || !window.isSecureContext) {
            afficherStatut("La caméra nécessite une adresse HTTPS et l’autorisation du navigateur.", "error");
        } else {
            afficherStatut(`Impossible d’ouvrir la caméra : ${error.message || error.name}`, "error");
        }
        return false;
    } finally {
        changementCameraEnCours = false;
    }
}
async function changerCamera(facingMode) {
    if (facingMode === cameraActuelle && cameraPrete) {
        mettreAJourBoutonsCamera();
        return;
    }
    afficherStatut("Changement de caméra...", "loading");
    const changementReussi = await demarrerCamera(facingMode);
    mettreAJourBoutonsCamera();
    if (changementReussi) afficherStatut("Caméra prête", "success");
}
async function ouvrirCamera() {
    const videoWrap = video.closest(".video-wrap");
    videoWrap.classList.remove("hidden");
    cameraSwitch.classList.remove("hidden");
    if (cameraPrete) {
        videoWrap.classList.add("scanning");
        lancerAnalyseContinue();
        return true;
    }
    const cameraOuverte = await demarrerCamera(cameraActuelle);
    videoWrap.classList.toggle("scanning", cameraOuverte);
    return cameraOuverte;
}
function fermerCamera() {
    const videoWrap = video.closest(".video-wrap");
    videoWrap.classList.add("hidden");
    videoWrap.classList.remove("scanning");
    cameraSwitch.classList.add("hidden");
    if (animationAnalyse !== null) {
        cancelAnimationFrame(animationAnalyse);
        animationAnalyse = null;
    }
    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
    }
    video.srcObject = null;
    cameraPrete = false;
}
function mettreAJourBoutonsCamera() {
    if (!frontCamera || !rearCamera) return;
    frontCamera.classList.toggle("active", cameraActuelle === "user");
    rearCamera.classList.toggle("active", cameraActuelle === "environment");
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
    return new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: CONFIANCE_DETECTION_MIN });
}
function relancerCaptureAutomatique() {
    if (!administrateurAutorise()) {
        demanderConnexionAdmin();
        return;
    }
    if (!formulairePersonneValide) {
        afficherStatut("Remplissez les informations de la personne", "error");
        personInfoForm.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
    }
    if (!cameraPrete) { afficherStatut("La caméra n’est pas encore prête", "error"); return; }
    if (!firebaseEstConfigure() || !db) { afficherStatut("Configurez Firebase avant d’enregistrer", "error"); return; }
    const nom = personName.value.trim();
    if (nom.length < 2) { afficherStatut("Tapez au moins deux lettres pour démarrer", "error"); personName.focus(); return; }
    descripteursCaptures = [];
    portraitNumerique = null;
    imageCaptureePrete = false;
    nombreAnalysesCaptureStables = 0;
    sauvegardeEnCours = false;
    sauvegardeEnEchec = false;
    progressionSauvegarde = 0;
    messageProgressionSauvegarde = "";
    enregistrementAutomatique = true;
    savePersonButton.disabled = true;
    savePersonButton.textContent = "Recherche d’une image nette...";
    retakePhotoButton.classList.add("hidden");
    cameraSwitch.classList.remove("hidden");
    video.closest(".video-wrap").classList.add("scanning");
    video.play().catch((error) => console.warn("Lecture vidéo indisponible", error));
    derniereAnalyse = 0;
    afficherStatut(`Recherche d’une image nette pour ${nom}...`, "loading");
    afficherResultat("Regardez la caméra, avec le visage bien éclairé", "");
    mettreAJourProgressionCapture();
}
function dessinerCadreEnregistrement(detection, contexte) {
    const box = detection.detection.box;
    contexte.strokeStyle = "#f6bd60";
    contexte.lineWidth = 3;
    contexte.strokeRect(box.x, box.y, box.width, box.height);
}
function capturerPortraitNumerique(detection) {
    const largeur = 160;
    const hauteur = 120;
    const miniature = document.createElement("canvas");
    miniature.width = largeur;
    miniature.height = hauteur;
    const contexteMiniature = miniature.getContext("2d", { willReadFrequently: true });
    const box = detection.detection.box;
    const largeurSource = Math.min(video.videoWidth, box.width * 1.5);
    const hauteurSource = Math.min(video.videoHeight, largeurSource * hauteur / largeur);
    const x = Math.max(0, Math.min(video.videoWidth - largeurSource, box.x + box.width / 2 - largeurSource / 2));
    const y = Math.max(0, Math.min(video.videoHeight - hauteurSource, box.y + box.height / 2 - hauteurSource / 2));
    contexteMiniature.drawImage(video, x, y, largeurSource, hauteurSource, 0, 0, largeur, hauteur);
    const pixelsSource = contexteMiniature.getImageData(0, 0, largeur, hauteur).data;
    const pixelsGris = new Array(largeur * hauteur);
    for (let index = 0; index < pixelsGris.length; index += 1) {
        const indexCouleur = index * 4;
        pixelsGris[index] = Math.round(
            pixelsSource[indexCouleur] * 0.299
            + pixelsSource[indexCouleur + 1] * 0.587
            + pixelsSource[indexCouleur + 2] * 0.114
        );
    }
    return { pixels: pixelsGris, largeur, hauteur };
}
function trouverPersonneDejaEnregistree(descripteur) {
    let meilleureCorrespondance = null;
    personnes.forEach((personne) => {
        personne.descripteurs.forEach((descripteurEnregistre) => {
            const distance = faceapi.euclideanDistance(descripteur, descripteurEnregistre);
            if (distance < RECONNAISSANCE_MIN && (!meilleureCorrespondance || distance < meilleureCorrespondance.distance)) {
                meilleureCorrespondance = { personne, distance };
            }
        });
    });
    return meilleureCorrespondance && meilleureCorrespondance.personne;
}
function signalerImageDejaEnregistree(personne) {
    enregistrementAutomatique = false;
    imageCaptureePrete = false;
    descripteursCaptures = [];
    portraitNumerique = null;
    nombreAnalysesCaptureStables = 0;
    video.pause();
    video.closest(".video-wrap").classList.remove("scanning");
    cameraSwitch.classList.add("hidden");
    savePersonButton.disabled = true;
    savePersonButton.textContent = "Image déjà enregistrée";
    retakePhotoButton.classList.remove("hidden");
    const message = `Cette image est déjà enregistrée pour ${personne.nom}.`;
    afficherResultat(message, "duplicate");
    afficherStatut(message, "warning");
    mettreAJourProgressionCapture();
}
async function capturerDescriptorEnregistrement(detection) {
    if (!enregistrementAutomatique || imageCaptureePrete) return;
    if (!administrateurAutorise()) {
        enregistrementAutomatique = false;
        demanderConnexionAdmin();
        return;
    }

    const box = detection.detection.box;
    const largeurMinimale = video.videoWidth * 0.18;
    if (box.width < largeurMinimale || detection.detection.score < CONFIANCE_DETECTION_MIN) {
        nombreAnalysesCaptureStables = 0;
        mettreAJourProgressionCapture();
        afficherResultat("Rapprochez-vous et regardez la caméra", "unknown");
        return;
    }

    nombreAnalysesCaptureStables += 1;
    mettreAJourProgressionCapture();
    if (nombreAnalysesCaptureStables < NOMBRE_ANALYSES_CAPTURE_STABLE) {
        afficherResultat(`Stabilisation de l’image ${nombreAnalysesCaptureStables}/${NOMBRE_ANALYSES_CAPTURE_STABLE}`, "");
        return;
    }

    const personneExistante = trouverPersonneDejaEnregistree(detection.descriptor);
    if (personneExistante) {
        signalerImageDejaEnregistree(personneExistante);
        return;
    }

    if (!portraitNumerique) {
        try {
            portraitNumerique = capturerPortraitNumerique(detection);
        } catch (error) {
            console.error(error);
            afficherStatut("Impossible de convertir le portrait en pixels numériques", "error");
            return;
        }
    }

    descripteursCaptures = [Array.from(detection.descriptor)];
    imageCaptureePrete = true;
    enregistrementAutomatique = false;
    video.pause();
    video.closest(".video-wrap").classList.remove("scanning");
    cameraSwitch.classList.add("hidden");
    savePersonButton.disabled = false;
    savePersonButton.textContent = "Valider et enregistrer";
    retakePhotoButton.classList.remove("hidden");
    afficherResultat("Visage détecté. Vérifiez la netteté puis validez.", "known");
    afficherStatut("Image prête à valider", "success");
    mettreAJourProgressionCapture();
}
async function enregistrerPersonne() {
    if (!imageCaptureePrete || descripteursCaptures.length !== 1) return;
    const personneExistante = trouverPersonneDejaEnregistree(descripteursCaptures[0]);
    if (personneExistante) {
        signalerImageDejaEnregistree(personneExistante);
        return;
    }
    const nom = personName.value.trim();
    let etapeEnregistrement = "initialisation";
    let enregistrementReussi = false;
    try {
        sauvegardeEnCours = true;
        sauvegardeEnEchec = false;
        progressionSauvegarde = 12;
        messageProgressionSauvegarde = "Préparation de l’enregistrement...";
        mettreAJourProgressionCapture();
        savePersonButton.disabled = true;
        if (!administrateurAutorise()) throw new Error("admin/permission-required");
        if (!portraitNumerique) throw new Error("portrait-missing");
        const personneRef = db.collection("personnes").doc();
        etapeEnregistrement = "enregistrement du portrait numérique et du profil dans Firestore";
        progressionSauvegarde = 35;
        messageProgressionSauvegarde = "Envoi des données vers Firebase...";
        mettreAJourProgressionCapture();
        await personneRef.set({
            nom: nom,
            nomComplet: nom,
            lieu: personLocation.value.trim(),
            fonction: personFunction.value.trim(),
            filiere: personField.value.trim(),
            niveauEtude: personLevel.value.trim(),
            descripteur: descripteursCaptures[0],
            descripteurs: [descripteursCaptures[0]],
            nombreDescripteurs: 1,
            portraitNumerique: portraitNumerique.pixels,
            portraitLargeur: portraitNumerique.largeur,
            portraitHauteur: portraitNumerique.hauteur,
            dateEnregistrement: firebase.firestore.FieldValue.serverTimestamp()
        });
        enregistrementReussi = true;
        progressionSauvegarde = 72;
        messageProgressionSauvegarde = "Enregistrement reçu, vérification en cours...";
        mettreAJourProgressionCapture();
        etapeEnregistrement = "vérification de l’image enregistrée";
        const personnesRechargees = await chargerPersonnes();
        const imageVerifiee = personnesRechargees && personnes.some((personne) => personne.id === personneRef.id);
        progressionSauvegarde = 100;
        messageProgressionSauvegarde = imageVerifiee
            ? "Image enregistrée et vérifiée"
            : "Image enregistrée, liste non actualisée";
        mettreAJourProgressionCapture();
        afficherResultat(`Visage enregistré : ${nom}`, "known");
        afficherStatut(
            imageVerifiee
                ? `"${nom}" a été enregistré et vérifié dans Firebase`
                : `"${nom}" est enregistré, mais la liste n’a pas pu être vérifiée`,
            imageVerifiee ? "success" : "warning"
        );
    } catch (error) {
        console.error("Échec pendant " + etapeEnregistrement, { code: error.code, message: error.message });
        sauvegardeEnCours = false;
        sauvegardeEnEchec = !enregistrementReussi;
        progressionSauvegarde = 0;
        messageProgressionSauvegarde = "Échec de l’enregistrement. Image conservée, réessayez.";
        mettreAJourProgressionCapture();
        afficherResultat("Échec de l’enregistrement", "unknown");
        if (error.code === "admin/permission-required") {
            afficherStatut("Session administrateur expirée. Connectez-vous de nouveau.", "error");
            demanderConnexionAdmin();
        } else {
            afficherStatut(`Échec pendant ${etapeEnregistrement} : ${error.code || error.message}`, "error");
        }
    } finally {
        sauvegardeEnCours = false;
        savePersonButton.disabled = false;
        if (enregistrementReussi) {
            personName.value = "";
            descripteursCaptures = [];
            imageCaptureePrete = false;
            nombreAnalysesCaptureStables = 0;
            retakePhotoButton.classList.add("hidden");
            fermerCamera();
            reinitialiserInformationsPersonne();
            mettreAJourProgressionCapture();
        } else {
            savePersonButton.textContent = "Réessayer l’enregistrement";
        }
    }
}
function choisirCorrespondance(descripteur) {
    const candidats = [];
    personnes.forEach((personne) => {
        let distanceMinimale = Infinity;
        personne.descripteurs.forEach((descripteurEnregistre) => {
            const distance = faceapi.euclideanDistance(descripteur, descripteurEnregistre);
            distanceMinimale = Math.min(distanceMinimale, distance);
        });
        if (Number.isFinite(distanceMinimale)) candidats.push({ personne, distance: distanceMinimale });
    });
    candidats.sort((premier, second) => premier.distance - second.distance);

    if (candidats.length === 0) return null;
    const meilleur = candidats[0];
    const second = candidats[1];
    if (meilleur.distance >= RECONNAISSANCE_MIN) return null;
    if (second && second.distance - meilleur.distance < 0.035) return null;

    const similariteEstimee = Math.round(Math.max(0, Math.min(99, (1 - meilleur.distance / RECONNAISSANCE_MIN) * 99)));
    return { personne: meilleur.personne, nom: meilleur.personne.nom, similariteEstimee };
}
function activerAudioDepuisInteraction() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        contexteAudio = contexteAudio || new AudioContext();
        if (contexteAudio.state === "suspended") {
            contexteAudio.resume().catch((error) => console.warn("Audio indisponible", error));
        }
    } catch (error) {
        console.warn("Audio indisponible", error);
    }
}
function jouerSonIdentification() {
    try {
        if (!contexteAudio) return;
        const jouerNotes = () => {
            const maintenant = contexteAudio.currentTime;
            [{ debut: 0, frequence: 740 }, { debut: 0.14, frequence: 988 }].forEach(({ debut, frequence }) => {
            const oscillateur = contexteAudio.createOscillator();
            const gain = contexteAudio.createGain();
            oscillateur.type = "sine";
            oscillateur.frequency.setValueAtTime(frequence, maintenant + debut);
            gain.gain.setValueAtTime(0.0001, maintenant + debut);
            gain.gain.exponentialRampToValueAtTime(0.12, maintenant + debut + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, maintenant + debut + 0.12);
            oscillateur.connect(gain);
            gain.connect(contexteAudio.destination);
            oscillateur.start(maintenant + debut);
            oscillateur.stop(maintenant + debut + 0.13);
            });
        };
        if (contexteAudio.state === "suspended") {
            contexteAudio.resume().then(jouerNotes).catch((error) => console.warn("Son d’identification indisponible", error));
        } else {
            jouerNotes();
        }
    } catch (error) {
        console.warn("Son d’identification indisponible", error);
    }
}
function afficherFichesIdentite(correspondances) {
    if (fichesIdentiteMasquees) return;
    correspondances.forEach((correspondance) => {
        identitesVerrouillees.set(correspondance.personne.id, correspondance);
    });
    const personnesUniques = [...identitesVerrouillees.values()];
    if (personnesUniques.length === 0) return;

    const signature = personnesUniques
        .map(({ personne }) => personne.id)
        .sort()
        .join("|");
    const maintenant = Date.now();
    if (identificationAnnoncee !== signature || maintenant - derniereAlerteIdentite > 5000) {
        identificationAnnoncee = signature;
        derniereAlerteIdentite = maintenant;
        jouerSonIdentification();
    }

    if (identityProfiles.dataset.signature !== signature) {
        identityProfiles.replaceChildren();
        personnesUniques.forEach(({ personne, similariteEstimee }) => {
            const fiche = document.createElement("article");
            fiche.className = "identity-profile";

            const cadrePhoto = document.createElement("div");
            cadrePhoto.className = "identity-photo-frame";
            const photo = document.createElement("canvas");
            photo.className = "identity-photo";
            const portraitValide = Array.isArray(personne.portraitNumerique)
                && personne.portraitNumerique.length === personne.portraitLargeur * personne.portraitHauteur;
            const portraitIndisponible = document.createElement("p");
            portraitIndisponible.className = "identity-photo-placeholder";
            portraitIndisponible.textContent = "Aucun portrait numérique enregistré";
            portraitIndisponible.hidden = portraitValide;
            photo.hidden = !portraitValide;
            if (portraitValide) {
                photo.width = personne.portraitLargeur;
                photo.height = personne.portraitHauteur;
                const contextePortrait = photo.getContext("2d");
                const image = contextePortrait.createImageData(photo.width, photo.height);
                personne.portraitNumerique.forEach((valeur, index) => {
                    const gris = Math.max(0, Math.min(255, Number(valeur) || 0));
                    const indexCouleur = index * 4;
                    image.data[indexCouleur] = gris;
                    image.data[indexCouleur + 1] = gris;
                    image.data[indexCouleur + 2] = gris;
                    image.data[indexCouleur + 3] = 255;
                });
                contextePortrait.putImageData(image, 0, 0);
            }
            cadrePhoto.append(photo, portraitIndisponible);

            const contenu = document.createElement("div");
            contenu.className = "identity-content";
            const titreSection = document.createElement("p");
            titreSection.className = "dialog-eyebrow";
            titreSection.textContent = "Personne identifiée";
            const nom = document.createElement("h2");
            nom.textContent = personne.nom;
            const details = document.createElement("dl");
            details.className = "identity-details";
            [
                ["Lieu", personne.lieu],
                ["Fonction", personne.fonction],
                ["Filière", personne.filiere],
                ["Niveau d’étude", personne.niveauEtude],
                ["Similarité estimée", `${similariteEstimee}%`]
            ].forEach(([libelle, valeur]) => {
                const etiquette = document.createElement("dt");
                etiquette.textContent = libelle;
                const detail = document.createElement("dd");
                detail.textContent = valeur || "Non renseigné";
                details.append(etiquette, detail);
            });

            const description = [
                personne.fonction,
                personne.lieu && `à ${personne.lieu}`,
                personne.filiere && `dans la filière ${personne.filiere}`,
                personne.niveauEtude && `au niveau ${personne.niveauEtude}`
            ].filter(Boolean).join(", ");
            const resumeTitre = document.createElement("h3");
            resumeTitre.className = "identity-section-title";
            resumeTitre.textContent = "Présentation";
            const resume = document.createElement("p");
            resume.className = "identity-message";
            resume.textContent = `Bonjour ${personne.nom}. Profil enregistré : ${description || "informations complémentaires non renseignées"}.`;

            contenu.append(titreSection, nom, details, resumeTitre, resume);
            fiche.append(cadrePhoto, contenu);
            identityProfiles.appendChild(fiche);
        });
        identityProfiles.dataset.signature = signature;
    }
    identityCard.classList.remove("hidden");
}
function masquerFicheIdentite() {
    fichesIdentiteMasquees = true;
    identitesVerrouillees.clear();
    identityProfiles.replaceChildren();
    identityProfiles.dataset.signature = "";
    identityCard.classList.add("hidden");
    identificationAnnoncee = "";
}
function stabiliserIdentification(correspondance, detection, numeroImage) {
    const boite = detection.detection.box;
    const centreX = (boite.x + boite.width / 2) / canvas.width;
    const centreY = (boite.y + boite.height / 2) / canvas.height;
    const pisteProche = pistesIdentifications
        .filter((piste) => numeroImage - piste.derniereImage <= 2)
        .map((piste) => ({
            piste,
            distancePosition: Math.hypot(piste.centreX - centreX, piste.centreY - centreY),
            distanceApparence: faceapi.euclideanDistance(detection.descriptor, piste.dernierDescripteur)
        }))
        .filter(({ piste, distancePosition, distanceApparence }) =>
            piste.derniereImage !== numeroImage && distancePosition < 0.2 && distanceApparence < 0.58
        )
        .sort((premier, second) =>
            premier.distanceApparence + premier.distancePosition * 0.5
            - second.distanceApparence - second.distancePosition * 0.5
        )[0];
    const piste = pisteProche
        ? pisteProche.piste
        : { centreX, centreY, dernierDescripteur: Array.from(detection.descriptor), derniereImage: numeroImage, historique: [] };

    if (!pisteProche) pistesIdentifications.push(piste);
    piste.centreX = centreX;
    piste.centreY = centreY;
    piste.dernierDescripteur = Array.from(detection.descriptor);
    piste.derniereImage = numeroImage;
    piste.historique.push(correspondance ? correspondance.personne.id : null);
    if (piste.historique.length > 5) piste.historique.shift();
    pistesIdentifications = pistesIdentifications.filter((item) => numeroImage - item.derniereImage < 5);

    const comptes = piste.historique.reduce((resultat, idPersonne) => {
        if (idPersonne) resultat[idPersonne] = (resultat[idPersonne] || 0) + 1;
        return resultat;
    }, {});
    const consensus = Object.entries(comptes).sort((a, b) => b[1] - a[1])[0];
    if (!consensus || consensus[1] < 3 || !correspondance || consensus[0] !== correspondance.personne.id) return null;
    return consensus[0];
}
function dessinerIdentification(detection, correspondanceStable, contexte) {
    const box = detection.detection.box;
    const texte = correspondanceStable
        ? `Bonjour ${correspondanceStable.nom} - simil. ${correspondanceStable.similariteEstimee}%`
        : "Vérification en cours";
    const couleur = correspondanceStable ? "#36d399" : "#f6bd60";
    contexte.strokeStyle = couleur;
    contexte.lineWidth = 3;
    contexte.strokeRect(box.x, box.y, box.width, box.height);
    contexte.fillStyle = couleur;
    contexte.font = "bold 18px Segoe UI";
    const largeurTexte = contexte.measureText(texte).width;
    contexte.fillRect(box.x, Math.max(0, box.y - 28), largeurTexte + 16, 28);
    contexte.fillStyle = "#11151d";
    contexte.fillText(texte, box.x + 8, Math.max(18, box.y - 8));
}
function mettreAJourIdentificationMultiple(detections, contexte) {
    const numeroImage = ++numeroImageAnalyse;
    const correspondancesStables = [];
    const correspondances = detections.map((detection) => choisirCorrespondance(detection.descriptor));
    const nombreParPersonne = correspondances.reduce((comptes, correspondance) => {
        if (correspondance) {
            const id = correspondance.personne.id;
            comptes.set(id, (comptes.get(id) || 0) + 1);
        }
        return comptes;
    }, new Map());

    detections.forEach((detection, index) => {
        const correspondanceCandidate = correspondances[index];
        const correspondance = correspondanceCandidate
            && nombreParPersonne.get(correspondanceCandidate.personne.id) === 1
            ? correspondanceCandidate
            : null;
        const idStable = stabiliserIdentification(correspondance, detection, numeroImage);
        const correspondanceStable = correspondance && idStable === correspondance.personne.id
            ? correspondance
            : null;
        dessinerIdentification(detection, correspondanceStable, contexte);
        if (correspondanceStable) correspondancesStables.push(correspondanceStable);
    });
    afficherFichesIdentite(correspondancesStables);
    if (correspondancesStables.length > 0) {
        afficherResultat(`${correspondancesStables.length} personne(s) identifiée(s)`, "known");
    } else {
        afficherResultat(detections.length === 1 ? "Vérification en cours" : "Visages en cours de vérification", "");
    }
}
async function analyserImage() {
    if (!cameraPrete || !modelesPrets || analyseEnCours) return;
    if (modeActuel === "enregistrer" && !enregistrementAutomatique) return;
    const maintenant = performance.now();
    if (maintenant - derniereAnalyse < INTERVALLE_ANALYSE_MS) return;
    derniereAnalyse = maintenant;
    analyseEnCours = true;
    try {
        ajusterCanvas();
        const detections = await faceapi.detectAllFaces(video, optionsDetection()).withFaceLandmarks().withFaceDescriptors();
        const contexte = canvas.getContext("2d");
        contexte.clearRect(0, 0, canvas.width, canvas.height);
        if (detections.length === 0) {
            if (modeActuel === "identifier") {
                pistesIdentifications = [];
                fichesIdentiteMasquees = false;
                afficherResultat("Aucun visage", "");
            }
            if (modeActuel === "enregistrer" && enregistrementAutomatique) {
                nombreAnalysesCaptureStables = 0;
                mettreAJourProgressionCapture();
                afficherResultat("Recherchez votre visage dans la caméra", "");
            }
            return;
        }
        if (detections.length > 1 && modeActuel === "enregistrer") {
            nombreAnalysesCaptureStables = 0;
            mettreAJourProgressionCapture();
            afficherResultat("Placez une seule personne devant la caméra", "unknown");
            return;
        }
        if (modeActuel === "enregistrer") {
            await capturerDescriptorEnregistrement(detections[0]);
            dessinerCadreEnregistrement(detections[0], contexte);
            return;
        }
        mettreAJourIdentificationMultiple(detections, contexte);
    } catch (error) { console.error(error); } finally { analyseEnCours = false; }
}
function lancerAnalyseContinue() {
    if (animationAnalyse !== null || !cameraPrete || !modelesPrets) return;
    const analyserImageSuivante = async () => {
        animationAnalyse = null;
        if (!cameraPrete || !modelesPrets) return;
        await analyserImage();
        if (cameraPrete && modelesPrets) {
            animationAnalyse = requestAnimationFrame(analyserImageSuivante);
        }
    };
    animationAnalyse = requestAnimationFrame(analyserImageSuivante);
}
function demanderConnexionAdmin() {
    actionDialog.classList.add("closed");
    loginDialog.classList.remove("closed");
    loginError.textContent = "";
    adminEmail.value = "";
    adminPassword.value = "";
    adminEmail.focus();
}
function changerMode(mode) {
    if (mode === "enregistrer" && !administrateurAutorise()) { demanderConnexionAdmin(); return; }
    modeActuel = mode;
    pistesIdentifications = [];
    actionDialog.classList.add("closed");
    modeSwitch.classList.remove("hidden");
    if (mode === "enregistrer") {
        fermerCamera();
        registerModeButton.classList.add("active");
        identifyModeButton.classList.remove("active");
        registerControls.classList.remove("hidden");
        identifyControls.classList.add("hidden");
        afficherResultat("Entrez un nom pour démarrer", "");
        descripteursCaptures = [];
        reinitialiserInformationsPersonne();
        mettreAJourProgressionCapture();
        const contexte = canvas.getContext("2d");
        contexte.clearRect(0, 0, canvas.width, canvas.height);
    } else {
        registerModeButton.classList.remove("active");
        identifyModeButton.classList.add("active");
        registerControls.classList.add("hidden");
        identifyControls.classList.remove("hidden");
        afficherResultat("Scan en cours", "");
        ouvrirCamera();
    }
}
chooseRegister.addEventListener("click", () => changerMode("enregistrer"));
chooseIdentify.addEventListener("click", () => {
    activerAudioDepuisInteraction();
    changerMode("identifier");
});
registerModeButton.addEventListener("click", () => { if (adminConnecte) changerMode("enregistrer"); else demanderConnexionAdmin(); });
identifyModeButton.addEventListener("click", () => {
    activerAudioDepuisInteraction();
    changerMode("identifier");
});
frontCamera.addEventListener("click", () => changerCamera("user"));
rearCamera.addEventListener("click", () => changerCamera("environment"));
savePersonButton.addEventListener("click", enregistrerPersonne);
retakePhotoButton.addEventListener("click", relancerCaptureAutomatique);
closeIdentityCard.addEventListener("click", masquerFicheIdentite);
openPersonManager.addEventListener("click", ouvrirGestionPersonnes);
closePersonManager.addEventListener("click", fermerGestionPersonnes);
personSearch.addEventListener("input", () => afficherResultatsPersonnes(personSearch.value));
editPersonForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!personneSelectionnee) return;
    const nom = editPersonName.value.trim();
    if (nom.length < 2) { afficherStatut("Entrez un nom valide", "error"); return; }
    try {
        await db.collection("personnes").doc(personneSelectionnee.id).update({
            nom,
            nomComplet: nom,
            lieu: editPersonLocation.value.trim(),
            fonction: editPersonFunction.value.trim(),
            filiere: editPersonField.value.trim(),
            niveauEtude: editPersonLevel.value.trim()
        });
        await chargerPersonnes();
        afficherResultatsPersonnes(personSearch.value);
        editPersonForm.classList.add("hidden");
        personneSelectionnee = null;
        afficherStatut("Informations de la personne modifiées", "success");
    } catch (error) {
        console.error(error);
        afficherStatut("Impossible de modifier cette personne", "error");
    }
});
deletePerson.addEventListener("click", async () => {
    if (!personneSelectionnee) return;
    if (!window.confirm(`Supprimer définitivement ${personneSelectionnee.nom} ?`)) return;
    try {
        await db.collection("personnes").doc(personneSelectionnee.id).delete();
        await chargerPersonnes();
        afficherResultatsPersonnes(personSearch.value);
        editPersonForm.classList.add("hidden");
        personneSelectionnee = null;
        afficherStatut("Personne et portrait numérique supprimés", "success");
    } catch (error) {
        console.error(error);
        afficherStatut("Impossible de supprimer cette personne", "error");
    }
});
personInfoForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const champs = [personName, personLocation, personFunction, personField, personLevel];
    const champManquant = champs.find((champ) => champ.value.trim().length < 2);
    if (champManquant) {
        afficherStatut("Remplissez complètement toutes les informations", "error");
        champManquant.focus();
        return;
    }
    formulairePersonneValide = true;
    personInfoForm.classList.add("hidden");
    photoRegistration.classList.remove("hidden");
    afficherResultat("Caméra ouverte. Regardez droit devant vous.", "known");
    const cameraOuverte = await ouvrirCamera();
    if (cameraOuverte) relancerCaptureAutomatique();
});

// --- CONNEXION CORRIGÉE ---
adminLoginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.textContent = "";
    const email = adminEmail.value.trim().toLowerCase();
    const password = adminPassword.value;
    if (email !== ADMIN_EMAIL) { loginError.textContent = "Utilisez l’adresse e-mail de l’administrateur."; return; }
    if (!password) { loginError.textContent = "Entrez votre mot de passe."; return; }
    if (!auth) { loginError.textContent = "Firebase Auth n’est pas disponible. Vérifiez le message en haut de page et votre connexion."; return; }
    try {
        await auth.signInWithEmailAndPassword(email, password);
        adminConnecte = estCompteAdministrateur(auth.currentUser);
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
    descripteursCaptures = [];
    enregistrementAutomatique = false;
    imageCaptureePrete = false;
    nombreAnalysesCaptureStables = 0;
    modeActuel = "aucun";
    fermerCamera();
    reinitialiserInformationsPersonne();
    mettreAJourProgressionCapture();
    registerControls.classList.add("hidden");
    identifyControls.classList.add("hidden");
    modeSwitch.classList.add("hidden");
    cameraSwitch.classList.add("hidden");
    actionDialog.classList.remove("closed");
    afficherResultat("En attente", "");
    const contexte = canvas.getContext("2d");
    contexte.clearRect(0, 0, canvas.width, canvas.height);
    if (auth && auth.currentUser) { await auth.signOut(); adminConnecte = false; }
});
mettreAJourBoutonsCamera();
window.addEventListener("DOMContentLoaded", async () => {
    await initialiserFirebase();
    try {
        await chargerModeles();
        modelesPrets = true;
        afficherStatut("Modèles de reconnaissance prêts", "success");
    } catch (error) {
        console.error(error);
        afficherStatut("Impossible de charger les modèles Face API. Vérifiez votre connexion.", "error");
        return;
    }
    if (modeActuel === "identifier") {
        await ouvrirCamera();
    } else if (modeActuel === "enregistrer" && formulairePersonneValide) {
        if (await ouvrirCamera()) relancerCaptureAutomatique();
    }
});